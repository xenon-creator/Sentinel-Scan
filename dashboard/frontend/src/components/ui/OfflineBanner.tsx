import { API_BASE_URL } from '../../api/client'
import { useHealth } from '../../api/hooks'
import { TextButton } from './Buttons'

/**
 * Persistent banner when the backend is unreachable. Pages receive
 * `online` and disable mutating actions; they never fall back to demo
 * data — lists just show their real error state underneath.
 */
export default function OfflineBanner({ online }: { online: boolean }) {
  const health = useHealth()
  if (online) return null

  const detail = health.error?.message ?? `backend unreachable at ${API_BASE_URL}`

  return (
    <div
      role="alert"
      className="border-b border-crit bg-crit/10 px-3 py-1.5 text-crit flex items-center justify-between gap-3 flex-wrap"
    >
      <span>{detail}</span>
      <TextButton label="recheck" onClick={() => health.refetch()} />
    </div>
  )
}
