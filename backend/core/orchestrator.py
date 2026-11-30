import re
import uuid
from datetime import datetime
from typing import Dict, List, Optional

import httpx

from backend.core.logger import get_logger
from backend.core.plugin_manager import plugin_manager
from backend.db.mongodb import MongoDB
from backend.models.finding import FindingDocument
from backend.models.scan import ScanStatus
from backend.services.enrichment_service import enrich_finding

logger = get_logger("scan.orchestrator")

# Keep the persisted scan log bounded — $slice keeps the newest entries.
_LOG_CAP = 200
_IP_RE = re.compile(r"^\d{1,3}(\.\d{1,3}){3}$")


async def _update_phase(
    db,
    scan_id: str,
    phase: Optional[str],
    progress: Optional[int],
    message: Optional[str],
) -> None:
    """Persist phase/progress and append a timestamped log line to the scan doc."""
    update: Dict = {"$set": {}}
    if phase is not None:
        update["$set"]["phase"] = phase
    if progress is not None:
        update["$set"]["progress"] = max(0, min(100, int(progress)))
    if message:
        entry = {
            "ts": datetime.utcnow().isoformat(timespec="seconds") + "Z",
            "phase": phase,
            "message": message,
        }
        update["$push"] = {"logs": {"$each": [entry], "$slice": -_LOG_CAP}}
    if not update["$set"]:
        del update["$set"]
    try:
        await db.scans.update_one({"scan_id": scan_id}, update)
    except Exception as e:
        logger.debug(f"Phase update failed for scan {scan_id}: {e}")


def _make_progress_cb(db, scan_id: str):
    """Callback handed to plugins so they can report live phase progress."""

    async def progress_cb(phase: str, progress: int, message: str) -> None:
        await _update_phase(db, scan_id, phase, progress, message)

    return progress_cb


async def _is_cancelled(db, scan_id: str) -> bool:
    doc = await db.scans.find_one({"scan_id": scan_id}, {"status": 1})
    return bool(doc and doc.get("status") == ScanStatus.CANCELLED.value)


