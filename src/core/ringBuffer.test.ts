import { describe, expect, it } from 'vitest'
import { RingBuffer } from './ringBuffer.ts'

describe('RingBuffer', () => {
  it('keeps insertion order until full', () => {
    const b = new RingBuffer<number>(3)
    b.push(1)
    b.push(2)
    expect(b.toArray()).toEqual([1, 2])
    expect(b.last()).toBe(2)
  })

  it('drops the oldest item when full', () => {
    const b = new RingBuffer<number>(3)
    ;[1, 2, 3, 4, 5].forEach((n) => b.push(n))
    expect(b.toArray()).toEqual([3, 4, 5])
    expect(b.size).toBe(3)
  })

  it('rejects zero capacity', () => {
    expect(() => new RingBuffer(0)).toThrow()
  })
})
