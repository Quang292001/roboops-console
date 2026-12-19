import type { RobotInfo } from './types.ts'

export const FLEET: RobotInfo[] = [
  { id: 'amr-01', name: 'Kestrel', kind: 'amr', zone: 'A' },
  { id: 'amr-02', name: 'Heron', kind: 'amr', zone: 'A' },
  { id: 'amr-03', name: 'Swift', kind: 'amr', zone: 'B' },
  { id: 'amr-04', name: 'Plover', kind: 'amr', zone: 'B' },
  { id: 'amr-05', name: 'Wren', kind: 'amr', zone: 'C' },
  { id: 'amr-06', name: 'Ibis', kind: 'amr', zone: 'C' },
  { id: 'arm-01', name: 'Atlas', kind: 'arm', zone: 'Pack' },
  { id: 'arm-02', name: 'Juno', kind: 'arm', zone: 'Pack' },
  { id: 'arm-03', name: 'Orion', kind: 'arm', zone: 'QC' },
]

export const robotInfo = (id: string) => FLEET.find((r) => r.id === id)

/** Fixed workstations in the warehouse frame (metres). */
export const STATIONS = {
  dock: [
    { x: 3, y: 3 },
    { x: 3, y: 6 },
    { x: 3, y: 9 },
    { x: 3, y: 12 },
    { x: 3, y: 15 },
    { x: 3, y: 18 },
  ],
  arms: { 'arm-01': { x: 34, y: 5 }, 'arm-02': { x: 34, y: 10 }, 'arm-03': { x: 34, y: 18 } } as Record<string, { x: number; y: number }>,
  shelves: [
    { x: 10, y: 4, w: 14, h: 2 },
    { x: 10, y: 9, w: 14, h: 2 },
    { x: 10, y: 14, w: 14, h: 2 },
    { x: 10, y: 19, w: 14, h: 2 },
  ],
}
