// Client-side target classification for the scan form.
// Pure detection — no network calls, no backend dependency.

export type TargetKind = 'ipv4' | 'ipv6' | 'cidr' | 'domain' | 'url'

export interface TargetInfo {
  kind: TargetKind | null
  valid: boolean
  host: string // hostname/IP portion (for confirmation typing)
  scanner: 'nmap' | 'zap' | null // auto-suggest
  external: boolean // true => requires typed confirmation
  error?: string
}

const IPV4_RE = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/
const IPV6_RE = /^[0-9a-f:]{2,45}$/i
const CIDR_RE = /^(\S+)\/(\d{1,3})$/
const DOMAIN_RE =
  /^(?=.{1,253}\.?$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}\.?$/i
const URL_RE = /^https?:\/\/\S+$/i

const INTERNAL_HOSTS = new Set(['localhost', '127.0.0.1', '::1', '0.0.0.0'])

function octetOk(n: string): boolean {
  const v = Number(n)
  return Number.isInteger(v) && v >= 0 && v <= 255
}

function isPrivateIpv4(ip: string): boolean {
  const m = IPV4_RE.exec(ip)
  if (!m) return false
  const [a, b] = [Number(m[1]), Number(m[2])]
  if (a === 10 || a === 127 || a === 0) return true
  if (a === 192 && b === 168) return true
  if (a === 172 && b >= 16 && b <= 31) return true
  if (a === 169 && b === 254) return true
  return false
}

/**
 * Classify a pasted target: IP, CIDR, hostname, or URL.
 * Decides kind, suggests a scanner (URL -> zap, IP/CIDR -> nmap) and
 * flags external targets (everything that is not localhost/private).
 */
export function classifyTarget(raw: string): TargetInfo {
  const input = raw.trim()
  const base: TargetInfo = {
    kind: null,
    valid: false,
    host: '',
    scanner: null,
    external: false,
  }

  if (!input) return { ...base, error: 'target is empty' }
  if (/\s/.test(input)) return { ...base, error: 'target must not contain whitespace' }

  // URL: http(s)://...
  if (URL_RE.test(input)) {
    let host = ''
    try {
      const u = new URL(input)
      host = u.hostname
      if (!host) return { ...base, error: 'url has no hostname' }
    } catch {
      return { ...base, error: 'malformed url' }
    }
    const external =
      !INTERNAL_HOSTS.has(host.toLowerCase()) &&
      !host.toLowerCase().endsWith('.local') &&
      !isPrivateIpv4(host)
    return {
      kind: 'url',
      valid: true,
      host,
      scanner: 'zap',
      external,
    }
  }

  // CIDR: a.b.c.d/len or v6/len
  const cidr = CIDR_RE.exec(input)
  if (cidr) {
    const addr = cidr[1]
    const bits = Number(cidr[2])
    const isV4 = IPV4_RE.test(addr)
    const maxBits = isV4 ? 32 : 128
    if (!isV4 && !IPV6_RE.test(addr)) {
      return { ...base, error: 'malformed cidr address' }
    }
    if (isV4) {
      const parts = addr.split('.')
      if (!parts.every(octetOk)) return { ...base, error: 'invalid ipv4 octets' }
    }
    if (bits < 0 || bits > maxBits) {
      return { ...base, error: `cidr prefix must be 0-${maxBits}` }
    }
    const external = !isPrivateIpv4(addr) && addr !== '127.0.0.1'
    return {
      kind: 'cidr',
      valid: true,
      host: addr,
      scanner: 'nmap',
      external,
    }
  }

  // IPv4
  const v4 = IPV4_RE.exec(input)
  if (v4) {
    if (!Array.from({ length: 4 }, (_, i) => v4[i + 1]).every(octetOk)) {
      return { ...base, error: 'invalid ipv4 octets' }
    }
    return {
      kind: 'ipv4',
      valid: true,
      host: input,
      scanner: 'nmap',
      external: !isPrivateIpv4(input) && input !== '127.0.0.1',
    }
  }

  // IPv6 (loose check: colons + hex; localhost special case)
  if (input.includes(':')) {
    if (!IPV6_RE.test(input)) return { ...base, error: 'malformed ipv6 address' }
    const lower = input.toLowerCase()
    return {
      kind: 'ipv6',
      valid: true,
      host: lower,
      scanner: 'nmap',
      external: !INTERNAL_HOSTS.has(lower) && !lower.startsWith('fe80'),
    }
  }

  // Domain
  if (DOMAIN_RE.test(input)) {
    const lower = input.toLowerCase().replace(/\.$/, '')
    const external =
      !INTERNAL_HOSTS.has(lower) && !lower.endsWith('.local')
    return {
      kind: 'domain',
      valid: true,
      host: lower,
      scanner: 'nmap',
      external,
    }
  }

  // nmap-ish single hostnames without dots (e.g. "scanme") — allow but flag
  if (/^[a-z0-9][a-z0-9-]{0,61}[a-z0-9]$/i.test(input)) {
    return {
      kind: 'domain',
      valid: true,
      host: input.toLowerCase(),
      scanner: 'nmap',
      external: true,
    }
  }

  return {
    ...base,
    error:
      'not a valid ip, cidr, domain or url — paste something like 10.0.0.5, 192.168.1.0/24, example.com or https://site.local',
  }
}

/** Human-readable label used by the inline `detected: <kind>` line. */
export function kindLabel(kind: TargetKind): string {
  return kind
}
