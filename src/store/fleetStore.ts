import { create } from 'zustand'
import { evaluateAlerts } from '../core/alerts.ts'
import { RingBuffer } from '../core/ringBuffer.ts'
import type { Alert, Command, CommandAction, Telemetry } from '../core/types.ts'
import type { ConnectionState, TelemetryTransport } from '../transport/types.ts'

/** 60 s of history at 5 Hz per robot */
export const HISTORY_SIZE = 300
export const STALE_AFTER_MS = 3000
const MAX_ALERTS = 200

// High-frequency history lives outside React state: charts read it on each
// flush instead of copying arrays into the store 40 times per second.
const history = new Map<string, RingBuffer<Telemetry>>()
export const getHistory = (robotId: string) => history.get(robotId)?.toArray() ?? []

let transport: TelemetryTransport | null = null
export const setTransport = (t: TelemetryTransport | null) => {
  transport = t
}

let alertSeq = 0
const nextAlertId = () => `al-${Date.now().toString(36)}-${alertSeq++}`

export type Source = 'mock' | 'mqtt'

interface FleetState {
  latest: Record<string, Telemetry>
  lastSeen: Record<string, number>
  alerts: Alert[]
  commandLog: { cmd: Command; sentAt: number }[]
  connection: ConnectionState
  connectionDetail?: string
  source: Source
  mqttUrl: string
  /** bumped on every flush so charts know new data arrived */
  version: number
  messagesPerSec: number

  ingestBatch: (batch: Telemetry[], receivedAt?: number) => void
  markStale: (now: number) => void
  setConnection: (s: ConnectionState, detail?: string) => void
  setSource: (s: Source) => void
  setMqttUrl: (url: string) => void
  setRate: (r: number) => void
  sendCommand: (robotId: string, action: CommandAction) => void
  ackAlert: (id: string) => void
  ackAll: () => void
  reset: () => void
}

const initial = {
  latest: {},
  lastSeen: {},
  alerts: [],
  commandLog: [],
  connection: 'disconnected' as ConnectionState,
  version: 0,
  messagesPerSec: 0,
}

export const useFleetStore = create<FleetState>()((set, get) => ({
  ...initial,
  source: (import.meta.env?.VITE_DEFAULT_SOURCE as Source) || 'mock',
  mqttUrl: (import.meta.env?.VITE_MQTT_URL as string) || 'ws://localhost:9001',

  ingestBatch: (batch, receivedAt = Date.now()) => {
    if (batch.length === 0) return
    const { latest, lastSeen, alerts } = get()
    const nextLatest = { ...latest }
    const nextSeen = { ...lastSeen }
    const newAlerts: Alert[] = []
    for (const t of batch) {
      const prev = nextLatest[t.robotId]
      if (prev && t.ts < prev.ts) continue // out-of-order message, ignore
      newAlerts.push(...evaluateAlerts(prev, t, nextAlertId))
      let buf = history.get(t.robotId)
      if (!buf) history.set(t.robotId, (buf = new RingBuffer(HISTORY_SIZE)))
      buf.push(t)
      nextLatest[t.robotId] = t
      nextSeen[t.robotId] = receivedAt
    }
    set({
      latest: nextLatest,
      lastSeen: nextSeen,
      alerts: newAlerts.length ? [...newAlerts.reverse(), ...alerts].slice(0, MAX_ALERTS) : alerts,
      version: get().version + 1,
    })
  },

  markStale: (now) => {
    const { latest, lastSeen } = get()
    let changed = false
    const next = { ...latest }
    for (const id of Object.keys(latest)) {
      if (latest[id].status !== 'offline' && now - (lastSeen[id] ?? 0) > STALE_AFTER_MS) {
        next[id] = { ...latest[id], status: 'offline', speed: 0 }
        changed = true
      }
    }
    if (changed) set({ latest: next })
  },

  setConnection: (connection, connectionDetail) => set({ connection, connectionDetail }),
  setSource: (source) => set({ source }),
  setMqttUrl: (mqttUrl) => set({ mqttUrl }),
  setRate: (messagesPerSec) => set({ messagesPerSec }),

  sendCommand: (robotId, action) => {
    const cmd: Command = { robotId, action, ts: Date.now() }
    transport?.send(cmd)
    set({ commandLog: [{ cmd, sentAt: cmd.ts }, ...get().commandLog].slice(0, 50) })
  },

  ackAlert: (id) => set({ alerts: get().alerts.map((a) => (a.id === id ? { ...a, acknowledged: true } : a)) }),
  ackAll: () => set({ alerts: get().alerts.map((a) => ({ ...a, acknowledged: true })) }),
  reset: () => {
    history.clear()
    set({ ...initial })
  },
}))
