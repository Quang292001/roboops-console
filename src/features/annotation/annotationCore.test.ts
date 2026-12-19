import { describe, expect, it } from 'vitest'
import { IMG_H, IMG_W, generateFrames, iou, isValidRect, rectFromPoints, toCoco, type Box } from './annotationCore.ts'

describe('annotation geometry', () => {
  it('normalises drag direction', () => {
    expect(rectFromPoints(100, 80, 20, 10)).toEqual({ x: 20, y: 10, w: 80, h: 70 })
  })

  it('clamps boxes to the image', () => {
    expect(rectFromPoints(-50, -50, 30, 30)).toEqual({ x: 0, y: 0, w: 30, h: 30 })
    const r = rectFromPoints(IMG_W - 10, IMG_H - 10, IMG_W + 100, IMG_H + 100)
    expect(r.x + r.w).toBe(IMG_W)
    expect(r.y + r.h).toBe(IMG_H)
  })

  it('treats tiny boxes as clicks', () => {
    expect(isValidRect({ x: 0, y: 0, w: 3, h: 40 })).toBe(false)
    expect(isValidRect({ x: 0, y: 0, w: 10, h: 10 })).toBe(true)
  })

  it('computes IoU', () => {
    const a = { x: 0, y: 0, w: 10, h: 10 }
    expect(iou(a, a)).toBe(1)
    expect(iou(a, { x: 20, y: 20, w: 5, h: 5 })).toBe(0)
    expect(iou(a, { x: 5, y: 0, w: 10, h: 10 })).toBeCloseTo(50 / 150)
  })
})

describe('COCO export', () => {
  it('maps frames and boxes to COCO ids', () => {
    const frames = generateFrames(3)
    const boxes: Box[] = [
      { id: 'b1', frameId: frames[1].id, cls: 'person', x: 10, y: 20, w: 30, h: 40 },
      { id: 'b2', frameId: 'deleted-frame', cls: 'box', x: 0, y: 0, w: 10, h: 10 },
    ]
    const coco = toCoco(frames, boxes)
    expect(coco.images).toHaveLength(3)
    expect(coco.annotations).toEqual([{ id: 1, image_id: 2, category_id: 3, bbox: [10, 20, 30, 40], area: 1200, iscrowd: 0 }])
    expect(coco.categories.map((c) => c.name)).toEqual(['box', 'pallet', 'person', 'robot', 'forklift'])
  })

  it('exports forklift boxes as category 5', () => {
    const frames = generateFrames(1)
    const boxes: Box[] = [{ id: 'f1', frameId: frames[0].id, cls: 'forklift', x: 100, y: 180, w: 140, h: 100 }]
    const coco = toCoco(frames, boxes)
    expect(coco.annotations[0].category_id).toBe(5)
    expect(coco.categories.find((c) => c.id === 5)?.name).toBe('forklift')
  })

  it('includes forklifts in the synthetic scenes', () => {
    const objects = generateFrames(40).flatMap((f) => f.objects)
    const forklifts = objects.filter((o) => o.cls === 'forklift')
    expect(forklifts.length).toBeGreaterThan(0)
    for (const o of forklifts) {
      expect(o.x + o.w).toBeLessThanOrEqual(IMG_W)
      expect(o.y + o.h).toBeLessThanOrEqual(IMG_H)
    }
  })

  it('generates deterministic frames', () => {
    expect(generateFrames(4, 1)).toEqual(generateFrames(4, 1))
  })
})
