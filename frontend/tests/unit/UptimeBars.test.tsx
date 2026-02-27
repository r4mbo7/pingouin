import { render, screen } from '@testing-library/react'
import { describe, it, expect } from 'vitest'
import UptimeBars from '../../src/components/status/UptimeBars'
import type { UptimeSlot } from '../../src/types/status'

function makeSlot(overrides: Partial<UptimeSlot> = {}): UptimeSlot {
  return {
    slot_start: '2026-01-01T00:00:00Z',
    probe_count: 10,
    success_count: 10,
    avg_response_time_ms: 100,
    ...overrides,
  }
}

describe('UptimeBars', () => {
  it('renders bars for each slot', () => {
    const slots = [makeSlot(), makeSlot(), makeSlot()]
    render(<UptimeBars slots={slots} incidents={[]} />)
    const bars = screen.getAllByTestId('uptime-bar')
    expect(bars).toHaveLength(3)
  })

  it('renders green bars for fully successful slots', () => {
    const slots = [makeSlot({ probe_count: 10, success_count: 10 })]
    render(<UptimeBars slots={slots} incidents={[]} />)
    const bar = screen.getByTestId('uptime-bar')
    expect(bar).toHaveAttribute('data-status', 'up')
  })

  it('renders red bars for fully failed slots', () => {
    const slots = [makeSlot({ probe_count: 10, success_count: 0, avg_response_time_ms: null })]
    render(<UptimeBars slots={slots} incidents={[]} />)
    const bar = screen.getByTestId('uptime-bar')
    expect(bar).toHaveAttribute('data-status', 'down')
  })

  it('renders orange bars for degraded slots', () => {
    const slots = [makeSlot({ probe_count: 10, success_count: 7 })]
    render(<UptimeBars slots={slots} incidents={[]} />)
    const bar = screen.getByTestId('uptime-bar')
    expect(bar).toHaveAttribute('data-status', 'degraded')
  })

  it('renders gray bars for no-data slots', () => {
    const slots = [makeSlot({ probe_count: 0, success_count: 0, avg_response_time_ms: null })]
    render(<UptimeBars slots={slots} incidents={[]} />)
    const bar = screen.getByTestId('uptime-bar')
    expect(bar).toHaveAttribute('data-status', 'nodata')
  })

  it('renders 48 slots (two rows of 24) without crashing', () => {
    const slots = Array.from({ length: 48 }, (_, i) =>
      makeSlot({ slot_start: new Date(Date.now() - i * 3_600_000).toISOString() })
    )
    render(<UptimeBars slots={slots} incidents={[]} />)
    const bars = screen.getAllByTestId('uptime-bar')
    expect(bars).toHaveLength(48)
  })

  it('renders mixed slots with correct states', () => {
    const slots = [
      makeSlot({ probe_count: 10, success_count: 10 }),
      makeSlot({ probe_count: 10, success_count: 0, avg_response_time_ms: null }),
      makeSlot({ probe_count: 0, success_count: 0, avg_response_time_ms: null }),
      makeSlot({ probe_count: 10, success_count: 5 }),
    ]
    render(<UptimeBars slots={slots} incidents={[]} />)
    const bars = screen.getAllByTestId('uptime-bar')
    expect(bars[0]).toHaveAttribute('data-status', 'up')
    expect(bars[1]).toHaveAttribute('data-status', 'down')
    expect(bars[2]).toHaveAttribute('data-status', 'nodata')
    expect(bars[3]).toHaveAttribute('data-status', 'degraded')
  })

  it('renders incident alerts when incidents are provided', () => {
    const slots = [makeSlot()]
    const incidents = [
      { started_at: '2026-01-01T10:00:00Z', ended_at: '2026-01-01T10:30:00Z', ongoing: false },
      { started_at: '2026-01-01T14:00:00Z', ended_at: '2026-01-01T14:15:00Z', ongoing: true },
    ]
    render(<UptimeBars slots={slots} incidents={incidents} />)
    expect(screen.getByText(/Outage:/)).toBeInTheDocument()
    expect(screen.getByText(/Ongoing outage:/)).toBeInTheDocument()
  })

  it('renders no incident alerts when incidents array is empty', () => {
    const slots = [makeSlot()]
    render(<UptimeBars slots={slots} incidents={[]} />)
    expect(screen.queryByText(/outage/i)).not.toBeInTheDocument()
  })
})
