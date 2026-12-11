import type { Alert, AlertLevel, Telemetry } from './types.ts'

interface Rule {
  code: string
  level: AlertLevel
  /** returns the measured value when the rule is violated, otherwise null */
  check: (t: Telemetry) => number | null
}

export const RULES: Rule[] = [
  { code: 'BATTERY_CRITICAL', level: 'critical', check: (t) => (t.battery < 10 && t.status !== 'charging' ? t.battery : null) },
  { code: 'BATTERY_LOW', level: 'warning', check: (t) => (t.battery < 20 && t.battery >= 10 && t.status !== 'charging' ? t.battery : null) },
  { code: 'MOTOR_OVERHEAT', level: 'critical', check: (t) => (t.motorTemp > 85 ? t.motorTemp : null) },
  { code: 'MOTOR_HOT', level: 'warning', check: (t) => (t.motorTemp > 75 && t.motorTemp <= 85 ? t.motorTemp : null) },
  { code: 'ROBOT_FAULT', level: 'critical', check: (t) => (t.status === 'error' ? 0 : null) },
]

/**
 * Edge-triggered alert evaluation: an alert fires only when a rule goes from
 * OK -> violated, so a robot sitting at 9% battery does not spam 5 alerts/s.
 */
export function evaluateAlerts(prev: Telemetry | undefined, next: Telemetry, makeId: () => string): Alert[] {
  const out: Alert[] = []
  for (const rule of RULES) {
    const now = rule.check(next)
    if (now === null) continue
    if (prev && rule.check(prev) !== null) continue
    out.push({
      id: makeId(),
      robotId: next.robotId,
      ts: next.ts,
      level: rule.level,
      code: rule.code === 'ROBOT_FAULT' && next.errorCode ? next.errorCode : rule.code,
      value: rule.code === 'ROBOT_FAULT' ? undefined : now,
      acknowledged: false,
    })
  }
  return out
}
