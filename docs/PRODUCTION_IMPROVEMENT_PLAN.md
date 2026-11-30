# Sentinel-Scan — Production Readiness Plan

> **Goal**: Transform Sentinel-Scan from a functional prototype into a production-grade security platform.
> **Scope**: 20 fixes across security, reliability, performance, and polish.

---

## Table of Contents

1. [🔴 PHASE 1 — Critical (Ship Blockers)](#-phase-1--critical-ship-blockers)
   - [1.1 Add Authentication & Authorization](#11-add-authentication--authorization)
   - [1.2 Replace BackgroundTasks with Celery](#12-replace-backgroundtasks-with-celery)
   - [1.3 Fix Route Collision in `enrich.py`](#13-fix-route-collision-in-enrichpy)
   - [1.4 Parallelize Enrichment Calls](#14-parallelize-enrichment-calls)
   - [1.5 Wire OSV Into the Enrichment Pipeline](#15-wire-osv-into-the-enrichment-pipeline)
   - [1.6 Add Docker Health Checks](#16-add-docker-health-checks)
   - [1.7 Secure MongoDB & Redis with Auth](#17-secure-mongodb--redis-with-auth)
   - [1.8 Remove `--reload` from Production Docker Compose](#18-remove---reload-from-production-docker-compose)
   - [1.9 Add Scan Cancellation Endpoint](#19-add-scan-cancellation-endpoint)
2. [🟡 PHASE 2 — High Priority](#-phase-2--high-priority)
   - [2.1 Implement Rate Limiting](#21-implement-rate-limiting)
   - [2.2 Implement Webhook Delivery](#22-implement-webhook-delivery)
   - [2.3 Deduplicate MongoDB Code](#23-deduplicate-mongodb-code)
   - [2.4 Add Pagination Metadata](#24-add-pagination-metadata)
   - [2.5 Secure the ZAP Daemon](#25-secure-the-zap-daemon)
   - [2.6 Fix `requirement.txt` Typo](#26-fix-requirementtxt-typo)
3. [🟢 PHASE 3 — Polish & Maintenance](#-phase-3--polish--maintenance)
   - [3.1 Fix Frontend Docker Build Context](#31-fix-frontend-docker-build-context)
   - [3.2 Fix `main.py` Direct-Run Path](#32-fix-mainpy-direct-run-path)
   - [3.3 Add `.dockerignore`](#33-add-dockerignore)
   - [3.4 Add Cache Source Indicator to Enrichment API](#34-add-cache-source-indicator-to-enrichment-api)
   - [3.5 Add Deployment Job to CI/CD](#35-add-deployment-job-to-cicd)
4. [Implementation Order](#4-implementation-order)

---

## 🔴 PHASE 1 — Critical (Ship Blockers)

### 1.1 Add Authentication & Authorization

**Problem**: Every API endpoint is publicly accessible. The config has `SECRET_KEY` and `ACCESS_TOKEN_EXPIRE_MINUTES` but no auth middleware, no login route, no JWT verification.

**Files affected**:

| File | Action |
|------|--------|
| `backend/models/user.py` | **Create** — User model (email, hashed_password, role, created_at) |
| `backend/core/auth.py` | **Create** — JWT creation/verification, password hashing, `get_current_user` dependency |
| `backend/api/routes/auth.py` | **Create** — `POST /auth/register`, `POST /auth/login`, `POST /auth/refresh` |
| `backend/main.py` | **Edit** — Add auth router to app |
| `backend/api/routes/*.py` | **Edit** — Add `Depends(get_current_user)` to all protected endpoints |
| `backend/config.py` | **Edit** — Add JWT settings fields |
| `.env.example` | **Edit** — Document new auth env vars |

**Implementation details**:

<details>
<summary><code>backend/models/user.py</code></summary>

```python
import uuid
from datetime import datetime
from enum import Enum
from typing import Optional

from pydantic import BaseModel, Field, EmailStr


class UserRole(str, Enum):
    ADMIN = "admin"
    OPERATOR = "operator"
    VIEWER = "viewer"


class UserDocument(BaseModel):
    user_id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    email: str
    hashed_password: str
    name: str = ""
    role: UserRole = UserRole.VIEWER
    is_active: bool = True
    api_key: str = Field(default_factory=lambda: str(uuid.uuid4()))
    created_at: datetime = Field(default_factory=datetime.utcnow)
    updated_at: Optional[datetime] = None
    last_login: Optional[datetime] = None


class UserCreateRequest(BaseModel):
    email: str
    password: str
    name: str = ""


class UserLoginRequest(BaseModel):
    email: str
    password: str


class UserResponse(BaseModel):
    user_id: str
    email: str
    name: str
    role: UserRole
    is_active: bool
    created_at: datetime


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    expires_in: int
    user: UserResponse
```
</details>

<details>
<summary><code>backend/core/auth.py</code></summary>

```python
from datetime import datetime, timedelta
from typing import Optional

from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from jose import JWTError, jwt
from passlib.context import CryptContext
from motor.motor_asyncio import AsyncIOMotorDatabase

from backend.config import settings
from backend.db.mongodb import get_db

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
security = HTTPBearer()


def hash_password(password: str) -> str:
    return pwd_context.hash(password)


def verify_password(plain: str, hashed: str) -> bool:
    return pwd_context.verify(plain, hashed)


def create_access_token(user_id: str, email: str, role: str) -> str:
    expire = datetime.utcnow() + timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    payload = {
        "sub": user_id,
        "email": email,
        "role": role,
        "exp": expire,
        "iat": datetime.utcnow(),
    }
    return jwt.encode(payload, settings.SECRET_KEY, algorithm="HS256")


def decode_token(token: str) -> dict:
    try:
        return jwt.decode(token, settings.SECRET_KEY, algorithms=["HS256"])
    except JWTError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired token",
        )


async def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(security),
    db: AsyncIOMotorDatabase = Depends(get_db),
) -> dict:
    payload = decode_token(credentials.credentials)
    user = await db.users.find_one({"user_id": payload["sub"]})
    if not user or not user.get("is_active", True):
        raise HTTPException(status_code=401, detail="User not found or inactive")
    return user


async def require_role(role: str):
    async def _check(user: dict = Depends(get_current_user)):
        if user["role"] != role and user["role"] != "admin":
            raise HTTPException(status_code=403, detail="Insufficient permissions")
        return user
    return _check
```
</details>

<details>
<summary><code>backend/api/routes/auth.py</code></summary>

```python
from fastapi import APIRouter, Depends, HTTPException
from motor.motor_asyncio import AsyncIOMotorDatabase

from backend.core.auth import (
    hash_password, verify_password, create_access_token, get_current_user,
)
from backend.db.mongodb import get_db
from backend.models.user import (
    UserDocument, UserCreateRequest, UserLoginRequest,
    TokenResponse, UserResponse,
)
from backend.config import settings

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/register", response_model=TokenResponse, status_code=201)
async def register(req: UserCreateRequest, db: AsyncIOMotorDatabase = Depends(get_db)):
    existing = await db.users.find_one({"email": req.email})
    if existing:
        raise HTTPException(status_code=409, detail="Email already registered")
    user = UserDocument(
        email=req.email,
        hashed_password=hash_password(req.password),
        name=req.name,
    )
    await db.users.insert_one(user.model_dump())
    token = create_access_token(user.user_id, user.email, user.role.value)
    return TokenResponse(
        access_token=token,
        expires_in=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
        user=UserResponse(
            user_id=user.user_id, email=user.email, name=user.name,
            role=user.role, is_active=user.is_active, created_at=user.created_at,
        ),
    )


@router.post("/login", response_model=TokenResponse)
async def login(req: UserLoginRequest, db: AsyncIOMotorDatabase = Depends(get_db)):
    user = await db.users.find_one({"email": req.email})
    if not user or not verify_password(req.password, user["hashed_password"]):
        raise HTTPException(status_code=401, detail="Invalid email or password")
    await db.users.update_one(
        {"user_id": user["user_id"]},
        {"$set": {"last_login": datetime.utcnow()}},
    )
    token = create_access_token(user["user_id"], user["email"], user["role"])
    return TokenResponse(
        access_token=token,
        expires_in=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
        user=UserResponse(
            user_id=user["user_id"], email=user["email"], name=user.get("name", ""),
            role=user["role"], is_active=user["is_active"], created_at=user["created_at"],
        ),
    )
```
</details>

**Protect existing routes** — in every router file, add this to the router-level dependency:

```python
router = APIRouter(prefix="/scans", tags=["scans"], dependencies=[Depends(get_current_user)])
```

Or use it selectively per-endpoint where public health endpoints are needed:

```python
@router.get("/health")  # public
async def health_check(): ...

@router.post("", response_model=ScanResponse, status_code=201)  # protected
async def create_scan(..., user: dict = Depends(get_current_user)): ...
```

**Index to add in `backend/db/mongodb.py`**:

```python
await cls.db.users.create_index("email", unique=True)
```

---

### 1.2 Replace BackgroundTasks with Celery

**Problem**: `BackgroundTasks` runs in-process. A server restart during a 30-minute ZAP scan loses the scan entirely. Celery deps are installed and `CELERY_BROKER_URL` is configured but no Celery app or tasks exist.

**Files affected**:

| File | Action |
|------|--------|
| `backend/celery_app.py` | **Create** — Celery app singleton |
| `backend/tasks/__init__.py` | **Create** — Empty init |
| `backend/tasks/scan_tasks.py` | **Create** — Celery task wrappers for scan execution |
| `backend/core/orchestrator.py` | **Edit** — Support both sync (for Celery) and current async |
| `backend/api/routes/scans.py` | **Edit** — Submit scans as Celery tasks, not BackgroundTasks |
| `backend/api/routes/zap.py` | **Edit** — Same change |
| `docker/celery_worker.Dockerfile` | **Create** — Lightweight worker image |
| `docker-compose.yml` | **Edit** — Add `worker` service |
| `backend/config.py` | **Edit** — Add Celery task routing config |

**Implementation details**:

<details>
<summary><code>backend/celery_app.py</code></summary>

```python
from celery import Celery
from backend.config import settings

celery_app = Celery(
    "sentinel_scan",
    broker=settings.CELERY_BROKER_URL,
    backend=settings.CELERY_RESULT_BACKEND,
)

celery_app.conf.update(
    task_serializer="json",
    accept_content=["json"],
    result_serializer="json",
    timezone="UTC",
    enable_utc=True,
    task_track_started=True,
    task_acks_late=True,
    worker_prefetch_multiplier=1,
    task_routes={
        "scans.*": {"queue": "scans"},
        "enrich.*": {"queue": "enrichment"},
    },
)
```
</details>

<details>
<summary><code>backend/tasks/scan_tasks.py</code></summary>

```python
import asyncio
from celery import current_task
from backend.celery_app import celery_app
from backend.core.orchestrator import scan_orchestrator


@celery_app.task(bind=True, max_retries=3, default_retry_delay=30)
def execute_scan_task(self, scan_id: str, target: str, scan_types: list, options: dict = None):
    """Celery task that wraps the async scan orchestrator."""
    loop = asyncio.new_event_loop()
    asyncio.set_event_loop(loop)
    try:
        result = loop.run_until_complete(
            scan_orchestrator.execute_scan(scan_id, target, scan_types, options)
        )
        return result
    finally:
        loop.close()


@celery_app.task(bind=True, max_retries=2, default_retry_delay=60)
def enrich_findings_task(self, scan_id: str):
    """Background enrichment after scan completes."""
    loop = asyncio.new_event_loop()
    asyncio.set_event_loop(loop)
    try:
        result = loop.run_until_complete(
            scan_orchestrator.enrich_scan_findings(scan_id)
        )
        return result
    finally:
        loop.close()
```
</details>

**Update `docker-compose.yml`** — add worker service:

```yaml
worker:
  build:
    context: .
    dockerfile: ./docker/backend.Dockerfile
  container_name: sentinel-worker
  command: celery -A backend.celery_app worker --loglevel=info --queues=scans,enrichment
  environment:
    - REDIS_URL=redis://redis:6379/0
  env_file:
    - .env
  volumes:
    - ./:/app
    - ./reports:/app/reports
    - ./scan_results:/app/scan_results
  depends_on:
    mongodb:
      condition: service_healthy
    redis:
      condition: service_healthy
  networks:
    - sentinel-network
  restart: unless-stopped
```

**Update API routes** — replace `BackgroundTasks` with `execute_scan_task.delay()`:

```python
# In scans.py and zap.py, replace:
background_tasks.add_task(scan_orchestrator.execute_scan, ...)

# With:
from backend.tasks.scan_tasks import execute_scan_task
execute_scan_task.delay(scan_id=scan_doc.scan_id, target=scan_doc.target, ...)
```

---

### 1.3 Fix Route Collision in `enrich.py`

**Problem**: `GET /{finding_id}` and `GET /{finding_id}/status` collide — FastAPI routes by declaration order, so `/status` matches `finding_id = "status"` on the first route, making the status endpoint unreachable.

**File affected**: `backend/api/routes/enrich.py`

**Solution**: Add a distinguishing prefix to the finding-id routes:

```python
# Old
@router.get("/{finding_id}")          # collides with /{finding_id}/status
@router.get("/{finding_id}/status")

# New
@router.get("/finding/{finding_id}")
async def enrich_finding_by_id(...):

@router.get("/finding/{finding_id}/status")
async def get_enrichment_status(...):
```

Update any callers that reference these endpoints.

---

### 1.4 Parallelize Enrichment Calls

**Problem**: `_enrich_all_findings()` in `backend/core/orchestrator.py:103-115` iterates findings in a `for` loop awaiting each `enrich_finding()` call sequentially. With 50 findings × CVE lookups, this is ~50 sequential HTTP requests.

**File affected**: `backend/core/orchestrator.py`

**Change**:

```python
# Old — sequential
async def _enrich_all_findings(self, db, findings):
    for finding in findings:
        try:
            enrichment = await enrich_finding(finding.model_dump())
            enrichment["enriched_at"] = datetime.utcnow().isoformat()
            await db.findings.update_one(
                {"finding_id": finding.finding_id},
                {"$set": {"enrichment": enrichment}},
            )
        except Exception:
            pass

# New — parallel with semaphore for rate limiting
from asyncio import Semaphore, gather

async def _enrich_all_findings(self, db, findings):
    sem = Semaphore(10)  # max 10 concurrent enrichments

    async def _enrich_one(finding):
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
```

---

### 1.5 Wire OSV Into the Enrichment Pipeline

**Problem**: `backend/services/osv_service.py` is fully implemented but never called. `backend/services/enrichment_service.py` only queries AbuseIPDB, VirusTotal, and NVD.

**Files affected**:

| File | Action |
|------|--------|
| `backend/services/enrichment_service.py` | **Edit** — Add OSV query in `enrich_finding()` |

**Change**:

```python
from backend.services.osv_service import query_osv

async def enrich_finding(finding: dict) -> dict:
    asset = finding.get("affected_asset", "")
    cve_id = finding.get("cve_id")
    # ... existing IP/domain/CVE logic ...

    # --- Add OSV enrichment ---
    # Extract package info from finding metadata if available
    metadata = finding.get("metadata", {}) or {}
    package = metadata.get("package_name")
    ecosystem = metadata.get("ecosystem", "PyPI")
    version = metadata.get("package_version")

    if package:
        tasks["osv"] = query_osv(package, ecosystem, version)
        enrichment["sources_queried"].append("osv")

    # ... rest of existing logic ...

    # In the results assembly:
    if "osv" in resolved:
        enrichment["osv"] = resolved["osv"]
```

Also add a heuristic: if `affected_component` looks like a package name (no dots/slashes), auto-query OSV.

---

### 1.6 Add Docker Health Checks

**Problem**: No containers have `healthcheck` blocks. Services can start in any order and the API will crash if MongoDB isn't ready yet.

**File affected**: `docker-compose.yml`

**Add health checks**:

<details>
<summary>docker-compose.yml — health check additions</summary>

```yaml
services:
  mongodb:
    image: mongo:7
    # ... existing config ...
    healthcheck:
      test: echo 'db.runCommand("ping").ok' | mongosh --quiet 2>/dev/null || exit 1
      interval: 10s
      timeout: 5s
      retries: 5
      start_period: 30s

  redis:
    image: redis:7-alpine
    # ... existing config ...
    healthcheck:
      test: ["CMD", "redis-cli", "ping"]
      interval: 10s
      timeout: 3s
      retries: 5

  api:
    # ... existing config ...
    depends_on:
      mongodb:
        condition: service_healthy
      redis:
        condition: service_healthy
    healthcheck:
      test: ["CMD", "curl", "-f", "http://localhost:8000/health"]
      interval: 30s
      timeout: 10s
      retries: 3
      start_period: 15s

  zap:
    # ... existing config ...
    healthcheck:
      test: ["CMD", "curl", "-f", "http://localhost:8080"]
      interval: 30s
      timeout: 10s
      retries: 5
      start_period: 60s
```
</details>

---

### 1.7 Secure MongoDB & Redis with Auth

**Problem**: MongoDB and Redis run without authentication on the Docker network. Any container (or compromised container) can read/write all data.

**File affected**: `docker-compose.yml`, `.env.example`, `backend/config.py`

**Changes**:

<details>
<summary>docker-compose.yml — MongoDB auth</summary>

```yaml
mongodb:
  image: mongo:7
  environment:
    MONGO_INITDB_ROOT_USERNAME: ${MONGO_USER:-sentinel}
    MONGO_INITDB_ROOT_PASSWORD: ${MONGO_PASSWORD:?err}
    MONGO_INITDB_DATABASE: sentinel_scan
  # ... existing volumes, networks ...
```

Redis auth:

```yaml
redis:
  image: redis:7-alpine
  command: redis-server --requirepass ${REDIS_PASSWORD:?err}
```

Update connection strings in `.env.example`:

```env
MONGODB_URL=mongodb://${MONGO_USER}:${MONGO_PASSWORD}@mongodb:27017/sentinel_scan?authSource=admin
REDIS_URL=redis://:${REDIS_PASSWORD}@redis:6379/0
```
</details>

**Add to `.env.example`**:

```env
# MongoDB Auth
MONGO_USER=sentinel
MONGO_PASSWORD=<REPLACE_ME_GENERATE_STRONG>

# Redis Auth
REDIS_PASSWORD=<REPLACE_ME_GENERATE_STRONG>
```

---

### 1.8 Remove `--reload` from Production Docker Compose

**Problem**: The API service runs with `--reload` which restarts the server on every file change. This is a development-only feature.

**File affected**: `docker-compose.yml`

**Change**:

```yaml
# Old
command: uvicorn backend.main:app --host 0.0.0.0 --port 8000 --reload

# New (production)
command: uvicorn backend.main:app --host 0.0.0.0 --port 8000 --workers 4

# For development, create docker-compose.override.yml:
# command: uvicorn backend.main:app --host 0.0.0.0 --port 8000 --reload
```

---

### 1.9 Add Scan Cancellation Endpoint

**Problem**: `ScanStatus.CANCELLED` exists in the enum but there's no way to cancel a running scan.

**Files affected**:

| File | Action |
|------|--------|
| `backend/api/routes/scans.py` | **Edit** — Add `POST /scans/{scan_id}/cancel` |
| `backend/core/orchestrator.py` | **Edit** — Add cancel support |
| `backend/core/plugin_manager.py` | **Edit** — Add `cancel_scan()` to plugin interface |

**Implementation**:

<details>
<summary><code>backend/api/routes/scans.py</code> addition</summary>

```python
@router.post("/{scan_id}/cancel")
async def cancel_scan(scan_id: str, db: AsyncIOMotorDatabase = Depends(get_db)):
    scan = await db.scans.find_one({"scan_id": scan_id})
    if not scan:
        raise HTTPException(status_code=404, detail="Scan not found")
    if scan["status"] not in (ScanStatus.QUEUED.value, ScanStatus.RUNNING.value):
        raise HTTPException(status_code=400, detail=f"Scan is already {scan['status']}")

    await db.scans.update_one(
        {"scan_id": scan_id},
        {"$set": {"status": ScanStatus.CANCELLED.value, "completed_at": datetime.utcnow()}},
    )
    return {"message": "Scan cancelled", "scan_id": scan_id}
```
</details>

---

## 🟡 PHASE 2 — High Priority

### 2.1 Implement Rate Limiting

**Problem**: `RATE_LIMIT_PER_MINUTE=60` in config but no rate limiting middleware is applied.

**Files affected**:

| File | Action |
|------|--------|
| `backend/main.py` | **Edit** — Add `slowapi` middleware |
| `backend/requirements.txt` | **Edit** — Add `slowapi` dependency |

**Implementation**:

```bash
pip install slowapi
```

```python
# backend/main.py
from slowapi import Limiter, _rate_limit_exceeded_handler
from slowapi.util import get_remote_address
from slowapi.errors import RateLimitExceeded

limiter = Limiter(key_func=get_remote_address, default_limits=[f"{settings.RATE_LIMIT_PER_MINUTE}/minute"])
app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)

# Apply to specific endpoints:
@router.post("")
@limiter.limit("10/minute")
async def create_scan(...):
```

---

### 2.2 Implement Webhook Delivery

**Problem**: `ScanDocument.webhook_url` is stored but never used. The orchestrator never POSTs notifications.

**File affected**: `backend/core/orchestrator.py`

**Add after scan completes**:

```python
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
    except Exception as e:
        logger.warning(f"Webhook delivery failed for {scan_id}: {e}")
```

Call this at line ~73 in orchestrator.py before the scan update.

---

### 2.3 Deduplicate MongoDB Code

**Problem**: `backend/db/mongodb.py` and `dashboard/backend/database.py` both implement the same MongoDB singleton. If schemas or indexes change in one, they drift.

**File affected**: `dashboard/backend/database.py`

**Solution**: Replace the dashboard's standalone MongoDB with an import from the backend:

```python
# dashboard/backend/database.py — replace entire file
import sys
from pathlib import Path

# Add backend to path so we can import its MongoDB module
sys.path.insert(0, str(Path(__file__).resolve().parent.parent.parent))

from backend.db.mongodb import MongoDB, get_db

__all__ = ["MongoDB", "get_db"]
```

Or better: refactor the shared DB code into a `shared/` package at the project root.

---

### 2.4 Add Pagination Metadata

**Problem**: List endpoints (scans, findings, assets) return plain arrays with no `total`, `page`, `limit` — impossible to build proper pagination in the frontend.

**File affected**: `backend/api/routes/scans.py`

**Pattern to apply to all list endpoints**:

```python
from fastapi import Query

@router.get("")
async def list_scans(
    status: Optional[str] = None,
    page: int = Query(1, ge=1),
    limit: int = Query(50, ge=1, le=500),
    db: AsyncIOMotorDatabase = Depends(get_db),
):
    query = {}
    if status:
        query["status"] = status
    total = await db.scans.count_documents(query)
    cursor = db.scans.find(query).sort("created_at", -1).skip((page - 1) * limit).limit(limit)
    scans = await cursor.to_list(length=limit)
    return {
        "data": [ScanResponse(...) for scan in scans],
        "total": total,
        "page": page,
        "limit": limit,
        "pages": (total + limit - 1) // limit,
    }
```

Apply the same pattern to `findings.py` and `assets.py`.

---

### 2.5 Secure the ZAP Daemon

**Problem**: ZAP runs with `api.disablekey=true` and `api.addrs.addr.name=.*` — no authentication, anyone on the network can control it.

**File affected**: `docker-compose.yml`, `.env.example`

**Changes**:

```yaml
# docker-compose.yml — ZAP service
zap:
  image: ghcr.io/zaproxy/zaproxy:stable
  command: >
    zap.sh -daemon -host 0.0.0.0 -port 8080
    -config api.key=${ZAP_API_KEY:-}
    -config api.addrs.addr.name=sentinel-api
    -config api.addrs.addr.regex=false
```

Set a strong `ZAP_API_KEY` in `.env`:

```env
ZAP_API_KEY=<generate_random_hex_32>
```

Update `backend/plugins/zap/zap_client.py` to always pass the API key (it already does, but now it's required).

---

### 2.6 Fix `requirement.txt` Typo

**Problem**: Root-level requirement file is named `requirement.txt` (missing 's').

**File affected**: `requirement.txt`

**Action**: Rename to `requirements.txt` and verify no scripts reference the old name.

```powershell
Rename-Item -LiteralPath "requirement.txt" -NewName "requirements.txt"
```

---

## 🟢 PHASE 3 — Polish & Maintenance

### 3.1 Fix Frontend Docker Build Context

**Problem**: `docker-compose.yml` sets `context: ./dashboard/frontend` and `dockerfile: ../../docker/frontend.Dockerfile`. This is fragile.

**Solution**: Move the Dockerfile inside the frontend directory:

```powershell
Move-Item -LiteralPath "docker/frontend.Dockerfile" -Destination "dashboard/frontend/Dockerfile"
```

Then update `docker-compose.yml`:

```yaml
frontend:
  build:
    context: ./dashboard/frontend
    dockerfile: Dockerfile
```

### 3.2 Fix `main.py` Direct-Run Path

**Problem**: `backend/main.py` runs with `uvicorn.run("main:app", ...)` which is a relative path — it won't work when run from the project root.

**Fix**:

```python
# backend/main.py — line 75
if __name__ == "__main__":
    import uvicorn
    uvicorn.run(
        "backend.main:app",
        host="0.0.0.0",
        port=8000,
        reload=settings.DEBUG,
    )
```

### 3.3 Add `.dockerignore`

**Problem**: No `.dockerignore` file exists. The Docker build context sends everything — `node_modules`, `.venv`, `logs/`, `data/`, `__pycache__/`, `.git/` — making builds slow.

**File to create**: `.dockerignore`

```
.git
.gitignore
__pycache__
*.pyc
node_modules
.venv
venv
logs
data
reports
scan_results
.env
*.md
!README.md
```

### 3.4 Add Cache Source Indicator to Enrichment API

**Problem**: `GET /enrich/finding/{finding_id}` returns enrichment data but the caller can't tell if it's cached or freshly fetched.

**Fix** in `backend/api/routes/enrich.py`:

```python
if cached and not refresh:
    return {
        **cached,
        "cache_hit": True,
        "refreshed_at": datetime.utcnow().isoformat(),
    }

enrichment = await enrich_finding(finding)
enrichment["enriched_at"] = datetime.utcnow().isoformat()
enrichment["cache_hit"] = False

await db.findings.update_one(
    {"finding_id": finding_id},
    {"$set": {"enrichment": enrichment}},
)
return enrichment
```

### 3.5 Add Deployment Job to CI/CD

**Problem**: The CI pipeline at `.github/workflows/ci.yml` runs tests and builds but never deploys.

**Add a deploy job** (example for Docker Compose on a remote host):

```yaml
deploy:
  runs-on: ubuntu-latest
  needs: [docker-build-verification]
  if: github.ref == 'refs/heads/main'
  steps:
    - uses: actions/checkout@v6

    - name: Deploy via SSH
      uses: appleboy/ssh-action@v1.0.3
      with:
        host: ${{ secrets.DEPLOY_HOST }}
        username: ${{ secrets.DEPLOY_USER }}
        key: ${{ secrets.DEPLOY_SSH_KEY }}
        script: |
          cd /opt/sentinel-scan
          git pull
          cp .env.example .env
          docker compose pull
          docker compose up -d --remove-orphans
          docker system prune -f
```

---

## 4. Implementation Order

The recommended order is designed to minimize risk — fix the most critical security and reliability issues first, then layer on features.

```
Week 1 — Security Foundation
├── 1.1 Authentication & Authorization    [2-3 days]
├── 1.7 MongoDB & Redis Auth              [0.5 day]
├── 2.5 Secure ZAP Daemon                 [0.5 day]
└── 2.1 Rate Limiting                     [0.5 day]

Week 2 — Reliability & Performance
├── 1.2 BackgroundTasks → Celery          [2-3 days]
├── 1.4 Parallelize Enrichment            [0.5 day]
├── 1.6 Docker Health Checks              [0.5 day]
└── 1.9 Scan Cancellation                 [0.5 day]

Week 3 — Feature Completeness
├── 1.3 Fix Route Collision               [0.25 day]
├── 1.5 Wire OSV Into Enrichment          [0.5 day]
├── 2.2 Webhook Delivery                  [0.5 day]
├── 2.4 Pagination Metadata               [0.5 day]
└── 2.3 Deduplicate MongoDB Code          [0.5 day]

Week 4 — Polish & Infrastructure
├── 3.1 Frontend Docker Context           [0.25 day]
├── 3.2 Fix main.py Path                  [0.25 day]
├── 3.3 Add .dockerignore                 [0.25 day]
├── 3.4 Cache Indicator                   [0.25 day]
├── 3.5 CI/CD Deploy Job                  [0.5 day]
└── 2.6 Fix requi-rement.txt Typo         [0.1 day]
```

**Estimated total effort**: ~14-18 days for one developer.

---

## Quick-Reference: Files to Create vs. Edit

| Action | Count | Files |
|--------|-------|-------|
| **Create** | 8 | `models/user.py`, `core/auth.py`, `api/routes/auth.py`, `celery_app.py`, `tasks/__init__.py`, `tasks/scan_tasks.py`, `docker/celery_worker.Dockerfile`, `.dockerignore` |
| **Edit** | 15 | `main.py` (×2), `config.py`, `orchestrator.py`, `enrichment_service.py`, `enrich.py` (routes), `scans.py` (routes), `zap.py` (routes), `findings.py`, `assets.py`, `database.py` (dashboard), `mongodb.py`, `docker-compose.yml`, `.env.example`, `requirements.txt`, `ci.yml` |
| **Rename** | 2 | `requirement.txt` → `requirements.txt`, `frontend.Dockerfile` → `dashboard/frontend/Dockerfile` |
| **Delete** | 1 | `docker/frontend.Dockerfile` (moved) |
