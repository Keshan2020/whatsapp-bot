import { Box, Typography, Button } from '@mui/material'
import { motion } from 'framer-motion'

export default function EmptyState({
  icon: Icon,
  title = 'No Data',
  description = 'There is nothing to display here yet.',
  actionLabel,
  onAction,
}) {
  return (
    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        py: 8,
        px: 3,
        textAlign: 'center',
      }}
    >
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
      >
        {Icon && (
          <Box
            sx={{
              p: 3,
              borderRadius: '50%',
              bgcolor: 'action.hover',
              mb: 3,
            }}
          >
            <Icon sx={{ fontSize: 64, color: 'text.secondary', opacity: 0.5 }} />
          </Box>
        )}
        <Typography variant="h6" gutterBottom>
          {title}
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 3, maxWidth: 400 }}>
          {description}
        </Typography>
        {actionLabel && onAction && (
          <Button variant="contained" onClick={onAction}>
            {actionLabel}
          </Button>
        )}
      </motion.div>
    </Box>
  )
}