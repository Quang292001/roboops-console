import { describe, expect, it, vi, beforeEach } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { RobotPage } from './RobotPage.tsx'
import { useFleetStore } from '../../store/fleetStore.ts'
import { useLang } from '../../i18n/useT.ts'
import { FleetSimulator } from '../../core/simulator.ts'

// Canvas-based libraries do not run in jsdom
vi.mock('../../components/LiveChart.tsx', () => ({ LiveChart: ({ label }: { label: string }) => <div>{label}</div> }))
vi.mock('./Robot3D.tsx', () => ({ default: () => <div>3d</div> }))

function renderAt(id: string) {
  return render(
    <MemoryRouter initialEntries={[`/robots/${id}`]}>
      <Routes>
        <Route path="/robots/:id" element={<RobotPage />} />
      </Routes>
    </MemoryRouter>,
  )
}

describe('RobotPage commands', () => {
  beforeEach(() => {
    useLang.setState({ lang: 'en' })
    useFleetStore.getState().reset()
    const t = new FleetSimulator({ seed: 1, faultRate: 0 }).step(200)
    useFleetStore.getState().ingestBatch(t.map((s) => ({ ...s, status: 'active' as const })))
  })

  it('asks for confirmation before an emergency stop', () => {
    const send = vi.fn()
    useFleetStore.setState({ sendCommand: send })
    renderAt('amr-01')
    fireEvent.click(screen.getByRole('button', { name: 'Emergency stop' }))
    expect(send).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Confirm' }))
    expect(send).toHaveBeenCalledWith('amr-01', 'estop')
  })

  it('only enables commands that make sense for the current state', () => {
    renderAt('arm-01')
    expect(screen.getByRole('button', { name: 'Pause' })).toBeEnabled()
    expect(screen.getByRole('button', { name: 'Resume' })).toBeDisabled()
    // arms have no dock
    expect(screen.getByRole('button', { name: 'Return to dock' })).toBeDisabled()
  })
})
