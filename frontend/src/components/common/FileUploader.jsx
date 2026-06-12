import { useState, useRef, useCallback } from 'react'
import { Box, Typography, LinearProgress, IconButton, Chip, Paper } from '@mui/material'
import { CloudUpload as UploadIcon, Close as CloseIcon, Image as ImageIcon, AudioFile as AudioIcon, Description as DocIcon } from '@mui/icons-material'

const FILE_ICONS = {
  image: <ImageIcon />,
  audio: <AudioIcon />,
  document: <DocIcon />,
}

const ACCEPT_MAP = {
  image: 'image/jpeg,image/png,image/gif,image/webp',
  audio: 'audio/mpeg,audio/ogg,audio/wav,audio/mp4,audio/aac',
  document: 'application/pdf,text/plain,text/csv,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  all: undefined,
}

export default function FileUploader({
  accept = 'all',
  maxSize = 10 * 1024 * 1024,
  multiple = false,
  onUpload,
  disabled = false,
  extraActions,
}) {
  const [dragOver, setDragOver] = useState(false)
  const [files, setFiles] = useState([])
  const [uploading, setUploading] = useState(false)
  const [progress, setProgress] = useState({})
  const inputRef = useRef(null)

  const handleDrop = useCallback((e) => {
    e.preventDefault()
    setDragOver(false)
    const dropped = Array.from(e.dataTransfer.files)
    addFiles(dropped)
  }, [])

  const addFiles = (newFiles) => {
    const valid = newFiles.filter((f) => f.size <= maxSize)
    const oversized = newFiles.filter((f) => f.size > maxSize)
    if (oversized.length > 0) {
      console.warn(`${oversized.length} file(s) exceed ${maxSize / 1024 / 1024}MB limit`)
    }
    setFiles((prev) => (multiple ? [...prev, ...valid] : valid.slice(0, 1)))
  }

  const removeFile = (index) => {
    setFiles((prev) => prev.filter((_, i) => i !== index))
  }

  const handleUpload = async () => {
    if (files.length === 0 || !onUpload) return
    setUploading(true)
    for (let i = 0; i < files.length; i++) {
      const file = files[i]
      setProgress((prev) => ({ ...prev, [i]: 0 }))
      try {
        await onUpload(file, (pct) => {
          setProgress((prev) => ({ ...prev, [i]: pct }))
        })
        setProgress((prev) => ({ ...prev, [i]: 100 }))
      } catch (err) {
        console.error(`Upload failed for ${file.name}:`, err)
        setProgress((prev) => ({ ...prev, [i]: -1 }))
      }
    }
    setUploading(false)
    if (!multiple) setFiles([])
  }

  const getFileType = (mime) => {
    if (mime.startsWith('image/')) return 'image'
    if (mime.startsWith('audio/')) return 'audio'
    return 'document'
  }

  const formatSize = (bytes) => {
    if (bytes < 1024) return `${bytes}B`
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)}KB`
    return `${(bytes / (1024 * 1024)).toFixed(1)}MB`
  }

  return (
    <Box>
      <Paper
        variant="outlined"
        onDragOver={(e) => { e.preventDefault(); setDragOver(true) }}
        onDragLeave={() => setDragOver(false)}
        onDrop={handleDrop}
        onClick={() => inputRef.current?.click()}
        sx={{
          p: 3,
          textAlign: 'center',
          cursor: disabled ? 'not-allowed' : 'pointer',
          borderStyle: 'dashed',
          borderColor: dragOver ? 'primary.main' : 'divider',
          bgcolor: dragOver ? 'action.hover' : 'background.paper',
          transition: 'all 0.2s',
          opacity: disabled ? 0.6 : 1,
        }}
      >
        <input
          ref={inputRef}
          type="file"
          hidden
          accept={ACCEPT_MAP[accept] || ACCEPT_MAP.all}
          multiple={multiple}
          disabled={disabled}
          onChange={(e) => { if (e.target.files.length) addFiles(Array.from(e.target.files)); e.target.value = '' }}
        />
        <UploadIcon sx={{ fontSize: 48, color: 'text.secondary', mb: 1 }} />
        <Typography variant="body1" color="text.secondary">
          Drag & drop files here, or click to browse
        </Typography>
        <Typography variant="caption" color="text.disabled">
          Max size: {maxSize / 1024 / 1024}MB
        </Typography>
      </Paper>

      {files.length > 0 && (
        <Box sx={{ mt: 2 }}>
          {files.map((file, i) => (
            <Box key={i} sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
              <Chip
                icon={FILE_ICONS[getFileType(file.type)] || <DocIcon />}
                label={`${file.name} (${formatSize(file.size)})`}
                variant="outlined"
                size="small"
                onDelete={uploading ? undefined : () => removeFile(i)}
              />
              {progress[i] !== undefined && progress[i] >= 0 && (
                <Box sx={{ flex: 1, maxWidth: 200 }}>
                  <LinearProgress
                    variant="determinate"
                    value={progress[i]}
                    color={progress[i] === 100 ? 'success' : 'primary'}
                  />
                </Box>
              )}
              {progress[i] === -1 && (
                <Typography variant="caption" color="error">Failed</Typography>
              )}
            </Box>
          ))}

          <Box sx={{ display: 'flex', gap: 1, mt: 1 }}>
            <IconButton
              size="small"
              color="primary"
              onClick={handleUpload}
              disabled={uploading || disabled}
            >
              <UploadIcon />
            </IconButton>
            {extraActions}
          </Box>
        </Box>
      )}
    </Box>
  )
}