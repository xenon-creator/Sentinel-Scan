from fastapi import APIRouter

from backend.config import settings

router = APIRouter(prefix="/system", tags=["system"])


@router.get("/integrations")
async def integrations_status():
    """Which threat-intel providers are configured. Never exposes keys."""
    return {
        "nvd": {"configured": bool(settings.NVD_API_KEY)},
        "virustotal": {"configured": bool(settings.VIRUSTOTAL_API_KEY)},
        "abuseipdb": {"configured": bool(settings.ABUSEIPDB_API_KEY)},
        "osv": {"configured": True, "note": "no api key required"},
    }
