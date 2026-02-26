import { useColorScheme } from '@mui/material/styles'
import DarkModeIcon from '@mui/icons-material/DarkMode'
import LightModeIcon from '@mui/icons-material/LightMode'
import SettingsBrightnessIcon from '@mui/icons-material/SettingsBrightness'
import IconButton from '@mui/material/IconButton'
import Tooltip from '@mui/material/Tooltip'

export default function DarkModeToggle() {
  const { mode, setMode } = useColorScheme()

  if (!mode) return null

  const next = mode === 'dark' ? 'light' : mode === 'light' ? 'system' : 'dark'
  const label = `Switch to ${next} mode`

  const Icon =
    mode === 'dark' ? DarkModeIcon
    : mode === 'light' ? LightModeIcon
    : SettingsBrightnessIcon

  return (
    <Tooltip title={label}>
      <IconButton color="inherit" onClick={() => setMode(next)} aria-label={label}>
        <Icon />
      </IconButton>
    </Tooltip>
  )
}
