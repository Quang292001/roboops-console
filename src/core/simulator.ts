import { FLEET, STATIONS } from './fleet.ts'
import { clamp, createRng, round } from './random.ts'
import type { Command, RobotInfo, RobotStatus, Telemetry } from './types.ts'

interface RobotState {
  info: RobotInfo
  status: RobotStatus
  battery: number
  motorTemp: number
  cpu: number
  speed: number
  x: number
  y: number
  heading: number
  phase: number
  route: { x: number; y: number }[]
  routeIdx: number
  task: string | null
  errorCode: string | null
  errorFor: number
}

const AMR_MAX_SPEED = 1.4 // m/s

/** 13S Li-ion pack (48 V nominal): 39.0 V empty, 54.6 V full. */
export const PACK_V_EMPTY = 39
export const PACK_V_FULL = 54.6
/** Voltage sag per m/s of speed: the motors draw current and the pack voltage dips. */
const SAG_PER_MPS = 0.8

/** Pack voltage from state of charge (%) and current speed. */
export function packVoltage(battery: number, speed: number): number {
  const open = PACK_V_EMPTY + ((PACK_V_FULL - PACK_V_EMPTY) * clamp(battery, 0, 100)) / 100
  return open - SAG_PER_MPS * Math.max(0, speed)
}
const AISLES = [7.5, 12.5, 17.5]

function buildRoute(dockIdx: number, rng: () => number) {
  const dock = STATIONS.dock[dockIdx % STATIONS.dock.length]
  const aisle = AISLES[Math.floor(rng() * AISLES.length)]
  const arm = Object.values(STATIONS.arms)[Math.floor(rng() * 3)]
  return [
    { x: 7, y: dock.y },
    { x: 7, y: aisle },
    { x: 26, y: aisle },
    { x: 30, y: arm.y },
    { x: 26, y: aisle },
    { x: 7, y: aisle },
    { x: 7, y: dock.y },
    { x: dock.x, y: dock.y },
  ]
}

/**
 * Deterministic fleet simulator. The same class runs in the browser (demo mode)
 * and in Node (Docker simulator that publishes to MQTT).
 */
export class FleetSimulator {
  private rng: () => number
  private robots: RobotState[]
  private now: number
  /** chance per robot per second to raise a random fault */
  faultRate: number

  constructor(opts: { seed?: number; startTs?: number; faultRate?: number; fleet?: RobotInfo[] } = {}) {
    this.rng = createRng(opts.seed ?? 42)
    this.now = opts.startTs ?? Date.now()
    this.faultRate = opts.faultRate ?? 0.004
    const fleet = opts.fleet ?? FLEET
    let dockIdx = 0
    this.robots = fleet.map((info) => {
      const isArm = info.kind === 'arm'
      const pos = isArm ? STATIONS.arms[info.id] ?? { x: 34, y: 12 } : STATIONS.dock[dockIdx % STATIONS.dock.length]
      const route = isArm ? [] : buildRoute(dockIdx++, this.rng)
      return {
        info,
        status: 'active',
        battery: 55 + this.rng() * 45,
        motorTemp: 38 + this.rng() * 6,
        cpu: 20 + this.rng() * 20,
        speed: 0,
        x: pos.x,
        y: pos.y,
        heading: 0,
        phase: this.rng() * Math.PI * 2,
        route,
        routeIdx: Math.floor(this.rng() * route.length),
        task: isArm ? 'pick-place' : 'transport',
        errorCode: null,
        errorFor: 0,
      }
    })
  }

  applyCommand(cmd: Command): boolean {
    const r = this.robots.find((s) => s.info.id === cmd.robotId)
    if (!r) return false
    switch (cmd.action) {
      case 'pause':
        if (r.status === 'active') r.status = 'paused'
        break
      case 'resume':
        if (r.status === 'paused' || r.status === 'idle') r.status = 'active'
        break
      case 'dock':
        if (r.info.kind === 'amr' && r.status !== 'error') {
          r.status = 'active'
          r.task = 'return-to-dock'
          r.routeIdx = r.route.length - 2
        }
        break
      case 'estop':
        r.status = 'error'
        r.errorCode = 'E_STOP'
        r.speed = 0
        break
      case 'reset':
        if (r.status === 'error') {
          r.status = 'idle'
          r.errorCode = null
        }
        break
    }
    return true
  }

