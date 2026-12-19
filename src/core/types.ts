export type RobotKind = 'amr' | 'arm'
export type RobotStatus = 'active' | 'idle' | 'charging' | 'paused' | 'error' | 'offline'
export type CommandAction = 'pause' | 'resume' | 'dock' | 'estop' | 'reset'

export interface RobotInfo {
  id: string
  name: string
  kind: RobotKind
  zone: string
}

/** One telemetry sample published by a robot (≈5 Hz). */
export interface Telemetry {
  robotId: string
  ts: number
  status: RobotStatus
  battery: number // %
  voltage: number // V, battery pack under load
  motorTemp: number // °C
  cpu: number // %
  speed: number // m/s
  x: number // m, warehouse frame
  y: number
  heading: number // rad
  joints: number[] // rad, 6-DOF for arms, [] for AMR
  task: string | null
  errorCode: string | null
}

export interface Command {
  robotId: string
  action: CommandAction
  ts: number
}

export type AlertLevel = 'warning' | 'critical'

export interface Alert {
  id: string
  robotId: string
  ts: number
  level: AlertLevel
  code: string
  value?: number
  acknowledged: boolean
}

export const WAREHOUSE = { width: 40, height: 24 } as const
