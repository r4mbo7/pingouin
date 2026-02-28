import { useState } from 'react'
import AddIcon from '@mui/icons-material/Add'
import DeleteIcon from '@mui/icons-material/Delete'
import EditIcon from '@mui/icons-material/Edit'
import VisibilityIcon from '@mui/icons-material/Visibility'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Card from '@mui/material/Card'
import CardContent from '@mui/material/CardContent'
import Grid from '@mui/material/Grid'
import IconButton from '@mui/material/IconButton'
import Tooltip from '@mui/material/Tooltip'
import Typography from '@mui/material/Typography'
import { Link as RouterLink } from 'react-router-dom'
import AppShell from '../components/layout/AppShell'
import AppFormDialog from '../components/apps/AppFormDialog'
import DeleteConfirmDialog from '../components/apps/DeleteConfirmDialog'
import LoadingSpinner from '../components/common/LoadingSpinner'
import ErrorAlert from '../components/common/ErrorAlert'
import StatusBadge from '../components/status/StatusBadge'
import { useDeleteApp } from '../hooks/useApps'
import { useStatus, useStatusSummary } from '../hooks/useStatus'
import type { AppStatusSummary } from '../types/status'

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
  const deleteApp = useDeleteApp()

  const [formOpen, setFormOpen] = useState(false)
  const [editApp, setEditApp] = useState<AppStatusSummary | undefined>(undefined)
  const [deleteApp_, setDeleteApp] = useState<AppStatusSummary | null>(null)

  const handleEdit = (app: AppStatusSummary) => {
    setEditApp(app)
    setFormOpen(true)
  }

  const handleCloseForm = () => {
    setFormOpen(false)
    setEditApp(undefined)
  }

  const handleConfirmDelete = async () => {
    if (deleteApp_) {
      await deleteApp.mutateAsync(deleteApp_.id)
      setDeleteApp(null)
    }
  }

  return (
    <AppShell>
      <Box display="flex" justifyContent="space-between" alignItems="center" mb={3}>
        <Typography variant="h5" fontWeight={700}>
          Dashboard
        </Typography>
        <Button
          variant="contained"
          startIcon={<AddIcon />}
          onClick={() => { setEditApp(undefined); setFormOpen(true) }}
        >
          Add App
        </Button>
      </Box>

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
          No apps yet. Use the Add App button above to get started.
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
              <Tooltip title="View status">
                <IconButton component={RouterLink} to={`/public/status/${app.id}`} size="small" aria-label="View status">
                  <VisibilityIcon fontSize="small" />
                </IconButton>
              </Tooltip>
              <Tooltip title="Edit">
                <IconButton size="small" aria-label="Edit" onClick={() => handleEdit(app)}>
                  <EditIcon fontSize="small" />
                </IconButton>
              </Tooltip>
              <Tooltip title="Delete">
                <IconButton size="small" aria-label="Delete" color="error" onClick={() => setDeleteApp(app)}>
                  <DeleteIcon fontSize="small" />
                </IconButton>
              </Tooltip>
            </Box>
          </CardContent>
        </Card>
      ))}

      <AppFormDialog open={formOpen} onClose={handleCloseForm} app={editApp} />

      <DeleteConfirmDialog
        open={!!deleteApp_}
        onClose={() => setDeleteApp(null)}
        app={deleteApp_}
        onConfirm={handleConfirmDelete}
        loading={deleteApp.isPending}
      />
    </AppShell>
  )
}
