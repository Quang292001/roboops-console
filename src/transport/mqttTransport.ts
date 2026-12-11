import mqtt, { type MqttClient } from 'mqtt'
import type { Command } from '../core/types.ts'
import { TOPICS, parseTelemetry } from './protocol.ts'
import type { TelemetryTransport, TransportHandlers } from './types.ts'

/**
 * MQTT over WebSocket (browsers cannot open raw TCP). Works with the
 * Mosquitto broker from docker-compose: ws://localhost:9001
 */
export class MqttTransport implements TelemetryTransport {
  readonly kind = 'mqtt' as const
  private client: MqttClient | null = null
  dropped = 0

  private url: string

  constructor(url: string) {
    this.url = url
  }

  connect({ onTelemetry, onState }: TransportHandlers) {
    onState('connecting', this.url)
    const client = mqtt.connect(this.url, {
      clientId: `roboops-ui-${Math.random().toString(16).slice(2, 8)}`,
      reconnectPeriod: 2000,
      connectTimeout: 5000,
      clean: true,
    })
    this.client = client
    client.on('connect', () => {
      onState('connected', this.url)
      client.subscribe(TOPICS.telemetryWildcard, { qos: 0 })
    })
    client.on('reconnect', () => onState('reconnecting', this.url))
    client.on('offline', () => onState('reconnecting', this.url))
    client.on('error', (err) => onState('reconnecting', err.message))
    client.on('message', (_topic, payload) => {
      const t = parseTelemetry(payload)
      if (t) onTelemetry(t)
      else this.dropped++
    })
  }

  send(cmd: Command) {
    // commands use QoS 1 so the robot receives them at least once
    this.client?.publish(TOPICS.command(cmd.robotId), JSON.stringify(cmd), { qos: 1 })
  }

  disconnect() {
    this.client?.end(true)
    this.client = null
  }
}
