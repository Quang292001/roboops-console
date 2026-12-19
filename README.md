# RoboOps Console

Realtime web console for a warehouse robot fleet: live telemetry dashboard, 3D robot view, remote commands, alerting and a training-data labeling tool.

**Live demo:** https://roboops-console-five.vercel.app · runs on an in-browser simulator, no backend needed.
**Full stack locally:** `docker compose up` → MQTT broker + robot simulator + web app.

![Fleet overview](docs/fleet.png)

## Why I built it

I built this to practise the work of a frontend engineer on a robotics platform: interfaces for monitoring robots, controlling them, and preparing the data used to train them. Each feature maps to a real need:

| Need on a robotics platform | What the console does |
|---|---|
| Real-time monitoring dashboard | 9 robots stream telemetry at 5 Hz (45 msg/s) over **MQTT/WebSocket**; KPIs, warehouse map, robot table |
| Sensor / metrics visualization | 5 live **Chart.js** charts per robot (battery, motor temp, speed, CPU, pack voltage) with a 60 s window and threshold lines |
| Robot visualization and control | **Three.js** (react-three-fiber) model of a 6-axis arm driven by joint telemetry, or an AMR with spinning lidar; pause / resume / dock / e-stop / reset commands |
| Deployment monitoring | Edge-triggered alerts (low battery, overheating, faults), offline detection, acknowledge workflow |
| Training data management | Bounding-box labeling tool with keyboard shortcuts, review status, duplicate-box warning (IoU) and **COCO JSON** export |

## Screens

| Robot detail (live charts + 3D) | Data labeling |
|---|---|
| ![Robot](docs/robot.png) | ![Labeling](docs/annotation.png) |

## Tech stack

React 19 · TypeScript · Vite · Zustand · Chart.js · Three.js / @react-three/fiber · MQTT.js · React Router · Vitest + Testing Library · Docker (Mosquitto, Nginx) · GitHub Actions

## Architecture

```
            ┌──────────── browser ─────────────────────────────────────┐
 Robots /   │  Transport (interface)        Store (Zustand)      UI     │
 simulator  │  ├─ MockTransport  ──┐                                   │
   │  MQTT  │  └─ MqttTransport  ──┼─► queue ─► flush every 250 ms ─►  │
   ▼        │      (WebSocket)     │   (batch)   ingestBatch()   React  │
 Mosquitto ◄┼── commands (QoS 1) ◄─┘             ├─ latest per robot  │
            │                                    ├─ alerts (edge)     │
            │                                    └─ ring buffer ──► Chart.js
            └──────────────────────────────────────────────────────────┘
```

Key decisions:

- **One transport interface, two implementations.** The UI does not know whether data comes from the in-browser simulator (demo on Vercel) or a real MQTT broker. Swapping is a dropdown in the top bar.
- **Batching.** 40 messages per second would mean 40 React renders per second. Messages are queued and flushed into the store every 250 ms, so the UI renders about 4 times a second regardless of message rate.
- **History outside React state.** Each robot keeps 300 samples (60 s at 5 Hz) in a fixed-size ring buffer. Charts read it when a `version` counter changes, instead of copying arrays through the store.
- **Chart.js created once.** The chart instance is created on mount and updated in place with `update('none')` (no animation), which keeps four live charts smooth.
- **Validate everything from the broker.** `parseTelemetry` rejects malformed payloads instead of crashing the UI.
- **Edge-triggered alerts.** An alert fires when a rule goes from OK to violated, so a robot at 9% battery does not raise 5 alerts per second.
- **Offline detection.** A robot that sends nothing for 3 s is shown as offline.
- **Code splitting.** Three.js (~940 kB) and mqtt.js (~340 kB) are loaded only when needed (`React.lazy`, dynamic `import()`).
- **Same simulator everywhere.** `src/core/simulator.ts` is plain TypeScript with a seeded PRNG: it runs in the browser, in Node inside Docker, and deterministically in tests.

## Run it

```bash
npm install
npm run dev          # http://localhost:5173, simulator mode
npm test             # 31 unit + component tests
npm run build
```

### With a real MQTT broker (Docker)

```bash
docker compose up --build
# web:        http://localhost:8080   (defaults to MQTT mode)
# broker:     mqtt://localhost:1883, ws://localhost:9001
```

Or run only the broker in Docker and the simulator with Node 22+:

```bash
docker compose up broker
MQTT_URL=mqtt://localhost:1883 npm run simulator
npm run dev          # then choose "MQTT broker" in the top bar
```

### MQTT topics

| Topic | Direction | Payload |
|---|---|---|
| `fleet/{robotId}/telemetry` | robot → UI, QoS 0 | `{ robotId, ts, status, battery, voltage, motorTemp, cpu, speed, x, y, heading, joints[], task, errorCode }` |
| `fleet/{robotId}/command` | UI → robot, QoS 1 | `{ robotId, action: pause\|resume\|dock\|estop\|reset, ts }` |

## Project structure

```
src/
  core/          simulator, alert rules, ring buffer, fleet layout (no React)
  transport/     TelemetryTransport interface, mock + MQTT, message validation
  store/         Zustand fleet store, connection hook with batching
  features/
    fleet/       KPIs, SVG warehouse map, robot table
    robot/       live charts, 3D view, command panel
    annotation/  labeling tool, COCO export
    alerts/      alert list + acknowledge
  i18n/          Vietnamese / English
simulator/       Node MQTT publisher (reuses src/core)
docker/          Mosquitto + Nginx config
```

## What I would do next

- Replace synthetic camera frames with real images from object storage, and load labels from an API
- Point-cloud (lidar) view with Three.js `Points`
- Authentication and per-role permissions for commands (operators vs viewers)
- End-to-end tests with Playwright against the Docker stack

---

Built by Huỳnh Nhật Quang. I used AI assistants (Claude Code) while building it and reviewed, ran and tested the code myself.
