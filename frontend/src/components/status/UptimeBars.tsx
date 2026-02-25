import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import dayjs from 'dayjs'
import type { UptimeSlot } from '../../types/status'
import UptimeBar from './UptimeBar'

interface UptimeBarsProps {
  slots: UptimeSlot[]
}

function groupByHour(slots: UptimeSlot[]): UptimeSlot[][] {
  const rows: UptimeSlot[][] = []
  for (let i = 0; i < slots.length; i += 60) {
    rows.push(slots.slice(i, i + 60))
  }
  return rows
}

export default function UptimeBars({ slots }: UptimeBarsProps) {
  const rows = groupByHour(slots)

  return (
    <Box sx={{ overflowX: 'auto' }}>
      {rows.map((row, rowIndex) => {
        const label = row[0]
          ? dayjs(row[0].slot_start).format('MMM D HH:mm')
          : ''
        return (
          <Box
            key={rowIndex}
            sx={{ display: 'flex', alignItems: 'center', mb: 0.5 }}
          >
            <Typography
              variant="caption"
              sx={{ minWidth: 90, color: 'text.secondary', flexShrink: 0 }}
            >
              {label}
            </Typography>
            <Box sx={{ display: 'flex', gap: '1px', flexWrap: 'nowrap' }}>
              {row.map((slot, slotIndex) => (
                <UptimeBar key={slotIndex} slot={slot} />
              ))}
            </Box>
          </Box>
        )
      })}
    </Box>
  )
}
