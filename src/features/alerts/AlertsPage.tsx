import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useFleetStore } from '../../store/fleetStore.ts'
import { useT } from '../../i18n/useT.ts'
import { Panel, fmtTime } from '../../components/ui.tsx'

export function AlertsPage() {
  const t = useT()
  const alerts = useFleetStore((s) => s.alerts)
  const ackAlert = useFleetStore((s) => s.ackAlert)
  const ackAll = useFleetStore((s) => s.ackAll)
  const [onlyOpen, setOnlyOpen] = useState(true)
  const list = onlyOpen ? alerts.filter((a) => !a.acknowledged) : alerts

  return (
    <div className="page">
      <Panel
        title={`${t('alerts.title')} (${list.length})`}
        actions={
          <div className="row">
            <div className="seg" role="group">
              <button className={onlyOpen ? 'on' : ''} onClick={() => setOnlyOpen(true)}>
                {t('alerts.filterOpen')}
              </button>
              <button className={!onlyOpen ? 'on' : ''} onClick={() => setOnlyOpen(false)}>
                {t('alerts.filterAll')}
              </button>
            </div>
            <button onClick={ackAll}>{t('alerts.ackAll')}</button>
          </div>
        }
      >
        {list.length === 0 ? (
          <p className="empty">{t('alerts.empty')}</p>
        ) : (
          <table className="robots">
            <tbody>
              {list.map((a) => (
                <tr key={a.id} className={a.acknowledged ? 'acked' : ''}>
                  <td className="mono">{fmtTime(a.ts)}</td>
                  <td>
                    <span className={`pill ${a.level === 'critical' ? 'pill-error' : 'pill-paused'}`}>{a.level}</span>
                  </td>
                  <td>
                    <Link to={`/robots/${a.robotId}`}>{a.robotId}</Link>
                  </td>
                  <td className="mono">{a.code}</td>
                  <td className="mono">{a.value?.toFixed(1)}</td>
                  <td>{!a.acknowledged && <button onClick={() => ackAlert(a.id)}>{t('alerts.ack')}</button>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Panel>
    </div>
  )
}
