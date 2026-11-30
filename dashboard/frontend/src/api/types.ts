// Types derived from the real backend Pydantic schemas:
//   backend/models/scan.py, backend/models/finding.py, backend/models/asset.py,
//   backend/api/routes/*.py, backend/services/*.py
// Do not add fields here that the backend does not return.

// ── enums ─────────────────────────────────────────────────────────────
export type ScanStatus =
  | 'queued'
  | 'running'
  | 'enriching'
  | 'completed'
  | 'failed'
  | 'cancelled'

export const TERMINAL_SCAN_STATUSES: ScanStatus[] = [
  'completed',
  'failed',
  'cancelled',
]

export type ScanType =
  | 'network'
  | 'vulnerability'
  | 'web'
  | 'container'
  | 'secrets'
  | 'iac'
  | 'cloud'

export type Severity = 'critical' | 'high' | 'medium' | 'low' | 'info'

export type FindingStatus =
  | 'open'
  | 'in_progress'
  | 'resolved'
  | 'false_positive'
  | 'accepted_risk'

export type AssetType =
  | 'server'
  | 'workstation'
  | 'network_device'
  | 'web_application'
  | 'container'
  | 'cloud_resource'
  | 'other'

export type AssetCriticality = 'critical' | 'high' | 'medium' | 'low'

// ── pagination envelope ───────────────────────────────────────────────
export interface Paginated<T> {
  data: T[]
  total: number
  page: number
  limit: number
  pages: number
}

// ── scans ─────────────────────────────────────────────────────────────
export interface ScanOptions {
  port_range?: string | null
  scan_speed?: string | null
  scan_intensity?: string | null
  authenticated?: boolean | null
  credentials?: Record<string, unknown> | null
  custom_args?: Record<string, unknown> | null
}

export interface ScanLogEntry {
  ts: string
  phase?: string | null
  message: string
}

export interface Scan {
  scan_id: string
  target: string
  scan_types: ScanType[]
  status: ScanStatus
  progress: number
  phase?: string | null
  logs?: ScanLogEntry[] | null
  findings_count: number
  risk_score?: number | null
  severity_breakdown?: Record<Severity, number> | null
  created_at: string
  started_at?: string | null
  completed_at?: string | null
  estimated_duration?: string | null
  error_message?: string | null
  errors?: { plugin?: string; error?: string }[] | null
  tags: string[]
}

export interface CreateScanRequest {
  target: string
  scan_types: ScanType[]
  options?: ScanOptions
  webhook_url?: string | null
  tags?: string[]
}

// ── findings ──────────────────────────────────────────────────────────
export interface Finding {
  finding_id: string
  scan_id: string
  scanner_name?: string
  title: string
  description: string
  severity: Severity
  cvss_score?: number | null
  cvss_vector?: string | null
  cve_id?: string | null
  cwe_id?: string | null
  affected_asset: string
  affected_component?: string | null
  port?: number | null
  protocol?: string | null
  exploit_available: boolean
  epss_score?: number | null
  risk_score?: number | null
  remediation?: string | null
  references: string[]
  status: FindingStatus
  discovered_at: string
  updated_at?: string | null
}

export interface FindingUpdateRequest {
  status?: FindingStatus
  assigned_to?: string
  notes?: string
}

// ── assets ────────────────────────────────────────────────────────────
export interface Asset {
  asset_id: string
  hostname?: string | null
  ip_address?: string | null
  asset_type: AssetType
  criticality: AssetCriticality
  tags: string[]
  vulnerability_count: number
  last_scanned?: string | null
  risk_score?: number | null
  created_at: string
}

export interface CreateAssetRequest {
  hostname?: string
  ip_address?: string
  asset_type: AssetType
  criticality?: AssetCriticality
  tags?: string[]
  metadata?: Record<string, unknown>
}

// ── zap ───────────────────────────────────────────────────────────────
export interface ZapStatus {
  connected: boolean
  version?: string | null
  proxy_url: string
  message: string
}

export interface ZapScanResponse {
  scan_id: string
  target: string
  intensity: string
  status: string
  message: string
}

// ── health / plugins / system ─────────────────────────────────────────
export interface Health {
  status: string
  database: string
  plugins: number
}

export interface HealthWithLatency extends Health {
  /** Round-trip ms of the health request, measured in the browser. */
  latencyMs: number
}

// ── dashboard stats (GET /api/v1/stats/summary) ───────────────────────
export interface TopRiskyAsset {
  asset_id?: string
  hostname?: string | null
  ip_address?: string | null
  risk_score?: number | null
  vulnerability_count?: number
  last_scanned?: string | null
}

export interface ScanActivityPoint {
  date: string
  count: number
}

export interface StatsSummary {
  scans: {
    total: number
    running: number
    completed: number
    failed: number
    cancelled: number
  }
  findings: {
    total: number
    open: number
    by_severity: Record<Severity, number>
  }
  assets: {
    total: number
    monitored: number
    top_risky: TopRiskyAsset[]
  }
  scan_activity: ScanActivityPoint[]
}

export interface PluginInfo {
  name: string
  version: string
  description: string
  supported_targets: string[]
  initialized: boolean
}

export interface Integrations {
  [provider: string]: { configured: boolean; note?: string }
}

// ── auth ──────────────────────────────────────────────────────────────
export interface User {
  user_id: string
  email: string
  name: string
  role: string
  is_active: boolean
  created_at: string
}

export interface TokenResponse {
  access_token: string
  token_type: string
  expires_in: number
  user: User
}

// ── threat-intel enrichment (backend/services/*.py shapes) ────────────
export interface ProviderResult {
  source: string
  success: boolean
  error?: string
  raw?: Record<string, unknown>
  [key: string]: unknown
}

export interface FindingEnrichment {
  sources_queried?: string[]
  note?: string
  abuseipdb?: ProviderResult
  virustotal?: ProviderResult
  nvd?: ProviderResult
  osv?: ProviderResult
  asset?: string
  cve_id?: string | null
  enriched_at?: string
  cache_hit?: boolean
}
