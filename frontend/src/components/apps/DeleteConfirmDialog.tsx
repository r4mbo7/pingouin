import Button from '@mui/material/Button'
import Dialog from '@mui/material/Dialog'
import DialogActions from '@mui/material/DialogActions'
import DialogContent from '@mui/material/DialogContent'
import DialogContentText from '@mui/material/DialogContentText'
import DialogTitle from '@mui/material/DialogTitle'
import type { App } from '../../types/app'

interface DeleteConfirmDialogProps {
  open: boolean
  onClose: () => void
  app: Pick<App, 'id' | 'name'> | null
  onConfirm: () => void
  loading?: boolean
}

export default function DeleteConfirmDialog({
  open,
  onClose,
  app,
  onConfirm,
  loading,
}: DeleteConfirmDialogProps) {
  return (
    <Dialog open={open} onClose={onClose} maxWidth="xs" fullWidth>
      <DialogTitle>Delete App</DialogTitle>
      <DialogContent>
        <DialogContentText>
          Are you sure you want to delete <strong>{app?.name}</strong>? This action cannot be
          undone and all probe history will be lost.
        </DialogContentText>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Button color="error" variant="contained" onClick={onConfirm} disabled={loading}>
          Delete
        </Button>
      </DialogActions>
    </Dialog>
  )
}
