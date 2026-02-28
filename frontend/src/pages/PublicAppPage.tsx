import { useEffect, useState } from 'react'
import { Link as RouterLink, useParams } from 'react-router-dom'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Chip from '@mui/material/Chip'
import Container from '@mui/material/Container'
import Divider from '@mui/material/Divider'
import Link from '@mui/material/Link'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import Typography from '@mui/material/Typography'
import ErrorAlert from '../components/common/ErrorAlert'
import LoadingSpinner from '../components/common/LoadingSpinner'
import StatusBadge from '../components/status/StatusBadge'
import UptimeBars from '../components/status/UptimeBars'
import PublicDashboardLink from '../components/status/PublicDashboardLink'
import PublicFooter from '../components/status/PublicFooter'
import { usePublicAppSummary, usePublicHistory, usePublicIncidents } from '../hooks/usePublicStatus'

function PublicAppPageInner({ appId }: { appId: string }) {
  const [hours, setHours] = useState<number>(24)

  const { data: appData, isLoading: summaryLoading, isSuccess: summaryOk, isError: summaryError } = usePublicAppSummary(appId)
  const { data: history, isLoading: historyLoading, isError: historyError, refetch: refetchHistory } = usePublicHistory(appId, hours, { enabled: summaryOk })
  const { data: incidents } = usePublicIncidents(appId, hours, { enabled: summaryOk })

  useEffect(() => {
    if (summaryOk && appData) {
      document.title = `${appData.name} — Pingouin Status`
    } else if (summaryError) {
      document.title = 'Monitor Not Found — Pingouin Status'
    } else {
      document.title = 'Pingouin Status'
    }
    return () => {
      document.title = 'Pingouin Status'
    }
  }, [summaryOk, summaryError, appData])

  return (
    <Container maxWidth="md" sx={{ py: 4 }}>
      <Box display="flex" justifyContent="space-between" alignItems="center" mb={2}>
        <Link component={RouterLink} to="/public" underline="hover" color="text.secondary" variant="body2">
          ← All services
        </Link>
        <PublicDashboardLink />
      </Box>

      {summaryLoading && <LoadingSpinner />}

      {summaryError && (
        <Alert severity="error" sx={{ mt: 2 }}>
          Monitor not found. It may have been removed or is no longer active.{' '}
          <Link component={RouterLink} to="/public" underline="hover">
            View all services
          </Link>
          .
        </Alert>
      )}

      {summaryOk && appData && (
        <>
          <Box display="flex" justifyContent="space-between" alignItems="center" mb={3} flexWrap="wrap" gap={2}>
            <Box display="flex" alignItems="center" gap={2}>
              <Typography variant="h4" fontWeight={700}>
                {appData.name}
              </Typography>
              <StatusBadge status={appData.current_status} />
            </Box>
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

          {history?.uptime_pct != null && (
            <Box mb={2}>
              <Chip
                label={`${history.uptime_pct}% uptime`}
                size="small"
                variant="outlined"
              />
            </Box>
          )}

          <Divider sx={{ mb: 2 }} />

          {historyLoading ? (
            <LoadingSpinner />
          ) : historyError ? (
            <ErrorAlert message="Could not load history." onRetry={refetchHistory} />
          ) : history ? (
            <UptimeBars slots={history.slots} incidents={incidents?.incidents ?? []} />
          ) : null}
        </>
      )}

      <PublicFooter />
    </Container>
  )
}

export default function PublicAppPage() {
  const { appId } = useParams<{ appId: string }>()
  if (!appId) return null
  return <PublicAppPageInner appId={appId} />
}
