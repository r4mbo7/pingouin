import Chip from '@mui/material/Chip'
import type { AppCurrentStatus } from '../../types/status'

interface StatusBadgeProps {
  status: AppCurrentStatus
}

const config: Record<AppCurrentStatus, { label: string; color: 'success' | 'error' | 'default' }> = {
  up: { label: 'UP', color: 'success' },
  down: { label: 'DOWN', color: 'error' },
  unknown: { label: 'UNKNOWN', color: 'default' },
}

export default function StatusBadge({ status }: StatusBadgeProps) {
  const { label, color } = config[status]
  return (
    <Chip
      label={label}
      color={color}
      size="small"
      sx={{ fontWeight: 700, minWidth: 72 }}
    />
  )
}
