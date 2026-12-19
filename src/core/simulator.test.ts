import { describe, expect, it } from 'vitest'
import { FLEET, STATIONS } from './fleet.ts'
import { FleetSimulator, PACK_V_EMPTY, PACK_V_FULL, packVoltage } from './simulator.ts'

describe('FleetSimulator', () => {
  it('is deterministic for the same seed', () => {
    const a = new FleetSimulator({ seed: 1, startTs: 0 })
    const b = new FleetSimulator({ seed: 1, startTs: 0 })
    for (let i = 0; i < 50; i++) expect(a.step(200)).toEqual(b.step(200))
  })

  it('returns one sample per robot with values in range', () => {
    const sim = new FleetSimulator({ seed: 3, startTs: 0, faultRate: 0 })
    for (let i = 0; i < 500; i++) {
      for (const t of sim.step(200)) {
        expect(t.battery).toBeGreaterThanOrEqual(0)
        expect(t.battery).toBeLessThanOrEqual(100)
        expect(t.x).toBeGreaterThanOrEqual(0)
        expect(t.x).toBeLessThanOrEqual(40)
      }
    }
    expect(sim.step(200)).toHaveLength(FLEET.length)
  })

  it('applies pause, e-stop and reset commands', () => {
    const sim = new FleetSimulator({ seed: 5, startTs: 0, faultRate: 0 })
    sim.applyCommand({ robotId: 'amr-01', action: 'pause', ts: 0 })
    let t = sim.step(200).find((s) => s.robotId === 'amr-01')!
    expect(t.status).toBe('paused')

    sim.applyCommand({ robotId: 'amr-01', action: 'estop', ts: 0 })
    t = sim.step(200).find((s) => s.robotId === 'amr-01')!
    expect(t.status).toBe('error')
    expect(t.errorCode).toBe('E_STOP')

    sim.applyCommand({ robotId: 'amr-01', action: 'reset', ts: 0 })
    t = sim.step(200).find((s) => s.robotId === 'amr-01')!
    expect(t.status).toBe('idle')
    expect(t.errorCode).toBeNull()
  })

  it('gives every AMR its own dock', () => {
    const amrs = FLEET.filter((r) => r.kind === 'amr')
    expect(STATIONS.dock.length).toBeGreaterThanOrEqual(amrs.length)
    const sim = new FleetSimulator({ seed: 2, startTs: 0, faultRate: 0 })
    const ids = sim.step(0).map((t) => t.robotId)
    expect(ids).toContain('amr-06')
  })

  it('ignores commands for unknown robots', () => {
    const sim = new FleetSimulator({ seed: 5 })
    expect(sim.applyCommand({ robotId: 'nope', action: 'pause', ts: 0 })).toBe(false)
  })

  it('paused robots do not move', () => {
    const sim = new FleetSimulator({ seed: 9, startTs: 0, faultRate: 0 })
    sim.applyCommand({ robotId: 'amr-02', action: 'pause', ts: 0 })
    const a = sim.step(200).find((s) => s.robotId === 'amr-02')!
    const b = sim.step(1000).find((s) => s.robotId === 'amr-02')!
    expect([b.x, b.y]).toEqual([a.x, a.y])
  })
})

describe('packVoltage', () => {
  it('maps state of charge to the pack voltage range', () => {
    expect(packVoltage(0, 0)).toBe(PACK_V_EMPTY)
    expect(packVoltage(100, 0)).toBeCloseTo(PACK_V_FULL)
    expect(packVoltage(50, 0)).toBeCloseTo((PACK_V_EMPTY + PACK_V_FULL) / 2)
  })

  it('sags under load', () => {
    expect(packVoltage(80, 1.2)).toBeLessThan(packVoltage(80, 0))
  })

  it('stays in a realistic range in the simulator', () => {
    const sim = new FleetSimulator({ seed: 4, startTs: 0, faultRate: 0 })
    for (let i = 0; i < 300; i++) {
      for (const t of sim.step(200)) {
        expect(t.voltage).toBeGreaterThan(PACK_V_EMPTY - 2)
        expect(t.voltage).toBeLessThanOrEqual(PACK_V_FULL)
      }
    }
  })
})

describe('FleetSimulator faults', () => {
  it('keeps an e-stop fault until an operator resets it', () => {
    const sim = new FleetSimulator({ seed: 11, startTs: 0, faultRate: 0 })
    sim.applyCommand({ robotId: 'amr-03', action: 'estop', ts: 0 })
    for (let i = 0; i < 100; i++) sim.step(200)
    expect(sim.step(200).find((s) => s.robotId === 'amr-03')!.status).toBe('error')
  })
})
