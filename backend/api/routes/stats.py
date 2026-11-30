from datetime import datetime, timedelta

from fastapi import APIRouter, Depends
from motor.motor_asyncio import AsyncIOMotorDatabase

from backend.core.auth import get_current_user
from backend.db.mongodb import get_db

router = APIRouter(
    prefix="/stats",
    tags=["stats"],
    dependencies=[Depends(get_current_user)],
)


@router.get("/summary")
async def stats_summary(db: AsyncIOMotorDatabase = Depends(get_db)):
    """Dashboard overview aggregates — all computed from real collections.

    Returns scan counts, finding counts by severity/status, asset totals,
    top risky assets and per-day scan activity for the last 14 days.
    """
    now = datetime.utcnow()
    day_start = datetime(now.year, now.month, now.day)
    start14 = day_start - timedelta(days=13)

    scans_total = await db.scans.count_documents({})
    scans_running = await db.scans.count_documents(
        {"status": {"$in": ["queued", "running", "enriching"]}}
    )
    scans_completed = await db.scans.count_documents({"status": "completed"})
    scans_failed = await db.scans.count_documents({"status": "failed"})
    scans_cancelled = await db.scans.count_documents({"status": "cancelled"})

    findings_total = await db.findings.count_documents({})
    findings_open = await db.findings.count_documents({"status": "open"})
    by_severity = {}
    for sev in ("critical", "high", "medium", "low", "info"):
        by_severity[sev] = await db.findings.count_documents({"severity": sev})

    assets_total = await db.assets.count_documents({})
    assets_monitored = await db.assets.count_documents(
        {"vulnerability_count": {"$gt": 0}}
    )
    top_risky_pipeline = [
        {"$sort": {"risk_score": -1, "vulnerability_count": -1}},
        {"$limit": 5},
        {
            "$project": {
                "_id": 0,
                "asset_id": 1,
                "hostname": 1,
                "ip_address": 1,
                "risk_score": 1,
                "vulnerability_count": 1,
                "last_scanned": 1,
            }
        },
    ]
    top_risky = await db.assets.aggregate(top_risky_pipeline).to_list(5)

    activity_pipeline = [
        {"$match": {"created_at": {"$gte": start14}}},
        {
            "$group": {
                "_id": {
                    "$dateToString": {"format": "%Y-%m-%d", "date": "$created_at"}
                },
                "count": {"$sum": 1},
            }
        },
    ]
    rows = await db.scans.aggregate(activity_pipeline).to_list(None)
    by_date = {r["_id"]: r["count"] for r in rows}
    scan_activity = []
    for i in range(14):
        d = (start14 + timedelta(days=i)).strftime("%Y-%m-%d")
        scan_activity.append({"date": d, "count": by_date.get(d, 0)})

    return {
        "scans": {
            "total": scans_total,
            "running": scans_running,
            "completed": scans_completed,
            "failed": scans_failed,
            "cancelled": scans_cancelled,
        },
        "findings": {
            "total": findings_total,
            "open": findings_open,
            "by_severity": by_severity,
        },
        "assets": {
            "total": assets_total,
            "monitored": assets_monitored,
            "top_risky": top_risky,
        },
        "scan_activity": scan_activity,
    }
