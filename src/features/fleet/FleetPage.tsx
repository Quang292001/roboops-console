import { useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { FLEET } from '../../core/fleet.ts'
import { useFleetStore } from '../../store/fleetStore.ts'
import { useT } from '../../i18n/useT.ts'
import { BatteryBar, Kpi, Panel, StatusPill, fmtTime } from '../../components/ui.tsx'
import { FloorMap } from './FloorMap.tsx'

export function FleetPage() {
  const t = useT()
  const navigate = useNavigate()
  const latest = useFleetStore((s) => s.latest)
  const alerts = useFleetStore((s) => s.alerts)
  const rate = useFleetStore((s) => s.messagesPerSec)

  const robots = useMemo(() => FLEET.map((f) => latest[f.id]).filter(Boolean), [latest])
  const online = robots.filter((r) => r.status !== 'offline').length
  const working = robots.filter((r) => r.status === 'active').length
  const avgBattery = robots.length ? robots.reduce((a, r) => a + r.battery, 0) / robots.length : 0
  const open = alerts.filter((a) => !a.acknowledged)
  const openCritical = open.some((a) => a.level === 'critical')

  const goRobot = (id: string) => navigate(`/robots/${id}`)

  return (
    <div className="page fleet">
      <div className="kpis">
        <Kpi label={t('kpi.online')} value={`${online}/${FLEET.length}`} tone={online < FLEET.length ? 'warn' : undefined} />
        <Kpi label={t('kpi.active')} value={working} />
        <Kpi label={t('kpi.battery')} value={avgBattery.toFixed(0)} unit="%" tone={avgBattery < 30 ? 'warn' : undefined} />
        <Kpi label={t('kpi.alerts')} value={open.length} tone={openCritical ? 'crit' : open.length ? 'warn' : undefined} />
        <Kpi label={t('kpi.throughput')} value={rate} unit={t('kpi.rate')} />
      </div>

      <Panel title={t('fleet.map')} className="map-panel">
        <FloorMap robots={robots} onSelect={goRobot} />
      </Panel>

      <Panel title={t('fleet.robots')} className="table-panel">
        <table className="robots">
          <thead>
            <tr>
              <th>{t('col.robot')}</th>
              <th>{t('col.status')}</th>
              <th>{t('col.battery')}</th>
              <th>{t('col.temp')}</th>
              <th>{t('col.task')}</th>
            </tr>
          </thead>
          <tbody>
            {FLEET.map((f) => {
              const r = latest[f.id]
              return (
                <tr key={f.id} onClick={() => goRobot(f.id)} tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && goRobot(f.id)}>
                  <td>
                    <b>{f.name}</b> <span className="mono dim">{f.id}</span>
                  </td>
                  <td>{r ? <StatusPill status={r.status} /> : '…'}</td>
                  <td>{r && <BatteryBar value={r.battery} />}</td>
                  <td className={`mono ${r && r.motorTemp > 75 ? 'hot' : ''}`}>{r ? `${r.motorTemp.toFixed(0)}°C` : ''}</td>
                  <td className="mono dim">{r?.errorCode ?? r?.task ?? ''}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </Panel>

      <Panel title={t('fleet.recentAlerts')} className="alerts-panel">
        {open.length === 0 ? (
          <p className="empty">{t('fleet.noAlerts')}</p>
        ) : (
          <ul className="alert-list">
            {open.slice(0, 8).map((a) => (
              <li key={a.id} className={`alert ${a.level}`} onClick={() => goRobot(a.robotId)}>
                <span className="mono">{fmtTime(a.ts)}</span>
                <b>{a.robotId}</b>
                <span>{a.code}</span>
                {a.value !== undefined && <span className="mono">{a.value.toFixed(1)}</span>}
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  )
}
