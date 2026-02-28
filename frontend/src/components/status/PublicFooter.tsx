import Box from '@mui/material/Box'
import Link from '@mui/material/Link'
import Typography from '@mui/material/Typography'

export default function PublicFooter() {
  return (
    <Box
      component="footer"
      sx={{
        mt: 6,
        py: 2,
        textAlign: 'center',
        borderTop: '1px solid',
        borderColor: 'divider',
      }}
    >
      <Typography variant="caption" color="text.secondary">
        Powered by{' '}
        <Link
          href="https://gitlab.com/cdlr75/pingouin"
          target="_blank"
          rel="noopener noreferrer"
          underline="hover"
        >
          Pingouin
        </Link>
      </Typography>
    </Box>
  )
}
