import Box from '@mui/material/Box'
import Card from '@mui/material/Card'
import CardContent from '@mui/material/CardContent'
import Grid from '@mui/material/Grid'
import Typography from '@mui/material/Typography'
import Link from '@mui/material/Link'
import { Link as RouterLink } from 'react-router-dom'
import AppShell from '../components/layout/AppShell'
import LoadingSpinner from '../components/common/LoadingSpinner'
import ErrorAlert from '../components/common/ErrorAlert'
import StatusBadge from '../components/status/StatusBadge'
import { useStatus, useStatusSummary } from '../hooks/useStatus'

function SummaryCard({ label, value, color }: { label: string; value: string | number; color?: string }) {
  return (
    <Card>
      <CardContent>
        <Typography variant="body2" color="text.secondary" gutterBottom>
          {label}
        </Typography>
        <Typography variant="h4" fontWeight={700} color={color ?? 'text.primary'}>
          {value}
        </Typography>
      </CardContent>
    </Card>
  )
}

export default function DashboardPage() {
  const { data: summary, isLoading: summaryLoading } = useStatusSummary()
  const { data: apps, isLoading: appsLoading, error, refetch } = useStatus()

  return (
    <AppShell>
      <Typography variant="h5" fontWeight={700} mb={3}>
        Dashboard
      </Typography>

      {summaryLoading ? (
        <LoadingSpinner />
      ) : summary ? (
        <Grid container spacing={2} mb={4}>
          <Grid size={{ xs: 6, sm: 3 }}>
            <SummaryCard label="Total Apps" value={summary.total_apps} />
          </Grid>
          <Grid size={{ xs: 6, sm: 3 }}>
            <SummaryCard label="Apps Up" value={summary.apps_up} color="success.main" />
          </Grid>
          <Grid size={{ xs: 6, sm: 3 }}>
            <SummaryCard label="Apps Down" value={summary.apps_down} color="error.main" />
          </Grid>
          <Grid size={{ xs: 6, sm: 3 }}>
            <SummaryCard
              label="Overall Uptime"
              value={summary.overall_uptime_pct != null ? `${summary.overall_uptime_pct}%` : '—'}
            />
          </Grid>
        </Grid>
      ) : null}

      <Typography variant="h6" fontWeight={600} mb={2}>
        Apps
      </Typography>

      {appsLoading && <LoadingSpinner />}
      {error && <ErrorAlert message="Failed to load status" onRetry={refetch} />}

      {apps && apps.length === 0 && (
        <Typography color="text.secondary">
          No apps yet.{' '}
          <Link component={RouterLink} to="/apps">
            Add your first app
          </Link>
          .
        </Typography>
      )}

      {apps && apps.map((app) => (
        <Card key={app.id} sx={{ mb: 2 }}>
          <CardContent sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1 }}>
            <Box>
              <Typography fontWeight={600}>{app.name}</Typography>
              <Typography variant="body2" color="text.secondary">
                {app.url}
              </Typography>
            </Box>
            <Box display="flex" alignItems="center" gap={2}>
              {app.uptime_24h_pct != null && (
                <Typography variant="body2" color="text.secondary">
                  {app.uptime_24h_pct}% uptime (24h)
                </Typography>
              )}
              <StatusBadge status={app.current_status} />
            </Box>
          </CardContent>
        </Card>
      ))}
    </AppShell>
  )
}
