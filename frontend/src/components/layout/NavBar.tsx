import MenuIcon from '@mui/icons-material/Menu'
import LogoutIcon from '@mui/icons-material/Logout'
import AppBar from '@mui/material/AppBar'
import Box from '@mui/material/Box'
import IconButton from '@mui/material/IconButton'
import Toolbar from '@mui/material/Toolbar'
import Tooltip from '@mui/material/Tooltip'
import Typography from '@mui/material/Typography'
import pingouinLogo from '../../assets/pingouin-logo.svg'
import DarkModeToggle from './DarkModeToggle'

interface NavBarProps {
  onMenuClick: () => void
  onLogout: () => void
}

export default function NavBar({ onMenuClick, onLogout }: NavBarProps) {
  return (
    <AppBar position="fixed" sx={{ zIndex: (theme) => theme.zIndex.drawer + 1 }}>
      <Toolbar>
        <IconButton
          color="inherit"
          edge="start"
          onClick={onMenuClick}
          sx={{ mr: 2, display: { sm: 'none' } }}
        >
          <MenuIcon />
        </IconButton>
        <Box component="img" src={pingouinLogo} alt="Pingouin" sx={{ height: 28, mr: 1 }} />
        <Typography variant="h6" component="div" sx={{ flexGrow: 1, fontWeight: 700 }}>
          Pingouin
        </Typography>
        <DarkModeToggle />
        <Tooltip title="Logout">
          <IconButton color="inherit" aria-label="Logout" onClick={onLogout}>
            <LogoutIcon />
          </IconButton>
        </Tooltip>
      </Toolbar>
    </AppBar>
  )
}
