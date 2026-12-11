import { useEffect } from 'react'
import type { Telemetry } from '../core/types.ts'
import { MockTransport } from '../transport/mockTransport.ts'
import type { TelemetryTransport } from '../transport/types.ts'
import { setTransport, useFleetStore } from './fleetStore.ts'

/**
 * Opens the selected transport and batches incoming messages: 8 robots x 5 Hz
 * = 40 msg/s, but React only re-renders about 4 times per second.
 */
export function useFleetConnection(flushMs = 250) {
  const source = useFleetStore((s) => s.source)
  const mqttUrl = useFleetStore((s) => s.mqttUrl)

  useEffect(() => {
    const { ingestBatch, setConnection, markStale, setRate, reset } = useFleetStore.getState()
    reset()
    let transport: TelemetryTransport | null = null
    let cancelled = false
    let queue: Telemetry[] = []
    let count = 0
    let windowStart = performance.now()

    const start = (t: TelemetryTransport) => {
      if (cancelled) return
      transport = t
      setTransport(t)
      t.connect({
        onTelemetry: (msg) => {
          queue.push(msg)
          // replayed history should not inflate the live msg/s counter
          if (Date.now() - msg.ts < 5000) count++
        },
        onState: (s, detail) => setConnection(s, detail),
      })
    }

    if (source === 'mqtt') {
      // mqtt.js is ~350 kB, so it is only downloaded when the user picks MQTT
      setConnection('connecting', mqttUrl)
      import('../transport/mqttTransport.ts').then(({ MqttTransport }) => start(new MqttTransport(mqttUrl)))
    } else {
      start(new MockTransport())
    }

    const flush = setInterval(() => {
      if (queue.length) {
        const batch = queue
        queue = []
        ingestBatch(batch)
      }
      markStale(Date.now())
      const now = performance.now()
      if (now - windowStart >= 1000) {
        setRate(Math.round((count * 1000) / (now - windowStart)))
        count = 0
        windowStart = now
      }
    }, flushMs)

    return () => {
      cancelled = true
      clearInterval(flush)
      transport?.disconnect()
      setTransport(null)
    }
  }, [source, mqttUrl, flushMs])
}
