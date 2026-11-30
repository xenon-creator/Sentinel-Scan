import { useEffect, useState } from 'react'
import {
  Navigate,
  Route,
  Routes,
} from 'react-router-dom'
import { AUTH_CHANGE_EVENT, getToken } from './api/client'
import AppShell from './components/layout/AppShell'
import Landing from './pages/Landing'
import LoginPage from './pages/LoginPage'
import Overview from './pages/Overview'
import ScanPage from './pages/ScanPage'
import ScanDetailPage from './pages/ScanDetailPage'
import ScansPage from './pages/ScansPage'
import FindingsPage from './pages/FindingsPage'
import AssetsPage from './pages/AssetsPage'
import AssetDetailPage from './pages/AssetDetailPage'
import ReportsPage from './pages/ReportsPage'
import SystemPage from './pages/SystemPage'

export default function App() {
  const [token, setToken] = useState<string | null>(getToken())

  useEffect(() => {
    const onExpired = () => setToken(null)
    window.addEventListener(AUTH_CHANGE_EVENT, onExpired)
    return () => window.removeEventListener(AUTH_CHANGE_EVENT, onExpired)
  }, [])

  return (
    <Routes>
      {/* public landing page */}
      <Route path="/" element={<Landing />} />
      {/* dashboard (auth-gated) */}
      <Route
        path="/app/*"
        element={
          token ? (
            <AppShell />
          ) : (
            <LoginPage onAuthenticated={(t) => setToken(t)} />
          )
        }
      >
        <Route index element={<Overview />} />
        <Route path="scan" element={<ScanPage />} />
        <Route path="scans" element={<ScansPage />} />
        <Route path="scans/:scanId" element={<ScanDetailPage />} />
        <Route path="findings" element={<FindingsPage />} />
        <Route path="assets" element={<AssetsPage />} />
        <Route path="assets/:assetId" element={<AssetDetailPage />} />
        <Route path="reports" element={<ReportsPage />} />
        <Route path="system" element={<SystemPage />} />
        <Route path="*" element={<Navigate to="/app" replace />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
