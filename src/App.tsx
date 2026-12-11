import { BrowserRouter, NavLink, Navigate, Route, Routes } from 'react-router-dom'
import { TopBar } from './components/TopBar.tsx'
import { FleetPage } from './features/fleet/FleetPage.tsx'
import { RobotPage } from './features/robot/RobotPage.tsx'
import { AlertsPage } from './features/alerts/AlertsPage.tsx'
import { AnnotationPage } from './features/annotation/AnnotationPage.tsx'
import { useFleetConnection } from './store/useFleetConnection.ts'
import { useFleetStore } from './store/fleetStore.ts'
import { useT } from './i18n/useT.ts'

function Nav() {
  const t = useT()
  const open = useFleetStore((s) => s.alerts.filter((a) => !a.acknowledged).length)
  return (
    <nav className="sidenav">
      <NavLink to="/" end>
        <span aria-hidden>▦</span> {t('nav.fleet')}
      </NavLink>
      <NavLink to="/robots/arm-01">
        <span aria-hidden>◎</span> {t('nav.robot')}
      </NavLink>
      <NavLink to="/annotate">
        <span aria-hidden>⬚</span> {t('nav.annotate')}
      </NavLink>
      <NavLink to="/alerts">
        <span aria-hidden>△</span> {t('nav.alerts')}
        {open > 0 && <em className="badge">{open > 99 ? '99+' : open}</em>}
      </NavLink>
    </nav>
  )
}

export default function App() {
  useFleetConnection()
  return (
    <BrowserRouter>
      <div className="shell">
        <TopBar />
        <Nav />
        <main>
          <Routes>
            <Route path="/" element={<FleetPage />} />
            <Route path="/robots/:id" element={<RobotPage />} />
            <Route path="/annotate" element={<AnnotationPage />} />
            <Route path="/alerts" element={<AlertsPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>
      </div>
    </BrowserRouter>
  )
}