class ScanOrchestrator:

    def __init__(self):
        self.plugin_manager = plugin_manager

    async def execute_scan(
        self,
        scan_id: str,
        target: str,
        scan_types: List[str],
        options: Optional[Dict] = None,
        webhook_url: Optional[str] = None,
    ) -> Dict:
        db = MongoDB.get_database()
        await db.scans.update_one(
            {"scan_id": scan_id},
            {
                "$set": {
                    "status": ScanStatus.RUNNING.value,
                    "started_at": datetime.utcnow(),
                }
            },
        )
        await _update_phase(db, scan_id, "initializing", 2, f"scan started on {target}")
        all_findings: List[FindingDocument] = []
        scan_errors: List[Dict] = []
        progress_cb = _make_progress_cb(db, scan_id)
        try:
            total_plugins = max(len(scan_types), 1)
            for idx, scan_type in enumerate(scan_types):
                if await _is_cancelled(db, scan_id):
                    logger.info(f"Scan {scan_id} cancelled before {scan_type}")
                    return {"scan_id": scan_id, "status": "cancelled"}
                plugin_names = self.plugin_manager.get_plugins_for_scan_type(scan_type)
                for plugin_name in plugin_names:
                    if await _is_cancelled(db, scan_id):
                        logger.info(f"Scan {scan_id} cancelled before {plugin_name}")
                        return {"scan_id": scan_id, "status": "cancelled"}
                    base_progress = int((idx / total_plugins) * 100)
                    await _update_phase(
                        db, scan_id, plugin_name, base_progress,
                        f"starting {plugin_name} ({scan_type} scan)",
                    )
                    await self._execute_single_plugin(
                        db, scan_id, plugin_name, target, options, progress_cb, all_findings, scan_errors
                    )
            severity_breakdown = self._calculate_severity_breakdown(all_findings)
            await self._upsert_assets(db, all_findings)
            await _update_phase(
                db, scan_id, "enrichment", 95,
                f"enriching {len(all_findings)} findings with threat intel",
            )
            await self._enrich_all_findings(db, all_findings)
            await _update_phase(db, scan_id, "completed", 100, "scan completed")
            await db.scans.update_one(
                {"scan_id": scan_id},
                {
                    "$set": {
                        "status": ScanStatus.COMPLETED.value,
                        "completed_at": datetime.utcnow(),
                        "findings_count": len(all_findings),
                        "severity_breakdown": severity_breakdown,
                        "progress": 100,
                        "errors": scan_errors,
                    }
                },
            )
            result = {
                "scan_id": scan_id,
                "status": "completed",
                "findings_count": len(all_findings),
                "severity_breakdown": severity_breakdown,
                "errors": scan_errors,
            }
            await self._send_webhook(scan_id, result, webhook_url)
            return result
        except Exception as e:
            await _update_phase(db, scan_id, "failed", None, f"scan failed: {e}")
            await db.scans.update_one(
                {"scan_id": scan_id},
                {
                    "$set": {
                        "status": ScanStatus.FAILED.value,
                        "completed_at": datetime.utcnow(),
                        "error_message": str(e),
                    }
                },
            )
            return {"scan_id": scan_id, "status": "failed", "error": str(e)}

    def _calculate_severity_breakdown(
        self, findings: List[FindingDocument]
    ) -> Dict[str, int]:
        breakdown = {"critical": 0, "high": 0, "medium": 0, "low": 0, "info": 0}
        for finding in findings:
            severity = finding.severity.lower()
            if severity in breakdown:
                breakdown[severity] += 1
        return breakdown

    async def _upsert_assets(self, db, findings: List[FindingDocument]) -> int:
        """Create/update real asset records from scan findings.

        Each unique affected_asset gets one document: risk_score is the max
        seen (via $max), vulnerability_count accumulates findings ($inc),
        last_scanned is refreshed on every scan that touches the asset.
        """
        by_asset: Dict[str, List[FindingDocument]] = {}
        for finding in findings:
            asset = (finding.affected_asset or "").strip()
            if asset:
                by_asset.setdefault(asset, []).append(finding)

        now = datetime.utcnow()
        for asset, asset_findings in by_asset.items():
            is_ip = bool(_IP_RE.match(asset))
            filter_q = {"ip_address": asset} if is_ip else {"hostname": asset}
            update: Dict = {
                "$set": {"last_scanned": now, "updated_at": now},
                "$setOnInsert": {
                    "asset_id": str(uuid.uuid4()),
                    "asset_type": "other" if is_ip else "web_application",
                    "criticality": "medium",
                    "tags": [],
                    "metadata": {"discovered_by": "scan"},
                    "created_at": now,
                },
                "$inc": {"vulnerability_count": len(asset_findings)},
            }
            risk_scores = [
                f.risk_score for f in asset_findings if f.risk_score is not None
            ]
            if risk_scores:
                update["$max"] = {"risk_score": float(max(risk_scores))}
            try:
                await db.assets.update_one(filter_q, update, upsert=True)
            except Exception as e:
                logger.debug(f"Asset upsert failed for {asset}: {e}")
        return len(by_asset)

    async def _enrich_all_findings(
        self, db, findings: List[FindingDocument]
    ) -> None:
        from asyncio import Semaphore, gather

        sem = Semaphore(10)

        async def _enrich_one(finding: FindingDocument):
            async with sem:
                try:
                    enrichment = await enrich_finding(finding.model_dump())
                    enrichment["enriched_at"] = datetime.utcnow().isoformat()
                    await db.findings.update_one(
                        {"finding_id": finding.finding_id},
                        {"$set": {"enrichment": enrichment}},
                    )
                except Exception:
                    pass

        await gather(*[_enrich_one(f) for f in findings])

    async def _execute_single_plugin(
        self,
        db,
        scan_id: str,
        plugin_name: str,
        target: str,
        options: Optional[Dict],
        progress_cb,
        all_findings: List[FindingDocument],
        scan_errors: List[Dict],
    ) -> None:
        try:
            result = await self.plugin_manager.execute_scan(
                plugin_name=plugin_name,
                target=target,
                options=options,
                progress_cb=progress_cb,
            )
            if result.status == "success":
                for finding_data in result.findings:
                    finding_doc = FindingDocument(
                        scan_id=scan_id,
                        scanner_name=plugin_name,
                        **finding_data
                    )
                    await db.findings.insert_one(finding_doc.model_dump())
                    all_findings.append(finding_doc)
                await _update_phase(
                    db, scan_id, plugin_name, None,
                    f"{plugin_name} finished — {len(result.findings)} findings",
                )
            else:
                scan_errors.append(
                    {"plugin": plugin_name, "error": result.error_message}
                )
                await _update_phase(
                    db, scan_id, plugin_name, None,
                    f"{plugin_name} failed: {result.error_message}",
                )
        except Exception as e:
            scan_errors.append({"plugin": plugin_name, "error": str(e)})
            await _update_phase(
                db, scan_id, plugin_name, None,
                f"{plugin_name} raised: {e}",
            )

    async def _send_webhook(self, scan_id: str, result: dict, webhook_url: Optional[str]):
        if not webhook_url:
            return
        try:
            async with httpx.AsyncClient(timeout=10) as client:
                await client.post(webhook_url, json={
                    "event": "scan.completed",
                    "scan_id": scan_id,
                    "status": result.get("status"),
                    "findings_count": result.get("findings_count"),
                    "severity_breakdown": result.get("severity_breakdown"),
                })
            logger.info(f"Webhook delivered for scan {scan_id}")
        except Exception as e:
            logger.warning(f"Webhook delivery failed for {scan_id}: {e}")

    async def enrich_scan_findings(self, scan_id: str) -> Dict:
        db = MongoDB.get_database()
        findings_cursor = db.findings.find({"scan_id": scan_id})
        findings = await findings_cursor.to_list(length=10000)
        finding_docs = []
        for f in findings:
            f["finding_id"] = str(f.get("finding_id", ""))
            f["scan_id"] = str(f.get("scan_id", ""))
            try:
                finding_docs.append(FindingDocument(**f))
            except Exception:
                continue
        await self._enrich_all_findings(db, finding_docs)
        return {"scan_id": scan_id, "enriched": len(finding_docs)}


scan_orchestrator = ScanOrchestrator()
