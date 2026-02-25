import { render, screen } from '@testing-library/react'
import { describe, it, expect } from 'vitest'
import UptimeBars from '../../src/components/status/UptimeBars'
import type { UptimeSlot } from '../../src/types/status'

function makeSlot(overrides: Partial<UptimeSlot> = {}): UptimeSlot {
  return {
    slot_start: '2026-01-01T00:00:00Z',
    is_success: true,
    status_code: 200,
    response_time_ms: 100,
    ...overrides,
  }
}

describe('UptimeBars', () => {
  it('renders bars for each slot', () => {
    const slots = [makeSlot(), makeSlot(), makeSlot()]
    render(<UptimeBars slots={slots} />)
    const bars = screen.getAllByTestId('uptime-bar')
    expect(bars).toHaveLength(3)
  })

  it('renders green bars for successful slots', () => {
    const slots = [makeSlot({ is_success: true })]
    render(<UptimeBars slots={slots} />)
    const bar = screen.getByTestId('uptime-bar')
    expect(bar).toHaveStyle({ backgroundColor: '#4caf50' })
  })

  it('renders red bars for failed slots', () => {
    const slots = [makeSlot({ is_success: false, status_code: 500, response_time_ms: null })]
    render(<UptimeBars slots={slots} />)
    const bar = screen.getByTestId('uptime-bar')
    expect(bar).toHaveStyle({ backgroundColor: '#f44336' })
  })

  it('renders gray bars for null (no data) slots', () => {
    const slots = [makeSlot({ is_success: null, status_code: null, response_time_ms: null })]
    render(<UptimeBars slots={slots} />)
    const bar = screen.getByTestId('uptime-bar')
    expect(bar).toHaveStyle({ backgroundColor: '#e0e0e0' })
  })

  it('renders 2880 slots without crashing', () => {
    const slots = Array.from({ length: 2880 }, (_, i) =>
      makeSlot({ slot_start: new Date(Date.now() - i * 60_000).toISOString() })
    )
    render(<UptimeBars slots={slots} />)
    const bars = screen.getAllByTestId('uptime-bar')
    expect(bars).toHaveLength(2880)
  })

  it('renders mixed slots with correct colors', () => {
    const slots = [
      makeSlot({ is_success: true }),
      makeSlot({ is_success: false, status_code: null, response_time_ms: null }),
      makeSlot({ is_success: null, status_code: null, response_time_ms: null }),
    ]
    render(<UptimeBars slots={slots} />)
    const bars = screen.getAllByTestId('uptime-bar')
    expect(bars[0]).toHaveStyle({ backgroundColor: '#4caf50' })
    expect(bars[1]).toHaveStyle({ backgroundColor: '#f44336' })
    expect(bars[2]).toHaveStyle({ backgroundColor: '#e0e0e0' })
  })
})
