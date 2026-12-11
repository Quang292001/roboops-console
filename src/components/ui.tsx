import type { ReactNode } from 'react'
import type { RobotStatus } from '../core/types.ts'
import { useT } from '../i18n/useT.ts'

export function Panel({ title, actions, children, className = '' }: { title?: ReactNode; actions?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`panel ${className}`}>
      {(title || actions) && (
        <header className="panel-head">
          <h2>{title}</h2>
          {actions}
        </header>
      )}
      {children}
    </section>
  )
}

export function StatusPill({ status }: { status: RobotStatus }) {
  const t = useT()
  return (
    <span className={`pill pill-${status}`}>
      <i aria-hidden />
      {t(`status.${status}`)}
    </span>
  )
}

export function BatteryBar({ value }: { value: number }) {
  const level = value < 10 ? 'crit' : value < 20 ? 'warn' : 'ok'
  return (
    <span className="battery" role="meter" aria-valuenow={Math.round(value)} aria-valuemin={0} aria-valuemax={100} aria-label="battery">
      <span className={`battery-fill ${level}`} style={{ width: `${value}%` }} />
      <span className="battery-label">{Math.round(value)}%</span>
    </span>
  )
}

export function Kpi({ label, value, unit, tone }: { label: string; value: ReactNode; unit?: string; tone?: 'warn' | 'crit' }) {
  return (
    <div className={`kpi ${tone ?? ''}`}>
      <span className="kpi-label">{label}</span>
      <span className="kpi-value">
        {value}
        {unit && <small>{unit}</small>}
      </span>
    </div>
  )
}

export const fmtTime = (ts: number) => new Date(ts).toLocaleTimeString([], { hour12: false })
