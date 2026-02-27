import { useEffect, useState } from 'react'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Card from '@mui/material/Card'
import CardContent from '@mui/material/CardContent'
import Chip from '@mui/material/Chip'
import Container from '@mui/material/Container'
import Divider from '@mui/material/Divider'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import Typography from '@mui/material/Typography'
import LoadingSpinner from '../components/common/LoadingSpinner'
import ErrorAlert from '../components/common/ErrorAlert'
import StatusBadge from '../components/status/StatusBadge'
import UptimeBars from '../components/status/UptimeBars'
import { usePublicHistory, usePublicIncidents, usePublicStatus } from '../hooks/usePublicStatus'
import type { PublicAppStatus } from '../types/status'

function PublicAppCard({ app, hours }: { app: PublicAppStatus; hours: number }) {
  const { data: history, isLoading } = usePublicHistory(app.id, hours)
  const { data: incidents } = usePublicIncidents(app.id, hours)

  return (
    <Card sx={{ mb: 3 }}>
      <CardContent>
        <Box display="flex" justifyContent="space-between" alignItems="flex-start" mb={1} flexWrap="wrap" gap={1}>
          <Typography fontWeight={700} variant="h6">
            {app.name}
          </Typography>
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

function SystemStatusBanner({ appsDown, appsUnknown, total }: { appsDown: number; appsUnknown: number; total: number }) {
  if (total === 0) return null

  if (appsDown > 0) {
    return (
      <Alert severity="error" sx={{ mb: 3 }}>
        {appsDown} service{appsDown > 1 ? 's are' : ' is'} currently down.
      </Alert>
    )
  }
  if (appsUnknown === total) {
    return (
      <Alert severity="warning" sx={{ mb: 3 }}>
        All services have an unknown status — monitoring may not have run yet.
      </Alert>
    )
  }
  return (
    <Alert severity="success" sx={{ mb: 3 }}>
      All systems operational.
    </Alert>
  )
}

export default function PublicPage() {
  const { data, isLoading, error, refetch } = usePublicStatus()
  const [hours, setHours] = useState<number>(24)

  useEffect(() => {
    document.title = 'Pingouin Status'
  }, [])

  return (
    <Container maxWidth="md" sx={{ py: 4 }}>
      <Box display="flex" justifyContent="space-between" alignItems="center" mb={3}>
        <Typography variant="h4" fontWeight={700}>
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

      {data && (
        <SystemStatusBanner
          appsDown={data.summary.apps_down}
          appsUnknown={data.summary.apps_unknown}
          total={data.summary.total_apps}
        />
      )}

      {data && data.apps.map((app) => (
        <PublicAppCard key={app.id} app={app} hours={hours} />
      ))}

      {data && data.apps.length === 0 && (
        <Typography color="text.secondary">No services are being monitored yet.</Typography>
      )}
    </Container>
  )
}
