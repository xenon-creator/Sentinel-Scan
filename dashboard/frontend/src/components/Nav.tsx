import { NavLink } from 'react-router-dom'
import { NAV_ENTRIES } from '../lib/nav'

/**
 * Plain text nav: `[1] scan  [2] scans ...`
 * Vertical list on desktop (left rail), horizontal row on mobile (top).
 */
export default function Nav() {
  return (
    <nav aria-label="primary">
      <ul className="flex lg:flex-col gap-0.5 lg:mt-2 overflow-x-auto lg:overflow-visible">
        {NAV_ENTRIES.map((e) => (
          <li key={e.key}>
            <NavLink
              to={e.path}
              end={e.path === '/'}
              className={({ isActive }) => `nav-item${isActive ? ' active' : ''}`}
            >
              [{e.key}] {e.label}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  )
}
