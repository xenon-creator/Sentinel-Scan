import axios, { AxiosError, AxiosInstance } from 'axios'
import type {
  Asset,
  CreateAssetRequest,
  CreateScanRequest,
  Finding,
  FindingUpdateRequest,
  FindingEnrichment,
  Health,
  HealthWithLatency,
  Integrations,
  Paginated,
  PluginInfo,
  Scan,
  ScanStatus,
  StatsSummary,
  TokenResponse,
  ZapStatus,
} from './types'

// Single API base URL. Everything the UI shows comes from this backend.
export const API_BASE_URL: string =
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000'

const TOKEN_KEY = 'sentinel_token'

// ── token storage ─────────────────────────────────────────────────────
export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY)
}

export function setToken(token: string): void {
  localStorage.setItem(TOKEN_KEY, token)
}

export function clearToken(): void {
  localStorage.removeItem(TOKEN_KEY)
}

// Fired by the 401 interceptor; App listens to drop back to the login view.
export const AUTH_CHANGE_EVENT = 'sentinel:auth-expired'

// ── error type ────────────────────────────────────────────────────────
export class ApiError extends Error {
  status: number | null // HTTP status; null when the backend is unreachable
  detail: string

  constructor(message: string, status: number | null) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.detail = message
  }

  get offline(): boolean {
    return this.status === null
  }
}

function toApiError(err: unknown): ApiError {
  if (err instanceof ApiError) return err
  if (axios.isAxiosError(err)) {
    const axiosErr = err as AxiosError<{ detail?: string }>
    if (axiosErr.response) {
      const data = axiosErr.response.data as { detail?: string | unknown[] } | undefined
      const detail =
        typeof data?.detail === 'string'
          ? data.detail
          : Array.isArray(data?.detail)
            ? (data.detail as { msg?: string }[])
                .map((d) => d?.msg ?? String(d))
                .join('; ')
            : undefined
      return new ApiError(
        detail || `request failed with status ${axiosErr.response.status}`,
        axiosErr.response.status,
      )
    }
    // No response: backend unreachable, refused, CORS, timeout...
    return new ApiError(`backend unreachable at ${API_BASE_URL}`, null)
  }
  return new ApiError(err instanceof Error ? err.message : String(err), null)
}

// ── axios instance ────────────────────────────────────────────────────
const client: AxiosInstance = axios.create({
  baseURL: `${API_BASE_URL}/api/v1`,
  timeout: 15_000,
  headers: { 'Content-Type': 'application/json' },
})

