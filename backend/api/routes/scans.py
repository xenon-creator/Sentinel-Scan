import re
from datetime import datetime
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from motor.motor_asyncio import AsyncIOMotorDatabase

from backend.core.auth import get_current_user
from backend.db.mongodb import get_db
from backend.models.scan import ScanDocument, ScanRequest, ScanResponse, ScanStatus
from backend.tasks.scan_tasks import execute_scan_task

router = APIRouter(
    prefix="/scans",
    tags=["scans"],
    dependencies=[Depends(get_current_user)],
)


def _scan_response(scan: dict, include_logs: bool = False) -> ScanResponse:
    return ScanResponse(
        scan_id=scan["scan_id"],
        target=scan["target"],
        scan_types=[st for st in scan["scan_types"]],
        status=ScanStatus(scan["status"]),
        progress=scan.get("progress", 0),
        phase=scan.get("phase"),
        logs=scan.get("logs", []) if include_logs else None,
        findings_count=scan.get("findings_count", 0),
        risk_score=scan.get("risk_score"),
        severity_breakdown=scan.get("severity_breakdown"),
        created_at=scan["created_at"],
        started_at=scan.get("started_at"),
        completed_at=scan.get("completed_at"),
        error_message=scan.get("error_message"),
        errors=scan.get("errors"),
        tags=scan.get("tags", []),
    )


@router.post("", response_model=ScanResponse, status_code=201)
async def create_scan(
    scan_request: ScanRequest,
    db: AsyncIOMotorDatabase = Depends(get_db),
    user: dict = Depends(get_current_user),
):
    scan_doc = ScanDocument(
        target=scan_request.target,
        scan_types=[st.value for st in scan_request.scan_types],
        options=scan_request.options.model_dump() if scan_request.options else {},
        webhook_url=scan_request.webhook_url,
        tags=scan_request.tags,
    )
    task = execute_scan_task.delay(
        scan_id=scan_doc.scan_id,
        target=scan_doc.target,
        scan_types=scan_doc.scan_types,
        options=scan_doc.options,
        webhook_url=scan_doc.webhook_url,
    )
    scan_doc.task_id = task.id
    await db.scans.insert_one(scan_doc.model_dump())
    return ScanResponse(
        scan_id=scan_doc.scan_id,
        target=scan_doc.target,
        scan_types=scan_request.scan_types,
        status=ScanStatus.QUEUED,
        created_at=scan_doc.created_at,
        estimated_duration="5-15 minutes",
        tags=scan_doc.tags,
    )


@router.get("/{scan_id}", response_model=ScanResponse)
async def get_scan(scan_id: str, db: AsyncIOMotorDatabase = Depends(get_db)):
    scan = await db.scans.find_one({"scan_id": scan_id})
    if not scan:
        raise HTTPException(status_code=404, detail="Scan not found")
    return _scan_response(scan, include_logs=True)


@router.get("")
async def list_scans(
    status: Optional[str] = None,
    target: Optional[str] = None,
    page: int = Query(1, ge=1),
    limit: int = Query(50, ge=1, le=500),
    db: AsyncIOMotorDatabase = Depends(get_db),
):
    query = {}
    if status:
        query["status"] = status
    if target:
        # Regex-escaped substring match, anchored for index friendliness.
        query["target"] = {"$regex": re.escape(target), "$options": "i"}
    total = await db.scans.count_documents(query)
    cursor = db.scans.find(query).sort("created_at", -1).skip((page - 1) * limit).limit(limit)
    scans = await cursor.to_list(length=limit)
    return {
        "data": [_scan_response(scan) for scan in scans],
        "total": total,
        "page": page,
        "limit": limit,
        "pages": (total + limit - 1) // limit if total > 0 else 0,
    }


@router.post("/{scan_id}/cancel")
async def cancel_scan(scan_id: str, db: AsyncIOMotorDatabase = Depends(get_db)):
    scan = await db.scans.find_one({"scan_id": scan_id})
    if not scan:
        raise HTTPException(status_code=404, detail="Scan not found")
    if scan["status"] not in (
        ScanStatus.QUEUED.value,
        ScanStatus.RUNNING.value,
    ):
        raise HTTPException(
            status_code=400,
            detail=f"Scan is already {scan['status']}",
        )

    revoked = False
    task_id = scan.get("task_id")
    if task_id:
        try:
            from backend.celery_app import celery_app

            celery_app.control.revoke(task_id, terminate=True)
            revoked = True
        except Exception:
            # Broker unreachable — DB-level cancellation still applies; the
            # orchestrator aborts between plugins when it sees the new status.
            revoked = False

    await db.scans.update_one(
        {"scan_id": scan_id},
        {
            "$set": {
                "status": ScanStatus.CANCELLED.value,
                "completed_at": datetime.utcnow(),
                "phase": "cancelled",
            }
        },
    )
    return {
        "message": "Scan cancelled",
        "scan_id": scan_id,
        "worker_task_revoked": revoked,
    }


@router.delete("/{scan_id}")
async def delete_scan(scan_id: str, db: AsyncIOMotorDatabase = Depends(get_db)):
    scan = await db.scans.find_one({"scan_id": scan_id})
    if not scan:
        raise HTTPException(status_code=404, detail="Scan not found")
    await db.scans.delete_one({"scan_id": scan_id})
    await db.findings.delete_many({"scan_id": scan_id})
    return {"message": "Scan deleted successfully", "scan_id": scan_id}
