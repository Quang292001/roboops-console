import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useT } from '../../i18n/useT.ts'
import { Panel } from '../../components/ui.tsx'
import { CLASSES, IMG_H, IMG_W, generateFrames, iou, isValidRect, rectFromPoints, toCoco, type Rect } from './annotationCore.ts'
import { useAnnotationStore } from './annotationStore.ts'
import { SceneImage } from './SceneImage.tsx'

const FRAMES = generateFrames()
const colorOf = (cls: string) => CLASSES.find((c) => c.name === cls)?.color ?? '#fff'

export function AnnotationPage() {
  const t = useT()
  const [idx, setIdx] = useState(0)
  const frame = FRAMES[idx]
  const svgRef = useRef<SVGSVGElement>(null)
  const [drag, setDrag] = useState<{ ax: number; ay: number; bx: number; by: number } | null>(null)

  const { boxes, reviewed, activeClass, selectedId, addBox, removeBox, clearFrame, toggleReviewed, setActiveClass, select } = useAnnotationStore()
  const frameBoxes = useMemo(() => boxes.filter((b) => b.frameId === frame.id), [boxes, frame.id])
  const labeledFrames = new Set(boxes.map((b) => b.frameId)).size

  // Convert a mouse event to image pixel coordinates (the SVG is scaled responsively).
  const toImage = useCallback((e: React.PointerEvent) => {
    const rect = svgRef.current!.getBoundingClientRect()
    return { x: ((e.clientX - rect.left) / rect.width) * IMG_W, y: ((e.clientY - rect.top) / rect.height) * IMG_H }
  }, [])

  const draft: Rect | null = drag ? rectFromPoints(drag.ax, drag.ay, drag.bx, drag.by) : null
  const duplicate = draft && isValidRect(draft) && frameBoxes.some((b) => iou(b, draft) > 0.7)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).tagName === 'INPUT') return
      if (e.key === 'ArrowRight') setIdx((i) => Math.min(FRAMES.length - 1, i + 1))
      else if (e.key === 'ArrowLeft') setIdx((i) => Math.max(0, i - 1))
      else if ((e.key === 'Delete' || e.key === 'Backspace') && selectedId) removeBox(selectedId)
      else if (e.key === 'Escape') select(null)
      else {
        const n = Number(e.key)
        if (n >= 1 && n <= CLASSES.length) setActiveClass(CLASSES[n - 1].name)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [selectedId, removeBox, select, setActiveClass])

  const exportCoco = () => {
    const blob = new Blob([JSON.stringify(toCoco(FRAMES, boxes), null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'roboops-annotations.coco.json'
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="page annotate">
      <Panel
        title={t('ann.title')}
        actions={
          <div className="row">
            <span className="dim">
              {t('ann.progress')}: <b className="mono">{labeledFrames}/{FRAMES.length}</b>
            </span>
            <button onClick={exportCoco} disabled={boxes.length === 0}>
              {t('ann.export')}
            </button>
          </div>
        }
      >
        <p className="hint">{t('ann.hint')}</p>
        <div className="ann-layout">
          <div className="ann-canvas">
            <svg
              ref={svgRef}
              viewBox={`0 0 ${IMG_W} ${IMG_H}`}
              className={`ann-svg ${duplicate ? 'dup' : ''}`}
              onPointerDown={(e) => {
                if ((e.target as Element).closest('[data-box]')) return
                ;(e.target as Element).setPointerCapture?.(e.pointerId)
                const p = toImage(e)
                select(null)
                setDrag({ ax: p.x, ay: p.y, bx: p.x, by: p.y })
              }}
              onPointerMove={(e) => {
                if (!drag) return
                const p = toImage(e)
                setDrag({ ...drag, bx: p.x, by: p.y })
              }}
              onPointerUp={() => {
                if (draft && isValidRect(draft)) addBox(frame.id, draft)
                setDrag(null)
              }}
            >
              <SceneImage frame={frame} />
              {frameBoxes.map((b) => (
                <g key={b.id} data-box onPointerDown={() => select(b.id)} className={`ann-box ${b.id === selectedId ? 'sel' : ''}`}>
                  <rect x={b.x} y={b.y} width={b.w} height={b.h} stroke={colorOf(b.cls)} fill={colorOf(b.cls) + '22'} />
                  <rect x={b.x} y={b.y - 16} width={b.cls.length * 7 + 10} height={16} fill={colorOf(b.cls)} />
                  <text x={b.x + 5} y={b.y - 4}>
                    {b.cls}
                  </text>
                </g>
              ))}
              {draft && <rect x={draft.x} y={draft.y} width={draft.w} height={draft.h} className="ann-draft" stroke={colorOf(activeClass)} />}
            </svg>
            <div className="frame-nav">
              <button onClick={() => setIdx((i) => Math.max(0, i - 1))} disabled={idx === 0} aria-label="previous frame">
                ←
              </button>
              <span className="mono">
                {t('ann.frame')} {idx + 1}/{FRAMES.length} · {frame.id}
              </span>
              <button onClick={() => setIdx((i) => Math.min(FRAMES.length - 1, i + 1))} disabled={idx === FRAMES.length - 1} aria-label="next frame">
                →
              </button>
            </div>
            <div className="thumbs">
              {FRAMES.map((f, i) => {
                const n = boxes.filter((b) => b.frameId === f.id).length
                return (
                  <button key={f.id} className={`thumb ${i === idx ? 'on' : ''} ${reviewed[f.id] ? 'ok' : n ? 'some' : ''}`} onClick={() => setIdx(i)} title={f.id}>
                    {i + 1}
                  </button>
                )
              })}
            </div>
          </div>

          <aside className="ann-side">
            <div className="classes">
              {CLASSES.map((c, i) => (
                <button key={c.name} className={`cls ${activeClass === c.name ? 'on' : ''}`} onClick={() => setActiveClass(c.name)} style={{ ['--c' as string]: c.color }}>
                  <kbd>{i + 1}</kbd> {c.name}
                </button>
              ))}
            </div>
            <h3>
              {t('ann.labels')} ({frameBoxes.length})
            </h3>
            <ul className="box-list mono">
              {frameBoxes.map((b) => (
                <li key={b.id} className={b.id === selectedId ? 'sel' : ''} onClick={() => select(b.id)}>
                  <i style={{ background: colorOf(b.cls) }} />
                  {b.cls}
                  <span className="dim">
                    {b.x},{b.y} {b.w}×{b.h}
                  </span>
                  <button className="ghost" onClick={() => removeBox(b.id)} aria-label="delete box">
                    ✕
                  </button>
                </li>
              ))}
            </ul>
            <div className="row">
              <button className={reviewed[frame.id] ? 'on' : ''} onClick={() => toggleReviewed(frame.id)} disabled={frameBoxes.length === 0}>
                {reviewed[frame.id] ? t('ann.unreviewed') : t('ann.reviewed')}
              </button>
              <button className="ghost" onClick={() => clearFrame(frame.id)} disabled={frameBoxes.length === 0}>
                {t('ann.clear')}
              </button>
            </div>
          </aside>
        </div>
      </Panel>
    </div>
  )
}
