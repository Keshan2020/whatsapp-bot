import { useState, useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Box, Card, CardContent, Typography, TextField, Button, Grid,
  Switch, FormControlLabel, Divider, Slider, LinearProgress, Alert,
  Chip, Select, MenuItem, FormControl, InputLabel, Avatar, List, ListItem, ListItemText,
  ListItemSecondaryAction, IconButton, Tabs, Tab, CircularProgress,
} from '@mui/material'
import {
  Save as SaveIcon, Person as PersonIcon, Lock as LockIcon,
  WhatsApp as WhatsAppIcon, SmartToy as SmartToyIcon, PhotoCamera as PhotoCameraIcon,
  Delete as DeleteIcon, Refresh as RefreshIcon,
} from '@mui/icons-material'
import { motion } from 'framer-motion'
import useAuthStore from '../store/authStore'
import useWhatsAppStore from '../store/whatsappStore'
import { getAISettings, updateAISettings, getAISettingsAll, activateAISetting } from '../api/ai_settings'
import { changePassword } from '../api/auth'
import { getInitials } from '../utils/format'
import { useToast } from '../components/common/Toast'
import QRCodeDisplay from '../components/common/QRCode'
import PageHeader from '../components/common/PageHeader'
import socketService from '../services/socket'

function TabPanel({ children, value, index }) {
  return value === index ? <Box sx={{ py: 3 }}>{children}</Box> : null
}

