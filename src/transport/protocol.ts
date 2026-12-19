import type { Command, Telemetry } from '../core/types.ts'

/** MQTT topic layout (same as the Docker simulator). */
export const TOPICS = {
  telemetryWildcard: 'fleet/+/telemetry',
  telemetry: (robotId: string) => `fleet/${robotId}/telemetry`,
  command: (robotId: string) => `fleet/${robotId}/command`,
  commandWildcard: 'fleet/+/command',
}

const STATUSES = new Set(['active', 'idle', 'charging', 'paused', 'error', 'offline'])
const ACTIONS = new Set(['pause', 'resume', 'dock', 'estop', 'reset'])
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)

/** Validate untrusted JSON from the broker. Returns null for malformed messages. */
export function parseTelemetry(raw: string | Uint8Array): Telemetry | null {
  try {
    const text = typeof raw === 'string' ? raw : new TextDecoder().decode(raw)
    const d = JSON.parse(text)
    if (!d || typeof d.robotId !== 'string' || !STATUSES.has(d.status)) return null
    for (const k of ['ts', 'battery', 'voltage', 'motorTemp', 'cpu', 'speed', 'x', 'y', 'heading'] as const) {
      if (!isNum(d[k])) return null
    }
    if (!Array.isArray(d.joints) || !d.joints.every(isNum)) return null
    return {
      robotId: d.robotId,
      ts: d.ts,
      status: d.status,
      battery: d.battery,
      voltage: d.voltage,
      motorTemp: d.motorTemp,
      cpu: d.cpu,
      speed: d.speed,
      x: d.x,
      y: d.y,
      heading: d.heading,
      joints: d.joints,
      task: typeof d.task === 'string' ? d.task : null,
      errorCode: typeof d.errorCode === 'string' ? d.errorCode : null,
    }
  } catch {
    return null
  }
}

export function parseCommand(raw: string | Uint8Array): Command | null {
  try {
    const text = typeof raw === 'string' ? raw : new TextDecoder().decode(raw)
    const d = JSON.parse(text)
    if (!d || typeof d.robotId !== 'string' || !ACTIONS.has(d.action) || !isNum(d.ts)) return null
    return { robotId: d.robotId, action: d.action, ts: d.ts }
  } catch {
    return null
  }
}
