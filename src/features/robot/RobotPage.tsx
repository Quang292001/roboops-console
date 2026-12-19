import { Suspense, lazy, useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { FLEET, robotInfo } from '../../core/fleet.ts'
import type { CommandAction, Telemetry } from '../../core/types.ts'
import { getHistory, useFleetStore } from '../../store/fleetStore.ts'
import { useT } from '../../i18n/useT.ts'
import { LiveChart } from '../../components/LiveChart.tsx'
import { BatteryBar, Panel, StatusPill, fmtTime } from '../../components/ui.tsx'

// three.js is ~600 kB: only load it when someone opens a robot.
const Robot3D = lazy(() => import('./Robot3D.tsx'))

const BATTERY_TH = [{ value: 20, color: '#f4b74088' }]
// below ~42 V (≈20% charge) the pack is close to its cut-off
const VOLTAGE_TH = [{ value: 42, color: '#f4b74088' }]
const TEMP_TH = [
  { value: 75, color: '#f4b74088' },
  { value: 85, color: '#ef5b6b88' },
]

function toPoints(hist: Telemetry[], key: 'battery' | 'voltage' | 'motorTemp' | 'speed' | 'cpu') {
  if (!hist.length) return []
  const last = hist[hist.length - 1].ts
  return hist.map((h) => ({ x: (h.ts - last) / 1000, y: h[key] }))
}

export function RobotPage() {
  const t = useT()
  const { id = FLEET[0].id } = useParams()
  const navigate = useNavigate()
  const info = robotInfo(id)
  const tel = useFleetStore((s) => s.latest[id])
  const version = useFleetStore((s) => s.version)
  const sendCommand = useFleetStore((s) => s.sendCommand)
  const log = useFleetStore((s) => s.commandLog)
  const [confirmEstop, setConfirmEstop] = useState(false)

  // re-read the ring buffer whenever a new batch was flushed
  const series = useMemo(() => {
    void version
    const hist = getHistory(id)
    return {
      battery: toPoints(hist, 'battery'),
      motorTemp: toPoints(hist, 'motorTemp'),
      speed: toPoints(hist, 'speed'),
      cpu: toPoints(hist, 'cpu'),
      voltage: toPoints(hist, 'voltage'),
    }
  }, [id, version])

  if (!info) return <p className="empty">Unknown robot {id}</p>

  const can = (a: CommandAction) => {
    if (!tel || tel.status === 'offline') return false
    switch (a) {
      case 'pause':
        return tel.status === 'active'
      case 'resume':
        return tel.status === 'paused' || tel.status === 'idle'
      case 'dock':
        return info.kind === 'amr' && tel.status !== 'error' && tel.status !== 'charging'
      case 'estop':
        return tel.status !== 'error'
      case 'reset':
        return tel.status === 'error'
    }
  }

  return (
    <div className="page robot">
      <div className="robot-head">
        <select aria-label={t('robot.select')} value={id} onChange={(e) => navigate(`/robots/${e.target.value}`)}>
          {FLEET.map((f) => (
            <option key={f.id} value={f.id}>
              {f.name} · {f.id}
            </option>
          ))}
        </select>
        <h1>
          {info.name} <span className="mono dim">{info.kind.toUpperCase()} · zone {info.zone}</span>
        </h1>
        {tel && <StatusPill status={tel.status} />}
        {tel && <BatteryBar value={tel.battery} />}
        {tel?.errorCode && <span className="pill pill-error mono">{tel.errorCode}</span>}
      </div>

      <Panel title={t('robot.telemetry')} className="charts-panel">
        <div className="charts">
          <LiveChart label={t('chart.battery')} color="#36c5a8" points={series.battery} min={0} max={100} thresholds={BATTERY_TH} />
          <LiveChart label={t('chart.temp')} color="#ef8f5b" points={series.motorTemp} min={30} max={100} thresholds={TEMP_TH} />
          <LiveChart label={t('chart.speed')} color="#7c8cff" points={series.speed} min={0} max={1.6} />
          <LiveChart label={t('chart.cpu')} color="#c58cf0" points={series.cpu} min={0} max={100} />
          <div className="chart-wide">
            <LiveChart label={t('chart.voltage')} color="#e8d35b" points={series.voltage} min={36} max={56} thresholds={VOLTAGE_TH} />
          </div>
        </div>
      </Panel>

      <Panel title={t('robot.view3d')} className="view3d-panel">
        <div className="view3d">
          {tel ? (
            <Suspense fallback={<p className="empty">Loading 3D…</p>}>
              <Robot3D kind={info.kind} joints={tel.joints} speed={tel.speed} status={tel.status} />
            </Suspense>
          ) : (
            <p className="empty">{t('robot.waiting')}</p>
          )}
        </div>
        {tel && info.kind === 'arm' && (
          <div className="joints mono">
            {tel.joints.map((j, i) => (
              <span key={i}>
                J{i + 1} <b>{((j * 180) / Math.PI).toFixed(0)}°</b>
              </span>
            ))}
          </div>
        )}
        {tel && info.kind === 'amr' && (
          <div className="joints mono">
            <span>
              x <b>{tel.x.toFixed(1)}</b>
            </span>
            <span>
              y <b>{tel.y.toFixed(1)}</b>
            </span>
            <span>
              θ <b>{((tel.heading * 180) / Math.PI).toFixed(0)}°</b>
            </span>
          </div>
        )}
      </Panel>

      <Panel title={t('robot.commands')} className="cmd-panel">
        <div className="cmds">
          {(['pause', 'resume', 'dock', 'reset'] as const).map((a) => (
            <button key={a} disabled={!can(a)} onClick={() => sendCommand(id, a)}>
              {t(`cmd.${a}`)}
            </button>
          ))}
          <button className="danger" disabled={!can('estop')} onClick={() => setConfirmEstop(true)}>
            {t('cmd.estop')}
          </button>
        </div>
        {confirmEstop && (
          <div className="confirm" role="alertdialog" aria-label={t('cmd.confirmEstop')}>
            <span>{t('cmd.confirmEstop')}</span>
            <button
              className="danger"
              autoFocus
              onClick={() => {
                sendCommand(id, 'estop')
                setConfirmEstop(false)
              }}
            >
              {t('cmd.confirm')}
            </button>
            <button className="ghost" onClick={() => setConfirmEstop(false)}>
              {t('cmd.cancel')}
            </button>
          </div>
        )}
        <h3>{t('robot.commandLog')}</h3>
        <ul className="cmd-log mono">
          {log
            .filter((l) => l.cmd.robotId === id)
            .slice(0, 6)
            .map((l) => (
              <li key={l.sentAt + l.cmd.action}>
                {fmtTime(l.sentAt)} → {l.cmd.action}
              </li>
            ))}
        </ul>
      </Panel>
    </div>
  )
}
