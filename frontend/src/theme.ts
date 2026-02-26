import { createTheme } from '@mui/material/styles'

const theme = createTheme({
  colorSchemes: {
    light: {
      palette: {
        primary: {
          main: '#1976d2',
        },
        secondary: {
          main: '#0288d1',
        },
        success: {
          main: '#4caf50',
        },
        error: {
          main: '#f44336',
        },
      },
    },
    dark: {
      palette: {
        primary: {
          main: '#1976d2',
        },
        secondary: {
          main: '#0288d1',
        },
        success: {
          main: '#4caf50',
        },
        error: {
          main: '#f44336',
        },
      },
    },
  },
  cssVariables: {
    colorSchemeSelector: 'class'
  },
  typography: {
    fontFamily: '"Inter", "Roboto", "Helvetica", "Arial", sans-serif',
  },
})

export default theme
