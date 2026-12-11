/** Fixed-size FIFO used for telemetry history: O(1) push, no array growth. */
export class RingBuffer<T> {
  private items: (T | undefined)[] = []
  private start = 0
  private count = 0

  readonly capacity: number

  constructor(capacity: number) {
    this.capacity = capacity
    if (capacity <= 0) throw new Error('capacity must be > 0')
    this.items = new Array(capacity)
  }

  push(item: T): void {
    const end = (this.start + this.count) % this.capacity
    this.items[end] = item
    if (this.count < this.capacity) this.count++
    else this.start = (this.start + 1) % this.capacity
  }

  get size(): number {
    return this.count
  }

  last(): T | undefined {
    return this.count === 0 ? undefined : this.items[(this.start + this.count - 1) % this.capacity]
  }

  toArray(): T[] {
    const out: T[] = []
    for (let i = 0; i < this.count; i++) out.push(this.items[(this.start + i) % this.capacity] as T)
    return out
  }

  clear(): void {
    this.items = new Array(this.capacity)
    this.start = 0
    this.count = 0
  }
}
