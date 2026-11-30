import {
  useMutation,
  useQuery,
  useQueryClient,
  UseMutationResult,
  UseQueryResult,
} from '@tanstack/react-query'
import {
  ApiError,
  cancelScan,
  createScan,
  deleteScan,
  getFinding,
  getFindingEnrichment,
  getHealth,
  getIntegrations,
  getScan,
  getStatsSummary,
  getZapStatus,
  listAssets,
  listFindings,
  listPlugins,
  listScans,
  login,
  register,
  updateFinding,
} from './client'
import type { FindingListParams, ScanListParams } from './client'
import type {
  Finding,
  FindingEnrichment,
  FindingUpdateRequest,
  HealthWithLatency,
  Integrations,
  Paginated,
  PluginInfo,
  Scan,
  StatsSummary,
  TokenResponse,
  ZapStatus,
} from './types'

const STALE = 5_000

// ── status polling (top bar / sidebar) ────────────────────────────────
export function useHealth(): UseQueryResult<HealthWithLatency, Error> {
  return useQuery({
    queryKey: ['health'],
    queryFn: getHealth,
    refetchInterval: 10_000,
    staleTime: 0,
    retry: 0,
  })
}

/** Overview aggregates from GET /api/v1/stats/summary (real data only). */
export function useStats(): UseQueryResult<StatsSummary, Error> {
  return useQuery({
    queryKey: ['stats'],
    queryFn: getStatsSummary,
    refetchInterval: 15_000,
    staleTime: STALE,
  })
}

/** True only when the backend answered AND its database is connected. */
export function useBackendOnline(): boolean {
  const health = useHealth()
  return health.isSuccess && health.data?.database === 'connected'
}

export function useZapStatus(): UseQueryResult<ZapStatus, Error> {
  return useQuery({
    queryKey: ['zap-status'],
    queryFn: getZapStatus,
    refetchInterval: 10_000,
    staleTime: STALE,
    retry: 0,
  })
}

// ── auth ──────────────────────────────────────────────────────────────
type AuthVars = { email: string; password: string; name?: string }

export function useLogin(): UseMutationResult<TokenResponse, Error, AuthVars> {
  return useMutation({
    mutationFn: ({ email, password }: AuthVars) => login(email, password),
  })
}

export function useRegister(): UseMutationResult<TokenResponse, Error, AuthVars> {
  return useMutation({
    mutationFn: ({ email, password, name }: AuthVars) =>
      register(email, password, name ?? ''),
  })
}

// ── scans ─────────────────────────────────────────────────────────────
export function useScans(
  params: ScanListParams,
): UseQueryResult<Paginated<Scan>, Error> {
  return useQuery({
    queryKey: ['scans', params],
    queryFn: () => listScans(params),
    staleTime: STALE,
  })
}

export function useScan(scanId: string): UseQueryResult<Scan, Error> {
  return useQuery({
    queryKey: ['scan', scanId],
    queryFn: () => getScan(scanId),
    // Poll while the scan is live; stop once it reaches a terminal state.
    refetchInterval: (query) => {
      const status = query.state.data?.status
      if (
        status === 'completed' ||
        status === 'failed' ||
        status === 'cancelled'
      ) {
        return false
      }
      return 2_000
    },
    staleTime: 0,
    retry: (failureCount, error) => {
      // A missing scan will never appear; transient network blips retry a bit.
      if (error instanceof ApiError && error.status === 404) return false
      return failureCount < 3
    },
  })
}

export function useCreateScan(): UseMutationResult<
  Scan,
  Error,
  Parameters<typeof createScan>[0]
> {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: createScan,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['scans'] })
    },
  })
}

export function useCancelScan(): UseMutationResult<
  { message: string; scan_id: string; worker_task_revoked?: boolean },
  Error,
  string
> {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (scanId: string) => cancelScan(scanId),
    onSuccess: (_data, scanId) => {
      void queryClient.invalidateQueries({ queryKey: ['scan', scanId] })
      void queryClient.invalidateQueries({ queryKey: ['scans'] })
    },
  })
}

export function useDeleteScan(): UseMutationResult<
  { message: string; scan_id: string },
  Error,
  string
> {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (scanId: string) => deleteScan(scanId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['scans'] })
    },
  })
}

// ── findings ──────────────────────────────────────────────────────────
export function useFindings(
  params: FindingListParams,
): UseQueryResult<Paginated<Finding>, Error> {
  return useQuery({
    queryKey: ['findings', params],
    queryFn: () => listFindings(params),
    // Keep a live view while any referenced scan is still running; lists
    // without scan_id just use the default stale/refetch behavior.
    refetchInterval: params.scan_id ? 2_000 : false,
    staleTime: params.scan_id ? 0 : STALE,
  })
}

export function useFinding(
  findingId: string | null,
): UseQueryResult<Finding, Error> {
  return useQuery({
    queryKey: ['finding', findingId],
    queryFn: () => getFinding(findingId as string),
    enabled: findingId !== null,
    staleTime: STALE,
  })
}

export function useUpdateFinding(): UseMutationResult<
  Finding,
  Error,
  { findingId: string; body: FindingUpdateRequest }
> {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ findingId, body }) => updateFinding(findingId, body),
    onSuccess: (updated) => {
      void queryClient.invalidateQueries({ queryKey: ['findings'] })
      void queryClient.setQueryData(['finding', updated.finding_id], updated)
    },
  })
}

export function useEnrichment(
  findingId: string | null,
): UseQueryResult<FindingEnrichment, Error> {
  return useQuery({
    queryKey: ['enrichment', findingId],
    queryFn: () => getFindingEnrichment(findingId as string),
    enabled: findingId !== null,
    staleTime: 60_000,
    retry: (failureCount, error) => {
      if (error instanceof ApiError && error.status === 404) return false
      return failureCount < 2
    },
  })
}

// ── assets ────────────────────────────────────────────────────────────
export function useAssets(params: {
  page?: number
  limit?: number
}): UseQueryResult<Paginated<import('./types').Asset>, Error> {
  return useQuery({
    queryKey: ['assets', params],
    queryFn: () => listAssets(params),
    staleTime: STALE,
  })
}

// ── system ────────────────────────────────────────────────────────────
export function usePlugins(): UseQueryResult<PluginInfo[], Error> {
  return useQuery({
    queryKey: ['plugins'],
    queryFn: listPlugins,
    staleTime: 30_000,
  })
}

export function useIntegrations(): UseQueryResult<Integrations, Error> {
  return useQuery({
    queryKey: ['integrations'],
    queryFn: getIntegrations,
    staleTime: 30_000,
  })
}
