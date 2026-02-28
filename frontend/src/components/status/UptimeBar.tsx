import Box from '@mui/material/Box'
import Tooltip from '@mui/material/Tooltip'
import dayjs from 'dayjs'
import type { UptimeSlot } from '../../types/status'

interface UptimeBarProps {
  slot: UptimeSlot
}

function slotColor(slot: UptimeSlot): string {
  if (slot.probe_count === 0) return 'text.disabled'
  if (slot.success_count === slot.probe_count) return 'success.main'
  if (slot.success_count === 0) return 'error.main'
  return 'warning.main'
}

function slotStatus(slot: UptimeSlot): 'up' | 'down' | 'degraded' | 'nodata' {
  if (slot.probe_count === 0) return 'nodata'
  if (slot.success_count === slot.probe_count) return 'up'
  if (slot.success_count === 0) return 'down'
  return 'degraded'
}

function tooltipContent(slot: UptimeSlot): string {
  const time = dayjs(slot.slot_start).format('MMM D, HH:00')
  if (slot.probe_count === 0) return `${time}\nNo data`
  const avg = slot.avg_response_time_ms != null ? `, avg ${slot.avg_response_time_ms}ms` : ''
  return `${time}\n${slot.success_count}/${slot.probe_count} probes OK${avg}`
}

export default function UptimeBar({ slot }: UptimeBarProps) {
  return (
    <Tooltip title={<span style={{ whiteSpace: 'pre-line' }}>{tooltipContent(slot)}</span>} arrow>
      <Box
        data-testid="uptime-bar"
        data-status={slotStatus(slot)}
        sx={{
          width: 12,
          height: 28,
          backgroundColor: slotColor(slot),
          flexShrink: 0,
          borderRadius: '2px',
          cursor: 'default',
          '&:hover': { opacity: 0.8 },
        }}
      />
    </Tooltip>
  )
}
