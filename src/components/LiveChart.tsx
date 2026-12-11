import { useEffect, useRef } from 'react'
import { Chart, LineController, LineElement, PointElement, LinearScale, Filler, Tooltip, type ChartConfiguration } from 'chart.js'

Chart.register(LineController, LineElement, PointElement, LinearScale, Filler, Tooltip)

export interface Series {
  points: { x: number; y: number }[]
}

interface Props {
  label: string
  color: string
  points: { x: number; y: number }[]
  min?: number
  max?: number
  /** horizontal threshold lines, e.g. battery 20% */
  thresholds?: { value: number; color: string }[]
}

/**
 * Thin wrapper around Chart.js. The chart instance is created once; new data
 * is pushed in place and redrawn with update('none') (no animation), which
 * keeps 4 live charts smooth at several updates per second.
 */
export function LiveChart({ label, color, points, min, max, thresholds = [] }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const chartRef = useRef<Chart<'line', { x: number; y: number }[]> | null>(null)

  useEffect(() => {
    if (!canvasRef.current) return
    const config: ChartConfiguration<'line', { x: number; y: number }[]> = {
      type: 'line',
      data: {
        datasets: [
          { label, data: [], borderColor: color, backgroundColor: color + '22', fill: true, borderWidth: 2, pointRadius: 0, tension: 0.25 },
          ...thresholds.map((th) => ({ label: `limit ${th.value}`, data: [], borderColor: th.color, borderDash: [4, 4], borderWidth: 1, pointRadius: 0, fill: false })),
        ],
      },
      options: {
        animation: false,
        responsive: true,
        maintainAspectRatio: false,
        parsing: false,
        normalized: true,
        interaction: { mode: 'nearest', intersect: false, axis: 'x' },
        plugins: {
          legend: { display: false },
          tooltip: { callbacks: { title: (items) => `${Number(items[0].parsed.x).toFixed(1)} s` } },
        },
        scales: {
          x: { type: 'linear', min: -60, max: 0, ticks: { color: '#7d8799', callback: (v) => `${v}s`, maxTicksLimit: 7 }, grid: { color: '#ffffff0d' } },
          y: { min, max, ticks: { color: '#7d8799', maxTicksLimit: 5 }, grid: { color: '#ffffff0d' } },
        },
      },
    }
    chartRef.current = new Chart(canvasRef.current, config)
    return () => {
      chartRef.current?.destroy()
      chartRef.current = null
    }
    // the chart is configured once per mount; data updates happen below
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    const chart = chartRef.current
    if (!chart) return
    chart.data.datasets[0].data = points
    thresholds.forEach((th, i) => {
      chart.data.datasets[i + 1].data = [
        { x: -60, y: th.value },
        { x: 0, y: th.value },
      ]
    })
    chart.update('none')
  }, [points, thresholds])

  return (
    <div className="chart">
      <div className="chart-head">
        <span>{label}</span>
        <b className="mono" style={{ color }}>
          {points.length ? points[points.length - 1].y.toFixed(1) : '–'}
        </b>
      </div>
      <div className="chart-body">
        <canvas ref={canvasRef} aria-label={label} role="img" />
      </div>
    </div>
  )
}
