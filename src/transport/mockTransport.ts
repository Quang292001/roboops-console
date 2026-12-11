import { FleetSimulator } from '../core/simulator.ts'
import type { Command } from '../core/types.ts'
import type { TelemetryTransport, TransportHandlers } from './types.ts'

/** Runs the simulator in the browser so the demo works with no backend (Vercel). */
export class MockTransport implements TelemetryTransport {
  readonly kind = 'mock' as const
  private sim: FleetSimulator
  private timer: ReturnType<typeof setInterval> | null = null
  private handlers: TransportHandlers | null = null

  private hz: number

  private backfillMs: number

  constructor(hz = 5, seed = Date.now() % 100000, backfillMs = 60_000) {
    this.hz = hz
    this.backfillMs = backfillMs
    // start the world in the past so we can replay a minute of history
    this.sim = new FleetSimulator({ seed, faultRate: 0.003, startTs: Date.now() - backfillMs })
  }

  connect(handlers: TransportHandlers) {
    this.handlers = handlers
    handlers.onState('connecting')
    const dt = 1000 / this.hz
    // fake a short handshake so the UI shows the connecting state
    setTimeout(() => {
      if (!this.handlers) return
      handlers.onState('connected', 'in-browser simulator')
      // replay the last minute so charts are full on first load
      for (let t = 0; t < this.backfillMs; t += dt) for (const s of this.sim.step(dt)) handlers.onTelemetry(s)
      this.timer = setInterval(() => {
        for (const t of this.sim.step(dt)) this.handlers?.onTelemetry(t)
      }, dt)
    }, 300)
  }

  send(cmd: Command) {
    this.sim.applyCommand(cmd)
  }

  disconnect() {
    if (this.timer) clearInterval(this.timer)
    this.timer = null
    this.handlers?.onState('disconnected')
    this.handlers = null
  }
}
