import { createRng } from '../../core/random.ts'

export const IMG_W = 640
export const IMG_H = 400

export const CLASSES = [
  { id: 1, name: 'box', color: '#f4b740' },
  { id: 2, name: 'pallet', color: '#36c5a8' },
  { id: 3, name: 'person', color: '#ef5b6b' },
  { id: 4, name: 'robot', color: '#7c8cff' },
  { id: 5, name: 'forklift', color: '#e07bd8' },
] as const
export type ClassName = (typeof CLASSES)[number]['name']

export interface Box {
  id: string
  frameId: string
  cls: ClassName
  x: number
  y: number
  w: number
  h: number
}

export interface Rect {
  x: number
  y: number
  w: number
  h: number
}

/** Turn two drag points into a positive-size rect clamped to the image. */
export function rectFromPoints(ax: number, ay: number, bx: number, by: number, maxW = IMG_W, maxH = IMG_H): Rect {
  const x1 = Math.max(0, Math.min(ax, bx))
  const y1 = Math.max(0, Math.min(ay, by))
  const x2 = Math.min(maxW, Math.max(ax, bx))
  const y2 = Math.min(maxH, Math.max(ay, by))
  return { x: Math.round(x1), y: Math.round(y1), w: Math.round(x2 - x1), h: Math.round(y2 - y1) }
}

/** Boxes smaller than this are treated as accidental clicks. */
export const MIN_BOX = 6
export const isValidRect = (r: Rect) => r.w >= MIN_BOX && r.h >= MIN_BOX

/** Intersection-over-union, used to warn about duplicate boxes. */
export function iou(a: Rect, b: Rect): number {
  const ix = Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x))
  const iy = Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y))
  const inter = ix * iy
  const union = a.w * a.h + b.w * b.h - inter
  return union === 0 ? 0 : inter / union
}

export interface Frame {
  id: string
  robotId: string
  ts: number
  /** synthetic scene objects used to draw the "camera" image */
  objects: { cls: ClassName; x: number; y: number; w: number; h: number }[]
}

/** Deterministic synthetic camera frames (no image assets needed). */
export function generateFrames(count = 12, seed = 7): Frame[] {
  const rng = createRng(seed)
  const cams = ['amr-01', 'amr-02', 'amr-03', 'amr-04', 'amr-05']
  const base = Date.UTC(2026, 11, 10, 8, 0, 0)
  return Array.from({ length: count }, (_, i) => {
    const objects: Frame['objects'] = []
    const n = 3 + Math.floor(rng() * 4)
    for (let k = 0; k < n; k++) {
      const r = rng()
      const cls: ClassName = r < 0.4 ? 'box' : r < 0.62 ? 'pallet' : r < 0.78 ? 'person' : r < 0.9 ? 'robot' : 'forklift'
      const size = cls === 'person' ? { w: 40 + rng() * 20, h: 110 + rng() * 40 } : cls === 'pallet' ? { w: 110 + rng() * 40, h: 30 + rng() * 10 } : cls === 'robot' ? { w: 80 + rng() * 30, h: 50 + rng() * 15 } : cls === 'forklift' ? { w: 120 + rng() * 30, h: 90 + rng() * 20 } : { w: 50 + rng() * 40, h: 40 + rng() * 40 }
      objects.push({ cls, x: 20 + rng() * (IMG_W - 40 - size.w), y: 170 + rng() * (IMG_H - 180 - size.h), ...size })
    }
    return { id: `frame-${String(i + 1).padStart(3, '0')}`, robotId: cams[i % cams.length], ts: base + i * 37_000, objects }
  })
}

/** Export boxes in COCO detection format, ready for a training pipeline. */
export function toCoco(frames: Frame[], boxes: Box[]) {
  const imageIds = new Map(frames.map((f, i) => [f.id, i + 1]))
  return {
    info: { description: 'RoboOps labeled frames', version: '1.0', date_created: new Date().toISOString() },
    images: frames.map((f, i) => ({ id: i + 1, file_name: `${f.id}.jpg`, width: IMG_W, height: IMG_H, robot_id: f.robotId, captured_at: new Date(f.ts).toISOString() })),
    annotations: boxes
      .filter((b) => imageIds.has(b.frameId))
      .map((b, i) => ({
        id: i + 1,
        image_id: imageIds.get(b.frameId)!,
        category_id: CLASSES.find((c) => c.name === b.cls)!.id,
        bbox: [b.x, b.y, b.w, b.h],
        area: b.w * b.h,
        iscrowd: 0,
      })),
    categories: CLASSES.map((c) => ({ id: c.id, name: c.name, supercategory: 'warehouse' })),
  }
}
