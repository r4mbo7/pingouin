import { useColorScheme } from '@mui/material/styles'
import DarkModeIcon from '@mui/icons-material/DarkMode'
import LightModeIcon from '@mui/icons-material/LightMode'
import IconButton from '@mui/material/IconButton'
import Tooltip from '@mui/material/Tooltip'

export default function DarkModeToggle() {
  const { mode, setMode, systemMode } = useColorScheme()

  if (!mode) return null

  // Resolve the visually effective mode: "system" defers to the OS preference.
  // Toggle to the opposite of what is actually displayed so every click
  // produces a visible change.
  const effectiveMode = mode === 'system' ? systemMode : mode
  const next = effectiveMode === 'dark' ? 'light' : 'dark'
  const label = `Switch to ${next} mode`
  const Icon = effectiveMode === 'dark' ? DarkModeIcon : LightModeIcon

  return (
    <Tooltip title={label}>
      <IconButton color="inherit" onClick={() => setMode(next)} aria-label={label}>
        <Icon />
      </IconButton>
    </Tooltip>
  )
}
