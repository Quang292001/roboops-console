import type { Command, Telemetry } from '../core/types.ts'

export type ConnectionState = 'connecting' | 'connected' | 'reconnecting' | 'disconnected'

export interface TransportHandlers {
  onTelemetry: (t: Telemetry) => void
  onState: (s: ConnectionState, detail?: string) => void
}

/** Anything that can stream telemetry and accept commands: in-browser mock or MQTT. */
export interface TelemetryTransport {
  readonly kind: 'mock' | 'mqtt'
  connect(handlers: TransportHandlers): void
  send(cmd: Command): void
  disconnect(): void
}
