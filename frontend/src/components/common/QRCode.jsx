import { Box, Typography, CircularProgress, Card, CardContent } from '@mui/material'
import { motion } from 'framer-motion'
import { QrCode as QrCodeIcon } from '@mui/icons-material'

export default function QRCodeDisplay({ qrCode, loading = false, onRefresh, error }) {
  if (loading) {
    return (
      <Card>
        <CardContent sx={{ textAlign: 'center', p: 4 }}>
          <CircularProgress sx={{ mb: 2 }} />
          <Typography color="text.secondary">Generating QR Code...</Typography>
        </CardContent>
      </Card>
    )
  }

  if (error) {
    return (
      <Card>
        <CardContent sx={{ textAlign: 'center', p: 4 }}>
          <QrCodeIcon sx={{ fontSize: 64, color: 'error.main', mb: 2 }} />
          <Typography color="error" gutterBottom>
            Failed to load QR Code
          </Typography>
          <Typography variant="body2" color="text.secondary">
            {error}
          </Typography>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card>
      <CardContent sx={{ textAlign: 'center', p: 3 }}>
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.3 }}
        >
          <Box
            sx={{
              p: 2,
              bgcolor: 'white',
              borderRadius: 2,
              display: 'inline-block',
              mb: 2,
            }}
          >
            {qrCode ? (
              <img
                src={qrCode}
                alt="WhatsApp QR Code"
                style={{ width: 200, height: 200 }}
              />
            ) : (
              <QrCodeIcon sx={{ fontSize: 200, color: 'grey.300' }} />
            )}
          </Box>
        </motion.div>
        <Typography variant="h6" gutterBottom>
          Connect WhatsApp
        </Typography>
        <Typography variant="body2" color="text.secondary">
          Open WhatsApp on your phone → Settings → Linked Devices → Link Device
        </Typography>
        <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1 }}>
          QR code refreshes every 30 seconds
        </Typography>
      </CardContent>
    </Card>
  )
}