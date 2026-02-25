import { useState } from 'react'
import AddIcon from '@mui/icons-material/Add'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Typography from '@mui/material/Typography'
import AppShell from '../components/layout/AppShell'
import AppTable from '../components/apps/AppTable'
import AppFormDialog from '../components/apps/AppFormDialog'
import DeleteConfirmDialog from '../components/apps/DeleteConfirmDialog'
import LoadingSpinner from '../components/common/LoadingSpinner'
import ErrorAlert from '../components/common/ErrorAlert'
import { useApps, useDeleteApp } from '../hooks/useApps'
import type { App } from '../types/app'

export default function AppsPage() {
  const { data: apps, isLoading, error, refetch } = useApps()
  const deleteApp = useDeleteApp()

  const [formOpen, setFormOpen] = useState(false)
  const [editApp, setEditApp] = useState<App | undefined>(undefined)
  const [deleteApp_, setDeleteApp] = useState<App | null>(null)

  const handleEdit = (app: App) => {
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
          Apps
        </Typography>
        <Button
          variant="contained"
          startIcon={<AddIcon />}
          onClick={() => { setEditApp(undefined); setFormOpen(true) }}
        >
          Add App
        </Button>
      </Box>

      {isLoading && <LoadingSpinner />}
      {error && <ErrorAlert message="Failed to load apps" onRetry={refetch} />}

      {apps && (
        <AppTable apps={apps} onEdit={handleEdit} onDelete={setDeleteApp} />
      )}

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
