import asyncio

from backend.celery_app import celery_app
from backend.core.orchestrator import scan_orchestrator
from backend.db.mongodb import MongoDB


def _run_async(coro):
    """Run an async coroutine in a fresh event loop.

    Motor clients bind to the loop they are used on, so a task must run
    connect → work → disconnect on ONE loop (see _job below).
    """
    loop = asyncio.new_event_loop()
    asyncio.set_event_loop(loop)
    try:
        return loop.run_until_complete(coro)
    finally:
        loop.close()


@celery_app.task(bind=True, max_retries=3, default_retry_delay=30, name="scans.execute")
def execute_scan_task(self, scan_id: str, target: str, scan_types: list, options: dict = None, webhook_url: str = None):
    async def _job():
        await MongoDB.connect()
        try:
            return await scan_orchestrator.execute_scan(
                scan_id, target, scan_types, options, webhook_url
            )
        finally:
            await MongoDB.disconnect()

    return _run_async(_job())


@celery_app.task(bind=True, max_retries=2, default_retry_delay=60, name="enrich.findings")
def enrich_findings_task(self, scan_id: str):
    async def _job():
        await MongoDB.connect()
        try:
            return await scan_orchestrator.enrich_scan_findings(scan_id)
        finally:
            await MongoDB.disconnect()

    return _run_async(_job())
