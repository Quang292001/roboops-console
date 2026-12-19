import { describe, expect, it } from 'vitest'
import { evaluateAlerts } from './alerts.ts'
import type { Telemetry } from './types.ts'

const base: Telemetry = {
  robotId: 'amr-01', ts: 0, status: 'active', battery: 80, voltage: 50, motorTemp: 40, cpu: 30, speed: 1, x: 0, y: 0, heading: 0, joints: [], task: null, errorCode: null,
}
let n = 0
const id = () => `a${n++}`

describe('evaluateAlerts', () => {
  it('fires once when battery crosses below 20%', () => {
    const first = evaluateAlerts(base, { ...base, battery: 19 }, id)
    expect(first.map((a) => a.code)).toEqual(['BATTERY_LOW'])
    // still low on the next sample: no duplicate alert
    expect(evaluateAlerts({ ...base, battery: 19 }, { ...base, battery: 18 }, id)).toEqual([])
  })

  it('escalates to critical below 10%', () => {
    const out = evaluateAlerts({ ...base, battery: 12 }, { ...base, battery: 9 }, id)
    expect(out).toHaveLength(1)
    expect(out[0]).toMatchObject({ code: 'BATTERY_CRITICAL', level: 'critical' })
  })

  it('does not warn about battery while charging', () => {
    expect(evaluateAlerts(base, { ...base, battery: 5, status: 'charging' }, id)).toEqual([])
  })

  it('uses the robot error code for faults', () => {
    const out = evaluateAlerts(base, { ...base, status: 'error', errorCode: 'E_OBSTACLE' }, id)
    expect(out[0]).toMatchObject({ code: 'E_OBSTACLE', level: 'critical' })
  })

  it('alerts on the first sample if it is already bad', () => {
    expect(evaluateAlerts(undefined, { ...base, motorTemp: 90 }, id)[0].code).toBe('MOTOR_OVERHEAT')
  })
})
