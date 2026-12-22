import { useState } from 'react'
import { Routes, Route, useLocation, Navigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import './App.css'
import './styles/themes.css'
import './styles/fonts.css'
import { getSavedFont, applyFont } from './fonts'
import { getSavedTheme, applyTheme } from './theme'
import { AuthProvider, useAuth } from './api/auth'
import Sidebar from './pages/Sidebar'
import Navbar from './components/Navbar'
import Login from './pages/Login'
import Dashboard from './pages/Dashboard'
import MapPage from './pages/MapPage'
import Settings from './components/Settings'
import Drivers from './pages/DriversApi'
import Couriers from './pages/CouriersApi'
import Orders from './pages/OrdersApi'
import Support from './pages/Support'
import Tariffs from './pages/Tariffs'
import Staff from './pages/Staff'
import Partners from './pages/Partners'
import EmptyPage from './components/EmptyPage'

// Sahifa ochilishi bilan saqlangan mavzuni qo'llaymiz (komponentdan tashqarida)
applyTheme(getSavedTheme())
applyFont(getSavedFont())

function Panel() {
  const [collapsed, setCollapsed] = useState(false)
  const location = useLocation()
  const driversPage = location.pathname.startsWith('/drivers')

  return (
    <div className={driversPage ? 'app-layout drivers-shell' : 'app-layout'}>
      <Sidebar collapsed={collapsed} setCollapsed={setCollapsed} />
      <div className="app-main">
        <Navbar />
        <div className="app-content">
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/map" element={<MapPage />} />
            <Route path="/settings" element={<Settings />} />
            <Route path="/tariffs" element={<Tariffs />} />
            <Route path="/staff" element={<Staff />} />
            <Route path="/drivers" element={<Drivers />} />
            <Route path="/drivers/*" element={<EmptyPage titleKey="navbar.titles.drivers" />} />
            <Route path="/orders" element={<Orders />} />
            <Route path="/orders/:id" element={<EmptyPage titleKey="navbar.titles.orderDetails" />} />
            <Route path="/support" element={<Support />} />
            <Route path="/couriers" element={<Couriers />} />
            <Route path="/couriers/:id" element={<EmptyPage titleKey="navbar.titles.courierProfile" />} />
            <Route path="/clients" element={<EmptyPage titleKey="navbar.titles.clients" />} />
            <Route path="/reports" element={<EmptyPage titleKey="navbar.titles.reports" />} />
            <Route path="/store" element={<Partners />} />
            <Route path="/store/:id" element={<Partners />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </div>
      </div>
    </div>
  )
}

function Gate() {
  const { t } = useTranslation()
  const { authed, ready, me, meError, logout } = useAuth()
  if (authed && !ready) {
    return <div className="app-layout" style={{ padding: 24 }}>{t('tariffs.loading')}</div>
  }
  // Token bor, lekin /v1/ops/me ishlamadi — panelni bo‘sh me bilan ochmaymiz.
  if (authed && !me && meError) {
    return (
      <div className="app-layout" style={{ padding: 24, maxWidth: 480 }}>
        <h2>{t('tariffs.loadError')}</h2>
        <p style={{ color: '#b42318' }}>{meError.message || meError.code || `HTTP ${meError.status}`}</p>
        <p style={{ fontSize: 13, color: '#667085' }}>traceId: {meError.traceId || '—'}</p>
        <button type="button" onClick={logout} style={{ marginTop: 12, padding: '8px 14px' }}>
          {t('login.logout')}
        </button>
      </div>
    )
  }
  return authed ? <Panel /> : <Login />
}

function App() {
  return (
    <AuthProvider>
      <Gate />
    </AuthProvider>
  )
}

export default App
