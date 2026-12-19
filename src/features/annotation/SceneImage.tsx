import { memo } from 'react'
import { IMG_H, IMG_W, type Frame } from './annotationCore.ts'

/** Draws a fake warehouse camera image from scene data (stand-in for real frames). */
export const SceneImage = memo(function SceneImage({ frame }: { frame: Frame }) {
  return (
    <g>
      <rect width={IMG_W} height={IMG_H} fill="#20262f" />
      <rect y={150} width={IMG_W} height={IMG_H - 150} fill="#2c333d" />
      {Array.from({ length: 9 }, (_, i) => (
        <line key={i} x1={i * 80} y1={150} x2={i * 80 - 120 + i * 15} y2={IMG_H} stroke="#ffffff10" />
      ))}
      {Array.from({ length: 6 }, (_, i) => (
        <rect key={i} x={i * 110 + 10} y={40} width={90} height={100} fill="#262d37" stroke="#38414e" />
      ))}
      {frame.objects.map((o, i) => {
        switch (o.cls) {
          case 'box':
            return (
              <g key={i}>
                <rect x={o.x} y={o.y} width={o.w} height={o.h} fill="#a57a45" />
                <rect x={o.x + o.w * 0.42} y={o.y} width={o.w * 0.16} height={o.h} fill="#c9a26b" />
              </g>
            )
          case 'pallet':
            return (
              <g key={i}>
                <rect x={o.x} y={o.y} width={o.w} height={o.h * 0.35} fill="#8b7355" />
                {[0, 0.45, 0.9].map((f) => (
                  <rect key={f} x={o.x + f * (o.w - 14)} y={o.y + o.h * 0.35} width={14} height={o.h * 0.65} fill="#6b5840" />
                ))}
              </g>
            )
          case 'person':
            return (
              <g key={i}>
                <circle cx={o.x + o.w / 2} cy={o.y + o.w * 0.3} r={o.w * 0.28} fill="#d8b08c" />
                <rect x={o.x + o.w * 0.1} y={o.y + o.w * 0.6} width={o.w * 0.8} height={o.h * 0.45} rx={6} fill="#e2a03a" />
                <rect x={o.x + o.w * 0.18} y={o.y + o.w * 0.6 + o.h * 0.45} width={o.w * 0.64} height={o.h - o.w * 0.6 - o.h * 0.45} fill="#33415a" />
              </g>
            )
          case 'forklift':
            return (
              <g key={i}>
                {/* mast and forks on the left, cab and body on the right */}
                <rect x={o.x} y={o.y} width={o.w * 0.08} height={o.h * 0.9} fill="#4a4f57" />
                <rect x={o.x - o.w * 0.04} y={o.y + o.h * 0.78} width={o.w * 0.3} height={o.h * 0.06} fill="#6b7079" />
                <rect x={o.x + o.w * 0.3} y={o.y + o.h * 0.1} width={o.w * 0.4} height={o.h * 0.45} fill="none" stroke="#3b3f45" strokeWidth={4} />
                <rect x={o.x + o.w * 0.2} y={o.y + o.h * 0.5} width={o.w * 0.8} height={o.h * 0.32} rx={4} fill="#e6b422" />
                <circle cx={o.x + o.w * 0.35} cy={o.y + o.h * 0.86} r={o.h * 0.13} fill="#111" />
                <circle cx={o.x + o.w * 0.85} cy={o.y + o.h * 0.86} r={o.h * 0.13} fill="#111" />
              </g>
            )
          case 'robot':
            return (
              <g key={i}>
                <rect x={o.x} y={o.y} width={o.w} height={o.h * 0.75} rx={6} fill="#b8c0cc" />
                <rect x={o.x + o.w * 0.1} y={o.y + o.h * 0.2} width={o.w * 0.8} height={5} fill="#36c5a8" />
                <circle cx={o.x + o.w * 0.2} cy={o.y + o.h * 0.85} r={o.h * 0.15} fill="#111" />
                <circle cx={o.x + o.w * 0.8} cy={o.y + o.h * 0.85} r={o.h * 0.15} fill="#111" />
              </g>
            )
        }
      })}
      <text x={10} y={IMG_H - 10} fill="#ffffff66" fontSize={11} fontFamily="monospace">
        CAM {frame.robotId} · {new Date(frame.ts).toISOString().slice(11, 19)}
      </text>
    </g>
  )
})
