import {
  Activity,
  FileText,
  FolderSearch,
  Globe,
  LayoutDashboard,
  PlayCircle,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'

export interface NavEntry {
  key: string
  label: string
  path: string
  icon: LucideIcon
}

/** `[1] overview … [6] reports` — order matches the keyboard shortcuts. */
export const NAV_ENTRIES: NavEntry[] = [
  { key: '1', label: 'overview', path: '/app', icon: LayoutDashboard },
  { key: '2', label: 'new scan', path: '/app/scan', icon: PlayCircle },
  { key: '3', label: 'scans', path: '/app/scans', icon: FolderSearch },
  { key: '4', label: 'findings', path: '/app/findings', icon: Activity },
  { key: '5', label: 'assets', path: '/app/assets', icon: Globe },
  { key: '6', label: 'reports', path: '/app/reports', icon: FileText },
]

export const SYSTEM_PATH = '/app/system'
