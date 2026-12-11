import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { Box, ClassName, Rect } from './annotationCore.ts'

interface AnnotationState {
  boxes: Box[]
  reviewed: Record<string, boolean>
  activeClass: ClassName
  selectedId: string | null
  addBox: (frameId: string, rect: Rect) => void
  updateClass: (id: string, cls: ClassName) => void
  removeBox: (id: string) => void
  clearFrame: (frameId: string) => void
  toggleReviewed: (frameId: string) => void
  setActiveClass: (cls: ClassName) => void
  select: (id: string | null) => void
}

let seq = 0
export const useAnnotationStore = create<AnnotationState>()(
  persist(
    (set, get) => ({
      boxes: [],
      reviewed: {},
      activeClass: 'box',
      selectedId: null,
      addBox: (frameId, rect) => {
        const box: Box = { id: `b${Date.now().toString(36)}${seq++}`, frameId, cls: get().activeClass, ...rect }
        set({ boxes: [...get().boxes, box], selectedId: box.id })
      },
      updateClass: (id, cls) => set({ boxes: get().boxes.map((b) => (b.id === id ? { ...b, cls } : b)) }),
      removeBox: (id) => set({ boxes: get().boxes.filter((b) => b.id !== id), selectedId: null }),
      clearFrame: (frameId) => set({ boxes: get().boxes.filter((b) => b.frameId !== frameId), selectedId: null }),
      toggleReviewed: (frameId) => set({ reviewed: { ...get().reviewed, [frameId]: !get().reviewed[frameId] } }),
      setActiveClass: (activeClass) => {
        const { selectedId } = get()
        set({ activeClass })
        if (selectedId) get().updateClass(selectedId, activeClass)
      },
      select: (selectedId) => set({ selectedId }),
    }),
    { name: 'roboops-annotations', partialize: (s) => ({ boxes: s.boxes, reviewed: s.reviewed, activeClass: s.activeClass }) },
  ),
)
