import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import dayjs from 'dayjs'
import type { Incident, UptimeSlot } from '../../types/status'
import UptimeBar from './UptimeBar'

interface UptimeBarsProps {
  slots: UptimeSlot[]
  incidents: Incident[]
}

function groupByChunk(slots: UptimeSlot[], size = 24): UptimeSlot[][] {
  const groups: UptimeSlot[][] = []
  for (let i = 0; i < slots.length; i += size) {
    groups.push(slots.slice(i, i + size))
  }
  return groups
}

export default function UptimeBars({ slots, incidents }: UptimeBarsProps) {
  const rows = groupByChunk(slots)

  return (
    <Box>
      {rows.map((row, rowIndex) => {
        const label = row[0]
          ? dayjs(row[0].slot_start).format('MMM D')
          : ''
        return (
          <Box
            key={rowIndex}
            sx={{ display: 'flex', alignItems: 'center', mb: 0.5 }}
          >
            <Typography
              variant="caption"
              sx={{ minWidth: 56, color: 'text.secondary', flexShrink: 0 }}
            >
              {label}
            </Typography>
            <Box sx={{ display: 'flex', gap: '2px', flexWrap: 'nowrap' }}>
              {row.map((slot, slotIndex) => (
                <UptimeBar key={slotIndex} slot={slot} />
              ))}
            </Box>
          </Box>
        )
      })}

      {incidents.length > 0 && (
        <Box sx={{ mt: 1, display: 'flex', flexDirection: 'column', gap: 0.5 }}>
          {incidents.map((inc, i) => {
            const startDay = dayjs(inc.started_at)
            const endDay = dayjs(inc.ended_at)
            const endFormat = endDay.isSame(startDay, 'day') ? 'HH:mm' : 'MMM D, HH:mm'
            return (
              <Alert key={i} severity={inc.ongoing ? 'error' : 'warning'} sx={{ py: 0 }}>
                {inc.ongoing ? 'Ongoing outage' : 'Outage'}:{' '}
                {startDay.format('MMM D, HH:mm')}
                {!inc.ongoing && (
                  <>{' \u2013 '}{endDay.format(endFormat)}</>
                )}
              </Alert>
            )
          })}
        </Box>
      )}
    </Box>
  )
}
