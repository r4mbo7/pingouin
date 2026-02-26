import Box from '@mui/material/Box'
import Tooltip from '@mui/material/Tooltip'
import dayjs from 'dayjs'
import type { UptimeSlot } from '../../types/status'

interface UptimeBarProps {
  slot: UptimeSlot
}

function slotColor(slot: UptimeSlot): string {
  if (slot.is_success === null) return 'action.disabledBackground'
  return slot.is_success ? 'success.main' : 'error.main'
}

function tooltipContent(slot: UptimeSlot): string {
  const time = dayjs(slot.slot_start).format('MMM D, HH:mm')
  if (slot.is_success === null) return `${time}\nNo data`
  const status = slot.is_success ? 'Up' : 'Down'
  const code = slot.status_code ? ` · ${slot.status_code}` : ''
  const ms = slot.response_time_ms ? ` · ${slot.response_time_ms}ms` : ''
  return `${time}\n${status}${code}${ms}`
}

export default function UptimeBar({ slot }: UptimeBarProps) {
  return (
    <Tooltip title={<span style={{ whiteSpace: 'pre-line' }}>{tooltipContent(slot)}</span>} arrow>
      <Box
        data-testid="uptime-bar"
        data-success={slot.is_success}
        sx={{
          width: 4,
          height: 28,
          backgroundColor: slotColor(slot),
          flexShrink: 0,
          borderRadius: '1px',
          cursor: 'default',
          '&:hover': { opacity: 0.8 },
        }}
      />
    </Tooltip>
  )
}
