import { Box, Typography, keyframes } from '@mui/material'

const bounce = keyframes`
  0%, 80%, 100% { transform: translateY(0); }
  40% { transform: translateY(-4px); }
`

export default function TypingIndicator({ name = 'Someone' }) {
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, px: 1, py: 0.5 }}>
      <Box sx={{ display: 'flex', gap: 0.3 }}>
        <Box sx={{ width: 6, height: 6, borderRadius: '50%', bgcolor: 'text.disabled', animation: `${bounce} 1.4s infinite` }} />
        <Box sx={{ width: 6, height: 6, borderRadius: '50%', bgcolor: 'text.disabled', animation: `${bounce} 1.4s infinite 0.2s` }} />
        <Box sx={{ width: 6, height: 6, borderRadius: '50%', bgcolor: 'text.disabled', animation: `${bounce} 1.4s infinite 0.4s` }} />
      </Box>
      <Typography variant="caption" color="text.secondary" sx={{ fontStyle: 'italic' }}>
        {name} is typing...
      </Typography>
    </Box>
  )
}