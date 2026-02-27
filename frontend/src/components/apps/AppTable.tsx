import DeleteIcon from '@mui/icons-material/Delete'
import EditIcon from '@mui/icons-material/Edit'
import VisibilityIcon from '@mui/icons-material/Visibility'
import Chip from '@mui/material/Chip'
import IconButton from '@mui/material/IconButton'
import Link from '@mui/material/Link'
import Paper from '@mui/material/Paper'
import Table from '@mui/material/Table'
import TableBody from '@mui/material/TableBody'
import TableCell from '@mui/material/TableCell'
import TableContainer from '@mui/material/TableContainer'
import TableHead from '@mui/material/TableHead'
import TableRow from '@mui/material/TableRow'
import Tooltip from '@mui/material/Tooltip'
import Typography from '@mui/material/Typography'
import dayjs from 'dayjs'
import { Link as RouterLink } from 'react-router-dom'
import type { App } from '../../types/app'

interface AppTableProps {
  apps: App[]
  onEdit: (app: App) => void
  onDelete: (app: App) => void
}

export default function AppTable({ apps, onEdit, onDelete }: AppTableProps) {
  if (apps.length === 0) {
    return (
      <Typography color="text.secondary" sx={{ py: 4, textAlign: 'center' }}>
        No apps configured yet. Click "Add App" to get started.
      </Typography>
    )
  }

  return (
    <TableContainer component={Paper}>
      <Table>
        <TableHead>
          <TableRow>
            <TableCell>Name</TableCell>
            <TableCell>URL</TableCell>
            <TableCell>Active</TableCell>
            <TableCell>Created</TableCell>
            <TableCell align="right">Actions</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {apps.map((app) => (
            <TableRow key={app.id} hover>
              <TableCell>{app.name}</TableCell>
              <TableCell>
                <Link href={app.url} target="_blank" rel="noopener noreferrer" underline="hover">
                  {app.url}
                </Link>
              </TableCell>
              <TableCell>
                <Chip
                  label={app.is_active ? 'Active' : 'Inactive'}
                  color={app.is_active ? 'success' : 'default'}
                  size="small"
                />
              </TableCell>
              <TableCell>{dayjs(app.created_at).format('MMM D, YYYY')}</TableCell>
              <TableCell align="right">
                <Tooltip title="View status">
                  <IconButton component={RouterLink} to={`/public/status/${app.id}`} size="small" aria-label="View status">
                    <VisibilityIcon fontSize="small" />
                  </IconButton>
                </Tooltip>
                <Tooltip title="Edit">
                  <IconButton size="small" aria-label="Edit" onClick={() => onEdit(app)}>
                    <EditIcon fontSize="small" />
                  </IconButton>
                </Tooltip>
                <Tooltip title="Delete">
                  <IconButton size="small" aria-label="Delete" color="error" onClick={() => onDelete(app)}>
                    <DeleteIcon fontSize="small" />
                  </IconButton>
                </Tooltip>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableContainer>
  )
}
