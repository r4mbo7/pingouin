import { useEffect } from 'react'
import { useForm } from 'react-hook-form'
import Button from '@mui/material/Button'
import Dialog from '@mui/material/Dialog'
import DialogActions from '@mui/material/DialogActions'
import DialogContent from '@mui/material/DialogContent'
import DialogTitle from '@mui/material/DialogTitle'
import FormControlLabel from '@mui/material/FormControlLabel'
import Switch from '@mui/material/Switch'
import TextField from '@mui/material/TextField'
import Alert from '@mui/material/Alert'
import type { App } from '../../types/app'
import { useCreateApp, useUpdateApp } from '../../hooks/useApps'

interface AppFormDialogProps {
  open: boolean
  onClose: () => void
  app?: Pick<App, 'id' | 'name' | 'url' | 'is_active'>
}

interface FormValues {
  name: string
  url: string
  is_active: boolean
}

export default function AppFormDialog({ open, onClose, app }: AppFormDialogProps) {
  const isEdit = !!app
  const createApp = useCreateApp()
  const updateApp = useUpdateApp()

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    defaultValues: { name: '', url: '', is_active: true },
  })

  useEffect(() => {
    if (open) {
      if (app) {
        reset({ name: app.name, url: app.url, is_active: app.is_active })
      } else {
        reset({ name: '', url: '', is_active: true })
      }
    }
  }, [open, app, reset])

  const mutation = isEdit ? updateApp : createApp
  const apiError = mutation.error as any

  const onSubmit = async (values: FormValues) => {
    try {
      if (isEdit && app) {
        await updateApp.mutateAsync({ id: app.id, data: values })
      } else {
        await createApp.mutateAsync({ name: values.name, url: values.url })
      }
      onClose()
    } catch {
      // error shown via apiError
    }
  }

  const isActive = watch('is_active')

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle>{isEdit ? 'Edit App' : 'Add App'}</DialogTitle>
      <form onSubmit={handleSubmit(onSubmit)} noValidate>
        <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 1 }}>
          {apiError && (
            <Alert severity="error">
              {apiError.response?.data?.error ?? 'An error occurred'}
            </Alert>
          )}
          <TextField
            label="Name"
            fullWidth
            required
            inputProps={{ 'data-testid': 'app-name-input' }}
            {...register('name', {
              required: 'Name is required',
              maxLength: { value: 255, message: 'Name must be 255 characters or fewer' },
            })}
            error={!!errors.name}
            helperText={errors.name?.message}
          />
          <TextField
            label="URL"
            fullWidth
            required
            placeholder="https://example.com"
            inputProps={{ 'data-testid': 'app-url-input' }}
            {...register('url', {
              required: 'URL is required',
              pattern: {
                value: /^https?:\/\/.+/i,
                message: 'URL must start with http:// or https://',
              },
            })}
            error={!!errors.url}
            helperText={errors.url?.message}
          />
          {isEdit && (
            <FormControlLabel
              control={
                <Switch
                  checked={isActive}
                  onChange={(e) => setValue('is_active', e.target.checked)}
                />
              }
              label="Active"
            />
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="contained" disabled={isSubmitting}>
            {isEdit ? 'Save' : 'Create'}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  )
}
