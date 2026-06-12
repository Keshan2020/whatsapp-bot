import { useState } from 'react'
import { Box, Typography, IconButton, Dialog, DialogContent, CircularProgress } from '@mui/material'
import {
  Image as ImageIcon, AudioFile as AudioIcon, Description as DocIcon,
  Download as DownloadIcon, Close as CloseIcon,
} from '@mui/icons-material'

export default function MediaPreview({ fileUrl, mimeType, fileName, fileSize, ocrText, transcription, visionDescription }) {
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const baseUrl = import.meta.env.VITE_API_URL || ''

  const fullUrl = fileUrl.startsWith('http') ? fileUrl : `${baseUrl}${fileUrl}`
  const isImage = mimeType?.startsWith('image/')
  const isAudio = mimeType?.startsWith('audio/')
  const isDocument = mimeType?.startsWith('application/') || mimeType?.startsWith('text/')
  const isVideo = mimeType?.startsWith('video/')

  const formatSize = (bytes) => {
    if (!bytes) return ''
    if (bytes < 1024) return `${bytes}B`
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)}KB`
    return `${(bytes / (1024 * 1024)).toFixed(1)}MB`
  }

  return (
    <>
      <Box
        onClick={() => isImage && setOpen(true)}
        sx={{
          maxWidth: 300,
          cursor: isImage ? 'pointer' : 'default',
          borderRadius: 1,
          overflow: 'hidden',
          border: 1,
          borderColor: 'divider',
        }}
      >
        {isImage && (
          <Box
            component="img"
            src={fullUrl}
            alt={fileName || 'Image'}
            sx={{ width: '100%', maxHeight: 200, objectFit: 'cover', display: 'block' }}
            onLoadStart={() => setLoading(true)}
            onLoad={() => setLoading(false)}
          />
        )}
        {loading && isImage && (
          <Box sx={{ display: 'flex', justifyContent: 'center', p: 2 }}>
            <CircularProgress size={24} />
          </Box>
        )}

        {isAudio && (
          <Box sx={{ p: 1 }}>
            <audio controls style={{ width: '100%', maxWidth: 280 }} src={fullUrl}>
              Your browser does not support the audio element.
            </audio>
          </Box>
        )}

        {isVideo && (
          <Box sx={{ p: 1 }}>
            <video controls style={{ width: '100%', maxWidth: 280, maxHeight: 200 }} src={fullUrl}>
              Your browser does not support the video element.
            </video>
          </Box>
        )}

        {isDocument && (
          <Box sx={{ p: 1.5, display: 'flex', alignItems: 'center', gap: 1 }}>
            <DocIcon color="primary" />
            <Box sx={{ flex: 1, minWidth: 0 }}>
              <Typography variant="body2" noWrap>{fileName || 'Document'}</Typography>
              {fileSize && <Typography variant="caption" color="text.secondary">{formatSize(fileSize)}</Typography>}
            </Box>
            <IconButton size="small" href={fullUrl} target="_blank" download={fileName}>
              <DownloadIcon fontSize="small" />
            </IconButton>
          </Box>
        )}

        {(!isImage && !isAudio && !isVideo && !isDocument) && (
          <Box sx={{ p: 1.5, display: 'flex', alignItems: 'center', gap: 1 }}>
            <Description as={DocIcon} color="primary" />
            <Typography variant="body2" noWrap sx={{ flex: 1 }}>{fileName || 'File'}</Typography>
            <IconButton size="small" href={fullUrl} target="_blank">
              <DownloadIcon fontSize="small" />
            </IconButton>
          </Box>
        )}
      </Box>

      {(ocrText || visionDescription || transcription) && (
        <Box sx={{ mt: 0.5, maxWidth: 300 }}>
          {ocrText && (
            <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
              OCR: {ocrText.substring(0, 100)}{ocrText.length > 100 ? '...' : ''}
            </Typography>
          )}
          {visionDescription && (
            <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
              AI: {visionDescription.substring(0, 100)}{visionDescription.length > 100 ? '...' : ''}
            </Typography>
          )}
          {transcription && (
            <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
              Transcript: {transcription.substring(0, 100)}{transcription.length > 100 ? '...' : ''}
            </Typography>
          )}
        </Box>
      )}

      <Dialog open={open} onClose={() => setOpen(false)} maxWidth="lg">
        <DialogContent sx={{ p: 0, position: 'relative' }}>
          <IconButton
            onClick={() => setOpen(false)}
            sx={{ position: 'absolute', top: 8, right: 8, bgcolor: 'rgba(0,0,0,0.5)', color: 'white' }}
          >
            <CloseIcon />
          </IconButton>
          <Box component="img" src={fullUrl} sx={{ maxWidth: '90vw', maxHeight: '90vh' }} />
        </DialogContent>
      </Dialog>
    </>
  )
}