client.interceptors.request.use((config) => {
  const token = getToken()
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

client.interceptors.response.use(
  (res) => res,
  (err) => {
    const apiErr = toApiError(err)
    // Expired/invalid session: clear the token and let the UI show login.
    if (apiErr.status === 401 && getToken()) {
      clearToken()
      window.dispatchEvent(new Event(AUTH_CHANGE_EVENT))
    }
    return Promise.reject(apiErr)
  },
)

// ── auth ──────────────────────────────────────────────────────────────
export async function login(email: string, password: string): Promise<TokenResponse> {
  try {
    const res = await client.post<TokenResponse>('/auth/login', { email, password })
    return res.data
  } catch (err) {
    throw toApiError(err)
  }
}

export async function register(
  email: string,
  password: string,
  name: string,
): Promise<TokenResponse> {
  try {
    const res = await client.post<TokenResponse>('/auth/register', {
      email,
      password,
      name,
    })
    return res.data
  } catch (err) {
    throw toApiError(err)
  }
}

// ── scans ─────────────────────────────────────────────────────────────
export interface ScanListParams {
  status?: string
  target?: string
  page?: number
  limit?: number
}

export async function listScans(params: ScanListParams = {}): Promise<Paginated<Scan>> {
  try {
    const res = await client.get<Paginated<Scan>>('/scans', { params })
    return res.data
  } catch (err) {
    throw toApiError(err)
  }
}

export async function getScan(scanId: string): Promise<Scan> {
  try {
    const res = await client.get<Scan>(`/scans/${encodeURIComponent(scanId)}`)
    return res.data
  } catch (err) {
    throw toApiError(err)
  }
}

export async function createScan(body: CreateScanRequest): Promise<Scan> {
  try {
    const res = await client.post<Scan>('/scans', body)
    return res.data
  } catch (err) {
    throw toApiError(err)
  }
}

export async function cancelScan(
  scanId: string,
): Promise<{ message: string; scan_id: string; worker_task_revoked?: boolean }> {
  try {
    const res = await client.post(`/scans/${encodeURIComponent(scanId)}/cancel`)
    return res.data
  } catch (err) {
    throw toApiError(err)
  }
}

export async function deleteScan(
  scanId: string,
): Promise<{ message: string; scan_id: string }> {
  try {
    const res = await client.delete(`/scans/${encodeURIComponent(scanId)}`)
    return res.data
  } catch (err) {
    throw toApiError(err)
  }
}

// ── findings ──────────────────────────────────────────────────────────
export interface FindingListParams {
  scan_id?: string
  severity?: string
  status?: string
  scanner?: string
  asset?: string
  sort_by?: string
  order?: 'asc' | 'desc'
  page?: number
  limit?: number
}

export async function listFindings(
  params: FindingListParams = {},
): Promise<Paginated<Finding>> {
  try {
    const res = await client.get<Paginated<Finding>>('/findings', { params })
    return res.data
  } catch (err) {
    throw toApiError(err)
  }
}

export async function getFinding(findingId: string): Promise<Finding> {
  try {
    const res = await client.get<Finding>(`/findings/${encodeURIComponent(findingId)}`)
    return res.data
  } catch (err) {
    throw toApiError(err)
  }
}

export async function updateFinding(
  findingId: string,
  body: FindingUpdateRequest,
): Promise<Finding> {
  try {
    const res = await client.patch<Finding>(
      `/findings/${encodeURIComponent(findingId)}`,
      body,
    )
    return res.data
  } catch (err) {
    throw toApiError(err)
  }
}

// ── enrichment (no auth required by the backend) ──────────────────────
export async function getFindingEnrichment(
  findingId: string,
  refresh = false,
): Promise<FindingEnrichment> {
  try {
    const res = await client.get<FindingEnrichment>(
      `/enrich/finding/${encodeURIComponent(findingId)}`,
      { params: refresh ? { refresh: true } : undefined },
    )
    return res.data
  } catch (err) {
    throw toApiError(err)
  }
}

// ── assets ────────────────────────────────────────────────────────────
export async function listAssets(params: {
  page?: number
  limit?: number
} = {}): Promise<Paginated<Asset>> {
  try {
    const res = await client.get<Paginated<Asset>>('/assets', { params })
    return res.data
  } catch (err) {
    throw toApiError(err)
  }
}

export async function getAsset(assetId: string): Promise<Asset> {
  try {
    const res = await client.get<Asset>(`/assets/${encodeURIComponent(assetId)}`)
    return res.data
  } catch (err) {
    throw toApiError(err)
  }
}

export async function createAsset(body: CreateAssetRequest): Promise<Asset> {
  try {
    const res = await client.post<Asset>('/assets', body)
    return res.data
  } catch (err) {
    throw toApiError(err)
  }
}

// ── zap ───────────────────────────────────────────────────────────────
export async function getZapStatus(): Promise<ZapStatus> {
  try {
    const res = await client.get<ZapStatus>('/zap/status')
    return res.data
  } catch (err) {
    throw toApiError(err)
  }
}

// ── reports (backend generates on demand; completed scans only) ───────
export function reportUrl(scanId: string, format: 'html' | 'json'): string {
  const suffix = format === 'html' ? 'report/html' : 'report'
  return `${client.defaults.baseURL}/zap/scan/${encodeURIComponent(scanId)}/${suffix}`
}

export async function fetchReport(
  scanId: string,
  format: 'html' | 'json',
): Promise<string> {
  try {
    const res = await client.get<string>(
      `/zap/scan/${encodeURIComponent(scanId)}/${format === 'html' ? 'report/html' : 'report'}`,
      { responseType: 'text', transformResponse: [(d) => d] },
    )
    return res.data
  } catch (err) {
    throw toApiError(err)
  }
}

// ── health / plugins / system ─────────────────────────────────────────
// NOTE: /health lives outside the /api/v1 prefix.
export async function getHealth(): Promise<HealthWithLatency> {
  try {
    const t0 = performance.now()
    const res = await axios.get<Health>(`${API_BASE_URL}/health`, {
      timeout: 5_000,
    })
    return { ...res.data, latencyMs: Math.round(performance.now() - t0) }
  } catch (err) {
    throw toApiError(err)
  }
}

export async function getStatsSummary(): Promise<StatsSummary> {
  try {
    const res = await client.get<StatsSummary>('/stats/summary')
    return res.data
  } catch (err) {
    throw toApiError(err)
  }
}

export async function listPlugins(): Promise<PluginInfo[]> {
  try {
    const res = await client.get<{ plugins: PluginInfo[] }>('/plugins')
    return res.data.plugins
  } catch (err) {
    throw toApiError(err)
  }
}

export async function getIntegrations(): Promise<Integrations> {
  try {
    const res = await client.get<Integrations>('/system/integrations')
    return res.data
  } catch (err) {
    throw toApiError(err)
  }
}

// ── helpers ───────────────────────────────────────────────────────────
export function isTerminalScanStatus(status: ScanStatus): boolean {
  return status === 'completed' || status === 'failed' || status === 'cancelled'
}
