import { memo } from 'react'
import { STATIONS, robotInfo } from '../../core/fleet.ts'
import { WAREHOUSE, type Telemetry } from '../../core/types.ts'

const S = 20 // px per metre

interface Props {
  robots: Telemetry[]
  selectedId?: string
  onSelect: (id: string) => void
}

/** 2D top-down warehouse map in SVG, coordinates in metres scaled by S. */
export const FloorMap = memo(function FloorMap({ robots, selectedId, onSelect }: Props) {
  return (
    <svg className="floormap" viewBox={`0 0 ${WAREHOUSE.width * S} ${WAREHOUSE.height * S}`} role="img" aria-label="warehouse map">
      <defs>
        <pattern id="grid" width={S} height={S} patternUnits="userSpaceOnUse">
          <path d={`M ${S} 0 L 0 0 0 ${S}`} fill="none" stroke="#ffffff08" />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill="url(#grid)" />
      <rect x={1} y={1} width={WAREHOUSE.width * S - 2} height={WAREHOUSE.height * S - 2} fill="none" stroke="#ffffff22" rx={6} />

      {STATIONS.shelves.map((s, i) => (
        <g key={i}>
          <rect x={s.x * S} y={s.y * S} width={s.w * S} height={s.h * S} className="shelf" rx={2} />
          <text x={(s.x + 0.3) * S} y={(s.y + 1.35) * S} className="map-label">
            RACK {String.fromCharCode(65 + i)}
          </text>
        </g>
      ))}
      {STATIONS.dock.map((d, i) => (
        <g key={i}>
          <rect x={(d.x - 1) * S} y={(d.y - 1) * S} width={2 * S} height={2 * S} className="dock" rx={4} />
          <text x={(d.x - 0.7) * S} y={(d.y + 0.35) * S} className="map-label">
            D{i + 1}
          </text>
        </g>
      ))}
      {Object.entries(STATIONS.arms).map(([id, p]) => (
        <circle key={id} cx={p.x * S} cy={p.y * S} r={2.2 * S} className="arm-cell" />
      ))}
      <text x={31.5 * S} y={1.6 * S} className="map-label">
        PACKING / QC
      </text>

      {robots.map((r) => {
        const info = robotInfo(r.robotId)
        const sel = r.robotId === selectedId
        return (
          <g
            key={r.robotId}
            transform={`translate(${r.x * S} ${r.y * S})`}
            className={`bot bot-${r.status} ${sel ? 'sel' : ''}`}
            onClick={() => onSelect(r.robotId)}
            role="button"
            tabIndex={0}
            aria-label={info?.name ?? r.robotId}
            onKeyDown={(e) => e.key === 'Enter' && onSelect(r.robotId)}
          >
            {sel && <circle r={22} className="bot-halo" />}
            {info?.kind === 'arm' ? (
              <rect x={-9} y={-9} width={18} height={18} rx={4} />
            ) : (
              <g transform={`rotate(${(r.heading * 180) / Math.PI})`}>
                <rect x={-10} y={-7} width={20} height={14} rx={4} />
                <path d="M10 -4 L16 0 L10 4 Z" />
              </g>
            )}
            <text y={-16} textAnchor="middle" className="bot-label">
              {info?.name}
            </text>
          </g>
        )
      })}
    </svg>
  )
})