  /** Advance the world by dtMs and return one telemetry sample per robot. */
  step(dtMs: number): Telemetry[] {
    const dt = dtMs / 1000
    this.now += dtMs
    return this.robots.map((r) => {
      this.updateRobot(r, dt)
      return this.snapshot(r)
    })
  }

  private updateRobot(r: RobotState, dt: number) {
    const rng = this.rng
    r.phase += dt

    if (r.status === 'active' && rng() < this.faultRate * dt) {
      r.status = 'error'
      r.errorCode = rng() < 0.7 ? 'E_OBSTACLE' : 'E_MOTOR_STALL'
      r.errorFor = 0
    }
    if (r.status === 'error') {
      r.errorFor += dt
      // an obstacle clears by itself after a few seconds; other faults need an operator reset
      if (r.errorCode === 'E_OBSTACLE' && r.errorFor > 8) {
        r.status = 'active'
        r.errorCode = null
      }
    }

    const working = r.status === 'active'
    let targetSpeed = 0

    if (r.info.kind === 'amr') {
      if (working && r.task === 'charging') r.task = 'transport'
      if (working) {
        const target = r.route[r.routeIdx]
        const dx = target.x - r.x
        const dy = target.y - r.y
        const dist = Math.hypot(dx, dy)
        targetSpeed = AMR_MAX_SPEED * (0.8 + 0.2 * Math.sin(r.phase))
        const stepLen = targetSpeed * dt
        if (dist <= stepLen) {
          r.x = target.x
          r.y = target.y
          r.routeIdx = (r.routeIdx + 1) % r.route.length
          if (r.routeIdx === 0) {
            if (r.battery < 35 || r.task === 'return-to-dock') {
              r.status = 'charging'
              r.task = 'charging'
            } else {
              r.route = buildRoute(Math.floor(rng() * STATIONS.dock.length), rng)
              r.task = 'transport'
            }
          }
        } else {
          r.x += (dx / dist) * stepLen
          r.y += (dy / dist) * stepLen
          r.heading = Math.atan2(dy, dx)
        }
      }
      if (r.status === 'charging') {
        r.battery += 4 * dt
        if (r.battery >= 98) {
          r.status = 'active'
          r.task = 'transport'
        }
      }
    } else if (working) {
      targetSpeed = 0.4 + 0.3 * Math.abs(Math.sin(r.phase * 1.3))
    }

    r.speed += (targetSpeed - r.speed) * Math.min(1, dt * 3)
    if (working) r.battery -= (r.info.kind === 'amr' ? 0.14 : 0.08) * dt * (0.6 + r.speed)
    r.battery = clamp(r.battery, 0, 100)
    if (r.battery <= 0 && r.status !== 'charging') {
      r.status = 'error'
      r.errorCode = 'E_BATTERY_EMPTY'
    }

    const heatTarget = 38 + r.speed * 22 + (r.errorCode === 'E_MOTOR_STALL' ? 40 : 0)
    r.motorTemp += (heatTarget - r.motorTemp) * Math.min(1, dt * 0.15) + (rng() - 0.5) * 0.3
    r.cpu = clamp(25 + r.speed * 30 + (rng() - 0.5) * 12, 3, 100)
  }

  private snapshot(r: RobotState): Telemetry {
    const isArm = r.info.kind === 'arm'
    const moving = r.status === 'active'
    const p = r.phase
    const joints = isArm
      ? [
          Math.sin(p * 0.7) * 1.4,
          -0.4 + Math.sin(p * 0.9) * 0.5,
          0.9 + Math.sin(p * 1.1) * 0.5,
          Math.sin(p * 1.5) * 0.8,
          0.6 + Math.sin(p * 1.2) * 0.4,
          p % (Math.PI * 2),
        ].map((v) => round(moving ? v : 0, 3))
      : []
    return {
      robotId: r.info.id,
      ts: this.now,
      status: r.status,
      battery: round(r.battery, 1),
      voltage: round(packVoltage(r.battery, r.speed), 2),
      motorTemp: round(r.motorTemp, 1),
      cpu: round(r.cpu, 1),
      speed: round(r.speed, 2),
      x: round(r.x, 2),
      y: round(r.y, 2),
      heading: round(r.heading, 3),
      joints,
      task: r.task,
      errorCode: r.errorCode,
    }
  }
}
