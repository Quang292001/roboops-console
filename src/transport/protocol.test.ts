import { describe, expect, it } from 'vitest'
import { parseCommand, parseTelemetry, TOPICS } from './protocol.ts'
import { FleetSimulator } from '../core/simulator.ts'

describe('protocol', () => {
  it('round-trips simulator telemetry through JSON', () => {
    const [t] = new FleetSimulator({ seed: 1 }).step(200)
    expect(parseTelemetry(JSON.stringify(t))).toEqual(t)
    expect(parseTelemetry(new TextEncoder().encode(JSON.stringify(t)))).toEqual(t)
  })

  it('rejects malformed or unsafe payloads', () => {
    expect(parseTelemetry('not json')).toBeNull()
    expect(parseTelemetry('{"robotId":"x","status":"flying"}')).toBeNull()
    const [t] = new FleetSimulator({ seed: 1 }).step(200)
    expect(parseTelemetry(JSON.stringify({ ...t, battery: 'full' }))).toBeNull()
    const { voltage: _omit, ...noVoltage } = t
    expect(parseTelemetry(JSON.stringify(noVoltage))).toBeNull()
    expect(parseTelemetry(JSON.stringify({ ...t, joints: [1, 'a'] }))).toBeNull()
  })

  it('validates commands', () => {
    expect(parseCommand('{"robotId":"amr-01","action":"pause","ts":1}')).toEqual({ robotId: 'amr-01', action: 'pause', ts: 1 })
    expect(parseCommand('{"robotId":"amr-01","action":"selfdestruct","ts":1}')).toBeNull()
  })

  it('builds topic names', () => {
    expect(TOPICS.telemetry('arm-01')).toBe('fleet/arm-01/telemetry')
    expect(TOPICS.command('arm-01')).toBe('fleet/arm-01/command')
  })
})
