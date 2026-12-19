import { beforeEach, describe, expect, it } from 'vitest'
import { FLEET } from '../core/fleet.ts'
import { FleetSimulator } from '../core/simulator.ts'
import { HISTORY_SIZE, getHistory, useFleetStore } from './fleetStore.ts'

describe('fleetStore', () => {
  beforeEach(() => useFleetStore.getState().reset())

  it('stores latest sample and history per robot', () => {
    const sim = new FleetSimulator({ seed: 2, startTs: 1000 })
    const { ingestBatch } = useFleetStore.getState()
    ingestBatch(sim.step(200))
    ingestBatch(sim.step(200))
    const s = useFleetStore.getState()
    expect(Object.keys(s.latest)).toHaveLength(FLEET.length)
    expect(getHistory('amr-01')).toHaveLength(2)
    expect(s.version).toBe(2)
  })

  it('caps history at HISTORY_SIZE', () => {
    const sim = new FleetSimulator({ seed: 2, startTs: 0 })
    for (let i = 0; i < HISTORY_SIZE + 20; i++) useFleetStore.getState().ingestBatch(sim.step(200))
    expect(getHistory('arm-01')).toHaveLength(HISTORY_SIZE)
  })

  it('ignores out-of-order samples', () => {
    const sim = new FleetSimulator({ seed: 2, startTs: 0 })
    const a = sim.step(200)
    const b = sim.step(200)
    const { ingestBatch } = useFleetStore.getState()
    ingestBatch(b)
    ingestBatch(a)
    expect(useFleetStore.getState().latest['amr-01'].ts).toBe(b[0].ts)
  })

  it('marks silent robots offline', () => {
    const sim = new FleetSimulator({ seed: 2, startTs: 0 })
    useFleetStore.getState().ingestBatch(sim.step(200), 1000)
    useFleetStore.getState().markStale(1000 + 5000)
    expect(useFleetStore.getState().latest['amr-01'].status).toBe('offline')
  })

  it('acknowledges alerts', () => {
    const sim = new FleetSimulator({ seed: 2, startTs: 0 })
    const [t] = sim.step(200)
    useFleetStore.getState().ingestBatch([{ ...t, status: 'error', errorCode: 'E_STOP' }])
    const alert = useFleetStore.getState().alerts[0]
    expect(alert.acknowledged).toBe(false)
    useFleetStore.getState().ackAlert(alert.id)
    expect(useFleetStore.getState().alerts[0].acknowledged).toBe(true)
  })
})
