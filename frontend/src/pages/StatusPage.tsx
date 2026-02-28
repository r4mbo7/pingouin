import { useState } from 'react'
import Box from '@mui/material/Box'
import Card from '@mui/material/Card'
import CardContent from '@mui/material/CardContent'
import Chip from '@mui/material/Chip'
import Divider from '@mui/material/Divider'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import Typography from '@mui/material/Typography'
import AppShell from '../components/layout/AppShell'
import LoadingSpinner from '../components/common/LoadingSpinner'
import ErrorAlert from '../components/common/ErrorAlert'
import StatusBadge from '../components/status/StatusBadge'
import UptimeBars from '../components/status/UptimeBars'
import { useAppHistory, useIncidents, useStatus } from '../hooks/useStatus'
import type { AppStatusSummary } from '../types/status'

function AppStatusCard({ app, hours }: { app: AppStatusSummary; hours: number }) {
  const { data: history, isLoading } = useAppHistory(app.id, hours)
  const { data: incidents } = useIncidents(app.id, hours)

  return (
    <Card sx={{ mb: 3 }}>
      <CardContent>
        <Box display="flex" justifyContent="space-between" alignItems="flex-start" mb={1} flexWrap="wrap" gap={1}>
          <Box>
            <Typography fontWeight={700} variant="h6">
              {app.name}
            </Typography>
            <Typography variant="body2" color="text.secondary">
              {app.url}
            </Typography>
          </Box>
          <Box display="flex" alignItems="center" gap={1}>
            {history?.uptime_pct != null && (
              <Chip
                label={`${history.uptime_pct}% uptime`}
                size="small"
                variant="outlined"
              />
            )}
            <StatusBadge status={app.current_status} />
          </Box>
        </Box>
        <Divider sx={{ my: 1.5 }} />
        {isLoading ? (
          <LoadingSpinner />
        ) : history ? (
          <UptimeBars slots={history.slots} incidents={incidents?.incidents ?? []} />
        ) : null}
      </CardContent>
    </Card>
  )
}

export default function StatusPage() {
  const { data: apps, isLoading, error, refetch } = useStatus()
  const [hours, setHours] = useState<number>(24)

  return (
    <AppShell>
      <Box display="flex" justifyContent="space-between" alignItems="center" mb={3}>
        <Typography variant="h5" fontWeight={700}>
          Status
        </Typography>
        <ToggleButtonGroup
          value={hours}
          exclusive
          onChange={(_, val) => val && setHours(val)}
          size="small"
        >
          <ToggleButton value={24}>24h</ToggleButton>
          <ToggleButton value={48}>48h</ToggleButton>
        </ToggleButtonGroup>
      </Box>

      {isLoading && <LoadingSpinner />}
      {error && <ErrorAlert message="Failed to load status" onRetry={refetch} />}

      {apps && apps.map((app) => (
        <AppStatusCard key={app.id} app={app} hours={hours} />
      ))}

      {apps && apps.length === 0 && (
        <Typography color="text.secondary">No apps configured yet.</Typography>
      )}
    </AppShell>
  )
}
