import api from './axios'

export const uploadFile = async (file, { subfolder = 'general', onProgress } = {}) => {
  const formData = new FormData()
  formData.append('file', file)
  formData.append('subfolder', subfolder)

  const response = await api.post('/upload/', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
    onUploadProgress: (progressEvent) => {
      if (onProgress && progressEvent.total) {
        const percent = Math.round((progressEvent.loaded * 100) / progressEvent.total)
        onProgress(percent)
      }
    },
  })

  return response.data
}

export const uploadImage = async (file, { runOcr = false, runVision = false, ocrLanguage = 'eng+ind', visionPrompt, onProgress } = {}) => {
  const formData = new FormData()
  formData.append('file', file)
  formData.append('run_ocr', String(runOcr))
  formData.append('run_vision', String(runVision))
  formData.append('ocr_language', ocrLanguage)
  if (visionPrompt) formData.append('vision_prompt', visionPrompt)

  const response = await api.post('/upload/image', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
    onUploadProgress: onProgress ? (e) => { if (e.total) onProgress(Math.round((e.loaded * 100) / e.total)) } : undefined,
  })

  return response.data
}

export const uploadDocument = async (file, { runOcr = false, ocrLanguage = 'eng+ind', onProgress } = {}) => {
  const formData = new FormData()
  formData.append('file', file)
  formData.append('run_ocr', String(runOcr))
  formData.append('ocr_language', ocrLanguage)

  const response = await api.post('/upload/document', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
    onUploadProgress: onProgress ? (e) => { if (e.total) onProgress(Math.round((e.loaded * 100) / e.total)) } : undefined,
  })

  return response.data
}

export const uploadAudio = async (file, { transcribe = false, language, translate = false, onProgress } = {}) => {
  const formData = new FormData()
  formData.append('file', file)
  formData.append('transcribe', String(transcribe))
  formData.append('translate', String(translate))
  if (language) formData.append('language', language)

  const response = await api.post('/upload/audio', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
    onUploadProgress: onProgress ? (e) => { if (e.total) onProgress(Math.round((e.loaded * 100) / e.total)) } : undefined,
  })

  return response.data
}

export const uploadChatMedia = async (file, conversationId, { runOcr = false, runTranscription = false, runVision = false, onProgress } = {}) => {
  const formData = new FormData()
  formData.append('file', file)
  formData.append('conversation_id', String(conversationId))
  formData.append('run_ocr', String(runOcr))
  formData.append('run_transcription', String(runTranscription))
  formData.append('run_vision', String(runVision))

  const response = await api.post('/upload/chat-media', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
    onUploadProgress: onProgress ? (e) => { if (e.total) onProgress(Math.round((e.loaded * 100) / e.total)) } : undefined,
  })

  return response.data
}

export const runOcrOnImage = async (file, language = 'eng+ind', onProgress) => {
  const formData = new FormData()
  formData.append('file', file)
  formData.append('language', language)

  const response = await api.post('/upload/ocr', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
    onUploadProgress: onProgress ? (e) => { if (e.total) onProgress(Math.round((e.loaded * 100) / e.total)) } : undefined,
  })

  return response.data
}

export const transcribeAudio = async (file, { language, task = 'transcribe', onProgress } = {}) => {
  const formData = new FormData()
  formData.append('file', file)
  formData.append('task', task)
  if (language) formData.append('language', language)

  const response = await api.post('/upload/transcribe', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
    onUploadProgress: onProgress ? (e) => { if (e.total) onProgress(Math.round((e.loaded * 100) / e.total)) } : undefined,
  })

  return response.data
}

export const analyzeImageWithAI = async (file, prompt = 'Describe this image in detail.', onProgress) => {
  const formData = new FormData()
  formData.append('file', file)
  formData.append('prompt', prompt)

  const response = await api.post('/upload/vision', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
    onUploadProgress: onProgress ? (e) => { if (e.total) onProgress(Math.round((e.loaded * 100) / e.total)) } : undefined,
  })

  return response.data
}

export const getUpload = (id) => api.get(`/upload/${id}`)
export const deleteUpload = (id) => api.delete(`/upload/${id}`)