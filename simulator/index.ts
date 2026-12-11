/**
 * Robot fleet simulator that publishes telemetry to an MQTT broker and
 * listens for commands. Reuses the exact simulator the browser demo uses.
 *
 *   MQTT_URL=mqtt://localhost:1883 node simulator/index.ts
 */
import mqtt from 'mqtt'
import { FleetSimulator } from '../src/core/simulator.ts'
import { TOPICS, parseCommand } from '../src/transport/protocol.ts'

const url = process.env.MQTT_URL ?? 'mqtt://localhost:1883'
const hz = Number(process.env.HZ ?? 5)
const sim = new FleetSimulator({ seed: Number(process.env.SEED ?? Date.now() % 100000), faultRate: 0.003 })
const client = mqtt.connect(url, { clientId: `fleet-sim-${process.pid}`, reconnectPeriod: 2000 })

let timer: NodeJS.Timeout | undefined
client.on('connect', () => {
  console.log(`[sim] connected to ${url}, publishing at ${hz} Hz`)
  client.subscribe(TOPICS.commandWildcard, { qos: 1 })
  clearInterval(timer)
  const dt = 1000 / hz
  timer = setInterval(() => {
    for (const t of sim.step(dt)) client.publish(TOPICS.telemetry(t.robotId), JSON.stringify(t), { qos: 0 })
  }, dt)
})

client.on('message', (topic, payload) => {
  const cmd = parseCommand(payload)
  if (!cmd || topic !== TOPICS.command(cmd.robotId)) return console.warn('[sim] ignored invalid command on', topic)
  console.log(`[sim] ${cmd.robotId} <- ${cmd.action}`)
  sim.applyCommand(cmd)
})

client.on('error', (e) => console.error('[sim] mqtt error:', e.message))

const stop = () => {
  clearInterval(timer)
  client.end(false, () => process.exit(0))
}
process.on('SIGINT', stop)
process.on('SIGTERM', stop)
