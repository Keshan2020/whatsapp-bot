import { Chip } from '@mui/material'
import { Wifi, WifiOff, Sync } from '@mui/icons-material'

const statusConfig = {
  connected: { color: 'success', icon: <Wifi />, label: 'Connected' },
  disconnected: { color: 'error', icon: <WifiOff />, label: 'Disconnected' },
  connecting: { color: 'warning', icon: <Sync className="spin" />, label: 'Connecting' },
  authenticating: { color: 'info', icon: <Sync className="spin" />, label: 'Authenticating' },
  loading: { color: 'default', icon: <Sync className="spin" />, label: 'Loading' },
}

export default function StatusBadge({ status = 'disconnected', showIcon = true, size = 'small' }) {
  const config = statusConfig[status] || statusConfig.disconnected

  return (
    <Chip
      icon={showIcon ? config.icon : undefined}
      label={config.label}
      color={config.color}
      size={size}
      variant="outlined"
      sx={{
        '& .MuiChip-icon': {
          animation: config.icon?.props?.className?.includes('spin') ? 'spin 1s linear infinite' : 'none',
        },
        '@keyframes spin': {
          '0%': { transform: 'rotate(0deg)' },
          '100%': { transform: 'rotate(360deg)' },
        },
      }}
    />
  )
}

export function ConnectionStatus({ status }) {
  const config = statusConfig[status] || statusConfig.disconnected

  return (
    <Chip
      icon={config.icon}
      label={config.label}
      color={config.color}
      variant="filled"
      sx={{
        '& .MuiChip-icon': {
          animation: config.icon?.props?.className?.includes('spin') ? 'spin 1s linear infinite' : 'none',
        },
        '@keyframes spin': {
          '0%': { transform: 'rotate(0deg)' },
          '100%': { transform: 'rotate(360deg)' },
        },
      }}
    />
  )
}