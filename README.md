# Sentinel-Scan

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Python 3.11+](https://img.shields.io/badge/python-3.11+-blue.svg)](https://www.python.org/downloads/)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.104+-green.svg)](https://fastapi.tiangolo.com/)

Sentinel-Scan is a vulnerability scanning and threat intelligence platform built on FastAPI, Nmap, and OWASP ZAP. It runs network and web scans, enriches findings against public threat feeds, and serves a terminal-style React dashboard.

## Features

- **Network scanning (Nmap):** Port scanning, service detection, OS fingerprinting, and severity categorization for exposed ports.
- **Web scanning (OWASP ZAP):** Connects to the ZAP daemon for target validation, spider crawling, passive analysis, and active scanning (`quick` for spider/passive, `full` for active).
- **Threat intelligence enrichment:** Queries NVD (CVSS scores and CVE details), VirusTotal (IP/domain checks), AbuseIPDB (IP reputation), and OSV (open-source package vulnerabilities).
- **Reporting:** Exports HTML reports (Jinja2 templates with severity charts) and JSON reports.
- **CLI (`scripts/sentinel_cli.py`):** Runs scans from the terminal with phase progress bars, external-target authorization prompts, and HTML/JSON export.
- **REST API:** FastAPI endpoints under `/api/v1` for `/scans`, `/findings`, `/assets`, `/zap`, `/auth`, `/stats`, and `/system`.

## Architecture

1. **FastAPI backend (`backend/`):** Orchestrates scanner plugins, handles JWT authentication, and serves the REST API.
2. **Database:** Supports **Supabase (PostgreSQL)** when `SUPABASE_URL` and `SUPABASE_KEY` are set in `.env`, or **MongoDB** (`MONGODB_URL`) by default.
3. **Redis & Celery:** Background task queue for long-running scans.
4. **Scanner daemons:** External OWASP ZAP daemon and Nmap binary.

## Getting Started

### Prerequisites

- Python 3.11+
- Node.js 18+ (for the dashboard)
- Docker & Docker Compose (optional, for containerized MongoDB, Redis, and ZAP)

### Local Setup

1. Clone the repository and copy the environment file:
   ```bash
   git clone https://github.com/xenon-creator/Sentinel-Scan.git
   cd Sentinel-Scan
   cp .env.example .env
   ```
2. Add your database credentials (`SUPABASE_URL` / `SUPABASE_KEY` or `MONGODB_URL`), `SECRET_KEY`, and optional API keys (`NVD_API_KEY`, `VIRUSTOTAL_API_KEY`, `ABUSEIPDB_API_KEY`) to `.env`.
3. Start the backend:
   ```bash
   python -m uvicorn backend.main:app --host 0.0.0.0 --port 8000 --reload
   ```
4. Start the frontend:
   ```bash
   cd dashboard/frontend
   npm install
   npm run dev
   ```
   The dashboard runs at `http://localhost:3000` and connects to `VITE_API_BASE_URL` (default `http://localhost:8000`).

### Docker Compose

```bash
docker compose up -d
```

This starts the frontend behind nginx on port `3000`, the FastAPI backend on port `8000`, Celery worker, MongoDB, Redis, and the ZAP daemon.

### CLI Usage

```bash
# Check ZAP daemon status
python scripts/sentinel_cli.py --zap-status

# Run a quick web scan (spider + passive analysis)
python scripts/sentinel_cli.py --target http://example.local --scan zap --intensity quick

# Run a full active web scan and export an HTML report
python scripts/sentinel_cli.py --target http://example.local --scan zap --intensity full --export html
```

### REST API Examples

```bash
# Start a ZAP scan
curl -X POST http://localhost:8000/api/v1/zap/scan \
  -H "Content-Type: application/json" \
  -d '{"target": "http://example.local", "intensity": "quick"}'

# Check scan status
curl http://localhost:8000/api/v1/zap/scan/<scan_id>/status

# Download HTML report
curl -o report.html http://localhost:8000/api/v1/zap/scan/<scan_id>/report/html
```

## Terminal Dashboard

The dashboard in `dashboard/frontend` is a keyboard-driven UI over the core API. Every table, counter, and log line is fetched live from the backend. Keys `1`–`6` switch pages:

- `[1] scan` — New-scan form with target validation, scanner selection, `quick`/`full` intensity, and authorization confirmation.
- `[2] scans` — Scan history with status filter and target search; click a row for `/scans/<id>` live phase progress, log stream, and exports.
- `[3] findings` — Filterable, sortable findings table with remediation, references, threat-intel enrichment, and status updates.
- `[4] assets` — Discovered assets with risk score, open-finding count, and last-scanned timestamp.
- `[5] reports` — Completed scans with HTML/JSON downloads and a sandboxed HTML preview.
- `[6] zap` — ZAP daemon status, backend health, registered scanners, and threat-intel provider status.

## Project Structure

- `backend/core/` — Orchestration, plugin management, authentication, and logging.
- `backend/db/` — Database adapters (`supabase_db.py`, `mongodb.py`).
- `backend/plugins/` — Scanner integrations (`base.py`, `nmap_scanner.py`, `zap/`).
- `backend/services/` — Threat-intel enrichment and HTML/JSON report generation.
- `backend/api/routes/` — FastAPI endpoints.
- `backend/models/` — Pydantic schemas.
- `backend/templates/` — Jinja2 HTML report templates.
- `scripts/sentinel_cli.py` — Standalone CLI.
- `dashboard/frontend/` — Vite + React + TypeScript dashboard.

## Disclaimer

Always obtain explicit written authorization before scanning any target. The OWASP ZAP `full` scan mode sends active attack payloads. You are responsible for complying with all applicable laws and regulations.
