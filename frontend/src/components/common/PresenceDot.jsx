import { Box, Tooltip } from '@mui/material'

export default function PresenceDot({ status = 'offline', size = 10 }) {
  const colors = {
    online: '#44b700',
    away: '#ffa726',
    offline: '#bdbdbd',
    busy: '#ef5350',
  }

  return (
    <Tooltip title={status.charAt(0).toUpperCase() + status.slice(1)}>
      <Box
        sx={{
          width: size,
          height: size,
          borderRadius: '50%',
          bgcolor: colors[status] || colors.offline,
          border: '2px solid',
          borderColor: 'background.paper',
          flexShrink: 0,
        }}
      />
    </Tooltip>
  )
}