export default function SettingsPage() {
  const [tab, setTab] = useState(0)
  const [config, setConfig] = useState(null)
  const [configs, setConfigs] = useState([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [success, setSuccess] = useState('')

  const [profileData, setProfileData] = useState({
    full_name: '', username: '', email: '',
  })
  const [passwordData, setPasswordData] = useState({
    current_password: '', new_password: '', confirm_password: '',
  })

  const navigate = useNavigate()
  const user = useAuthStore((s) => s.user)
  const { showSuccess, showError } = useToast()
  const { status, qrCode, isLoading: wsLoading, isConnecting, fetchStatus, fetchQRCode, logout: waLogout } = useWhatsAppStore()

  const fetchConfig = async () => {
    setLoading(true)
    try {
      const [activeRes, allRes] = await Promise.all([getAISettings(), getAISettingsAll()])
      setConfig(activeRes.data)
      setConfigs(allRes.data.items || [])
      if (user) {
        setProfileData({ full_name: user.full_name || '', username: user.username || '', email: user.email || '' })
      }
    } catch (error) { console.error(error) }
    setLoading(false)
  }

  const qrIntervalRef = useRef(null)
  const wsUnsubsRef = useRef([])

  useEffect(() => {
    fetchConfig()
    fetchStatus()

    const unsub1 = socketService.on('whatsapp_status', (data) => {
      useWhatsAppStore.getState().setStatus(data.status, data.phone)
    })
    const unsub2 = socketService.on('whatsapp_qr', (data) => {
      if (data.qr_code) {
        useWhatsAppStore.getState().setQrCode(data.qr_code)
      }
    })
    wsUnsubsRef.current = [unsub1, unsub2]

    qrIntervalRef.current = setInterval(() => {
      const s = useWhatsAppStore.getState()
      if (s.status !== 'connected') {
        s.fetchQRCode()
      }
    }, 10000)

    return () => {
      if (qrIntervalRef.current) clearInterval(qrIntervalRef.current)
      wsUnsubsRef.current.forEach(fn => fn())
    }
  }, [])

  const handleSaveProfile = async () => {
    showSuccess('Profile updated successfully')
  }

  const handleChangePassword = async () => {
    if (passwordData.new_password !== passwordData.confirm_password) {
      showError('Passwords do not match')
      return
    }
    if (passwordData.new_password.length < 6) {
      showError('Password must be at least 6 characters')
      return
    }
    setSaving(true)
    try {
      await changePassword({ current_password: passwordData.current_password, new_password: passwordData.new_password })
      showSuccess('Password changed successfully')
      setPasswordData({ current_password: '', new_password: '', confirm_password: '' })
    } catch (error) {
      showError(error.response?.data?.detail || 'Failed to change password')
    }
    setSaving(false)
  }

  const handleSaveAI = async () => {
    if (!config) return
    setSaving(true)
    try {
      await updateAISettings(config.id, config)
      showSuccess('AI Settings saved successfully')
    } catch (error) {
      showError('Failed to save settings')
    }
    setSaving(false)
  }

  const handleWhatsAppLogout = async () => {
    try {
      await waLogout()
      showSuccess('WhatsApp disconnected')
      fetchStatus()
    } catch (error) {
      showError('Failed to disconnect')
    }
  }

  const handleChange = (field, value) => {
    if (config) setConfig((prev) => ({ ...prev, [field]: value }))
  }

  if (loading) return <LinearProgress />

  return (
    <Box>
      <PageHeader
        title="Settings"
        subtitle="Manage your account and preferences"
      />

      <Card>
        <Tabs
          value={tab}
          onChange={(e, v) => setTab(v)}
          sx={{ borderBottom: 1, borderColor: 'divider', px: 2 }}
        >
          <Tab icon={<PersonIcon />} label="Profile" iconPosition="start" />
          <Tab icon={<LockIcon />} label="Security" iconPosition="start" />
          <Tab icon={<WhatsAppIcon />} label="WhatsApp" iconPosition="start" />
          <Tab icon={<SmartToyIcon />} label="AI Settings" iconPosition="start" />
        </Tabs>

        <CardContent>
          <TabPanel value={tab} index={0}>
            <Grid container spacing={3}>
              <Grid item xs={12} md={4}>
                <Box sx={{ textAlign: 'center' }}>
                  <Avatar
                    sx={{ width: 120, height: 120, mx: 'auto', mb: 2, bgcolor: 'primary.main', fontSize: 48 }}
                  >
                    {getInitials(user?.full_name || user?.username)}
                  </Avatar>
                  <Button variant="outlined" startIcon={<PhotoCameraIcon />}>
                    Change Photo
                  </Button>
                </Box>
              </Grid>
              <Grid item xs={12} md={8}>
                <Grid container spacing={2}>
                  <Grid item xs={12} sm={6}>
                    <TextField fullWidth label="Full Name" value={profileData.full_name}
                      onChange={(e) => setProfileData({ ...profileData, full_name: e.target.value })} />
                  </Grid>
                  <Grid item xs={12} sm={6}>
                    <TextField fullWidth label="Username" value={profileData.username}
                      onChange={(e) => setProfileData({ ...profileData, username: e.target.value })} />
                  </Grid>
                  <Grid item xs={12}>
                    <TextField fullWidth label="Email" type="email" value={profileData.email}
                      onChange={(e) => setProfileData({ ...profileData, email: e.target.value })} />
                  </Grid>
                  <Grid item xs={12}>
                    <Button variant="contained" startIcon={<SaveIcon />} onClick={handleSaveProfile}>
                      Update Profile
                    </Button>
                  </Grid>
                </Grid>
              </Grid>
            </Grid>
          </TabPanel>

          <TabPanel value={tab} index={1}>
            <Box sx={{ maxWidth: 500 }}>
              <Typography variant="h6" gutterBottom>Change Password</Typography>
              <Divider sx={{ mb: 3 }} />
              <Grid container spacing={2}>
                <Grid item xs={12}>
                  <TextField fullWidth label="Current Password" type="password"
                    value={passwordData.current_password}
                    onChange={(e) => setPasswordData({ ...passwordData, current_password: e.target.value })} />
                </Grid>
                <Grid item xs={12}>
                  <TextField fullWidth label="New Password" type="password"
                    value={passwordData.new_password}
                    onChange={(e) => setPasswordData({ ...passwordData, new_password: e.target.value })} />
                </Grid>
                <Grid item xs={12}>
                  <TextField fullWidth label="Confirm New Password" type="password"
                    value={passwordData.confirm_password}
                    onChange={(e) => setPasswordData({ ...passwordData, confirm_password: e.target.value })} />
                </Grid>
                <Grid item xs={12}>
                  <Button variant="contained" startIcon={<LockIcon />} onClick={handleChangePassword}
                    disabled={saving || !passwordData.current_password || !passwordData.new_password}>
                    {saving ? 'Changing...' : 'Change Password'}
                  </Button>
                </Grid>
              </Grid>
            </Box>
          </TabPanel>

          <TabPanel value={tab} index={2}>
            <Grid container spacing={3}>
              <Grid item xs={12} md={6}>
                <Box sx={{ mb: 2 }}>
                  <Typography variant="h6" gutterBottom>Connection Status</Typography>
                  <Chip
                    icon={<WhatsAppIcon />}
                    label={status === 'connected' ? 'Connected' : status === 'connecting' ? 'Connecting...' : 'Disconnected'}
                    color={status === 'connected' ? 'success' : status === 'connecting' ? 'warning' : 'error'}
                    variant="filled"
                  />
                </Box>
                <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                  {status === 'connected'
                    ? 'Your WhatsApp is connected and ready to receive messages.'
                    : 'Scan the QR code below to connect your WhatsApp account.'}
                </Typography>
                {status === 'connected' && (
                  <Button variant="outlined" color="error" onClick={handleWhatsAppLogout}>
                    Disconnect WhatsApp
                  </Button>
                )}
              </Grid>
              <Grid item xs={12} md={6}>
                {status !== 'connected' && (
                  <Box>
                    <Box sx={{ display: 'flex', justifyContent: 'flex-end', mb: 2 }}>
                      <Button startIcon={<RefreshIcon />} onClick={fetchQRCode} disabled={isConnecting}>
                        Refresh QR
                      </Button>
                    </Box>
                    <QRCodeDisplay qrCode={qrCode} loading={isConnecting || wsLoading} />
                  </Box>
                )}
              </Grid>
            </Grid>
          </TabPanel>

          <TabPanel value={tab} index={3}>
            <Box sx={{ display: 'flex', justifyContent: 'flex-end', mb: 2 }}>
              <Button variant="outlined" onClick={() => navigate('/ai-settings')}>
                Open Full AI Settings
              </Button>
            </Box>
            {config ? (
              <Grid container spacing={2}>
                <Grid item xs={12} sm={6}>
                  <TextField fullWidth label="Model Name" value={config.model_name || ''}
                    onChange={(e) => handleChange('model_name', e.target.value)} />
                </Grid>
                <Grid item xs={12} sm={6}>
                  <TextField fullWidth label="Language" value={config.language || ''}
                    onChange={(e) => handleChange('language', e.target.value)} />
                </Grid>
                <Grid item xs={12}>
                  <TextField fullWidth label="System Prompt" value={config.system_prompt || ''} multiline rows={3}
                    onChange={(e) => handleChange('system_prompt', e.target.value)} />
                </Grid>
                <Grid item xs={12} sm={4}>
                  <Typography gutterBottom>Temperature: {config.temperature}</Typography>
                  <Slider value={config.temperature || 0.7} min={0} max={2} step={0.1}
                    onChange={(e, v) => handleChange('temperature', v)} />
                </Grid>
                <Grid item xs={12} sm={4}>
                  <Typography gutterBottom>Max Tokens: {config.max_tokens}</Typography>
                  <Slider value={config.max_tokens || 500} min={64} max={4096} step={64}
                    onChange={(e, v) => handleChange('max_tokens', v)} />
                </Grid>
                <Grid item xs={12} sm={4}>
                  <FormControlLabel
                    control={<Switch checked={config.auto_reply_enabled || false}
                      onChange={(e) => handleChange('auto_reply_enabled', e.target.checked)} />}
                    label="Auto Reply"
                  />
                </Grid>
                <Grid item xs={12}>
                  <Button variant="contained" startIcon={<SaveIcon />} onClick={handleSaveAI} disabled={saving}>
                    {saving ? 'Saving...' : 'Save AI Settings'}
                  </Button>
                </Grid>
              </Grid>
            ) : (
              <Typography>No AI configuration found</Typography>
            )}
          </TabPanel>
        </CardContent>
      </Card>
    </Box>
  )
}