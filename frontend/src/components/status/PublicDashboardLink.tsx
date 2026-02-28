import { Link as RouterLink } from 'react-router-dom'
import Button from '@mui/material/Button'
import DashboardIcon from '@mui/icons-material/Dashboard'

export default function PublicDashboardLink() {
  const isAuthenticated = Boolean(localStorage.getItem('pingouin_token'))
  if (!isAuthenticated) return null

  return (
    <Button
      component={RouterLink}
      to="/dashboard"
      size="small"
      variant="outlined"
      endIcon={<DashboardIcon />}
      sx={{ ml: 'auto' }}
    >
      Dashboard
    </Button>
  )
}
