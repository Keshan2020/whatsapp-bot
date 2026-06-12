import { useState, useEffect } from 'react'
import {
  Box, Card, CardContent, Typography, TextField, Button, Slider,
  Grid, MenuItem, Switch, FormControlLabel, Divider, Alert,
  CircularProgress, Chip, Select, FormControl, InputLabel,
  Avatar, List, ListItem, ListItemIcon, ListItemText, IconButton,
} from '@mui/material'
import {
  Save as SaveIcon, Refresh as RefreshIcon, SmartToy as SmartToyIcon,
  Speed as SpeedIcon, Thermostat as ThermostatIcon, TextFields as TextFieldsIcon,
  Schedule as ScheduleIcon, Folder as FolderIcon, HealthAndSafety as HealthIcon,
} from '@mui/icons-material'
import { motion } from 'framer-motion'
import { getAISettings, updateAISettings, getAISettingsAll, activateAISetting } from '../api/ai_settings'
import { useToast } from '../components/common/Toast'
import PageHeader from '../components/common/PageHeader'

export default function AISettingsPage() {
  const [settings, setSettings] = useState(null)
  const [allConfigs, setAllConfigs] = useState([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [formData, setFormData] = useState({
    system_prompt: '',
    model: 'gpt-3.5-turbo',
    temperature: 0.7,
    max_tokens: 500,
    enable_business_hours: false,
    business_hours_start: '09:00',
    business_hours_end: '18:00',
    working_directory: '',
  })
  const { showSuccess, showError } = useToast()

  const fetchSettings = async () => {
    setLoading(true)
    try {
      const [settingsRes, allRes] = await Promise.all([
        getAISettings(),
        getAISettingsAll(),
      ])
      setSettings(settingsRes.data)
      setAllConfigs(allRes.data || [])
      if (settingsRes.data) {
        setFormData({
          system_prompt: settingsRes.data.system_prompt || '',
          model: settingsRes.data.model || 'gpt-3.5-turbo',
          temperature: settingsRes.data.temperature ?? 0.7,
          max_tokens: settingsRes.data.max_tokens ?? 500,
          enable_business_hours: settingsRes.data.enable_business_hours || false,
          business_hours_start: settingsRes.data.business_hours_start || '09:00',
          business_hours_end: settingsRes.data.business_hours_end || '18:00',
          working_directory: settingsRes.data.working_directory || '',
        })
      }
    } catch (error) {
      showError('Failed to load AI settings')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchSettings()
  }, [])

  const handleChange = (field, value) => {
    setFormData({ ...formData, [field]: value })
  }

  const handleSave = async () => {
    setSaving(true)
    try {
      if (settings?.id) {
        await updateAISettings(settings.id, formData)
      } else {
        await updateAISettings(0, formData)
      }
      showSuccess('AI settings saved successfully')
      fetchSettings()
    } catch (error) {
      showError(error.response?.data?.detail || 'Failed to save settings')
    } finally {
      setSaving(false)
    }
  }

  const handleActivate = async (configId) => {
    try {
      await activateAISetting(configId)
      showSuccess('Configuration activated')
      fetchSettings()
    } catch (error) {
      showError('Failed to activate configuration')
    }
  }

  const modelOptions = [
    { value: 'gpt-4', label: 'GPT-4' },
    { value: 'gpt-4-turbo', label: 'GPT-4 Turbo' },
    { value: 'gpt-3.5-turbo', label: 'GPT-3.5 Turbo' },
    { value: 'gpt-3.5-turbo-16k', label: 'GPT-3.5 Turbo 16K' },
  ]

  if (loading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', p: 4 }}>
        <CircularProgress />
      </Box>
    )
  }

  return (
    <Box>
      <PageHeader
        title="AI Settings"
        subtitle="Configure AI chatbot behavior and responses"
        actions={[
          { label: 'Refresh', icon: <RefreshIcon />, onClick: fetchSettings },
        ]}
      />

      <Grid container spacing={3}>
        <Grid item xs={12} lg={8}>
          <Card>
            <CardContent>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 3 }}>
                <SmartToyIcon color="primary" />
                <Typography variant="h6">AI Configuration</Typography>
              </Box>

              <TextField
                label="System Prompt"
                multiline
                rows={6}
                fullWidth
                value={formData.system_prompt}
                onChange={(e) => handleChange('system_prompt', e.target.value)}
                placeholder="Define how the AI should behave and respond to messages..."
                sx={{ mb: 3 }}
                helperText="Instructions that define the AI's personality and behavior"
              />

              <Grid container spacing={3} sx={{ mb: 3 }}>
                <Grid item xs={12} sm={6}>
                  <FormControl fullWidth>
                    <InputLabel>Model</InputLabel>
                    <Select
                      value={formData.model}
                      onChange={(e) => handleChange('model', e.target.value)}
                      label="Model"
                    >
                      {modelOptions.map((opt) => (
                        <MenuItem key={opt.value} value={opt.value}>{opt.label}</MenuItem>
                      ))}
                    </Select>
                  </FormControl>
                </Grid>
                <Grid item xs={12} sm={6}>
                  <TextField
                    label="Max Tokens"
                    type="number"
                    fullWidth
                    value={formData.max_tokens}
                    onChange={(e) => handleChange('max_tokens', parseInt(e.target.value))}
                    inputProps={{ min: 50, max: 4000 }}
                  />
                </Grid>
              </Grid>

              <Box sx={{ mb: 3 }}>
                <Typography gutterBottom>
                  Temperature: {formData.temperature}
                </Typography>
                <Slider
                  value={formData.temperature}
                  onChange={(e, v) => handleChange('temperature', v)}
                  min={0}
                  max={2}
                  step={0.1}
                  marks={[
                    { value: 0, label: 'Precise' },
                    { value: 1, label: 'Balanced' },
                    { value: 2, label: 'Creative' },
                  ]}
                />
              </Box>

              <Divider sx={{ my: 3 }} />

              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 3 }}>
                <ScheduleIcon color="primary" />
                <Typography variant="h6">Business Hours</Typography>
              </Box>

              <FormControlLabel
                control={
                  <Switch
                    checked={formData.enable_business_hours}
                    onChange={(e) => handleChange('enable_business_hours', e.target.checked)}
                  />
                }
                label="Enable business hours"
                sx={{ mb: 2 }}
              />

              {formData.enable_business_hours && (
                <Grid container spacing={2}>
                  <Grid item xs={6}>
                    <TextField
                      label="Start Time"
                      type="time"
                      fullWidth
                      value={formData.business_hours_start}
                      onChange={(e) => handleChange('business_hours_start', e.target.value)}
                      InputLabelProps={{ shrink: true }}
                    />
                  </Grid>
                  <Grid item xs={6}>
                    <TextField
                      label="End Time"
                      type="time"
                      fullWidth
                      value={formData.business_hours_end}
                      onChange={(e) => handleChange('business_hours_end', e.target.value)}
                      InputLabelProps={{ shrink: true }}
                    />
                  </Grid>
                </Grid>
              )}

              <Divider sx={{ my: 3 }} />

              <TextField
                label="Working Directory"
                fullWidth
                value={formData.working_directory}
                onChange={(e) => handleChange('working_directory', e.target.value)}
                placeholder="/home/chatbot"
                helperText="Directory for AI to access files and data"
              />

              <Box sx={{ mt: 3, display: 'flex', justifyContent: 'flex-end' }}>
                <Button
                  variant="contained"
                  startIcon={saving ? <CircularProgress size={20} /> : <SaveIcon />}
                  onClick={handleSave}
                  disabled={saving}
                >
                  {saving ? 'Saving...' : 'Save Settings'}
                </Button>
              </Box>
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} lg={4}>
          <Card>
            <CardContent>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 3 }}>
                <HealthIcon color="primary" />
                <Typography variant="h6">AI Health Status</Typography>
              </Box>
              <Box sx={{ textAlign: 'center', py: 3 }}>
                <Avatar
                  sx={{
                    width: 64,
                    height: 64,
                    bgcolor: settings?.is_active ? 'success.light' : 'error.light',
                    mx: 'auto',
                    mb: 2,
                  }}
                >
                  <SmartToyIcon fontSize="large" />
                </Avatar>
                <Typography variant="h6">
                  {settings?.is_active ? 'AI Active' : 'AI Inactive'}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  {settings?.model || 'No model selected'}
                </Typography>
              </Box>
            </CardContent>
          </Card>

          <Card sx={{ mt: 3 }}>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                Saved Configurations
              </Typography>
              <List disablePadding>
                {allConfigs.map((config, index) => (
                  <motion.div
                    key={config.id}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: index * 0.1 }}
                  >
                    <ListItem
                      secondaryAction={
                        config.is_active ? (
                          <Chip label="Active" color="success" size="small" />
                        ) : (
                          <Button size="small" onClick={() => handleActivate(config.id)}>
                            Activate
                          </Button>
                        )
                      }
                    >
                      <ListItemText
                        primary={config.name || `Config ${config.id}`}
                        secondary={config.model}
                      />
                    </ListItem>
                  </motion.div>
                ))}
              </List>
            </CardContent>
          </Card>
        </Grid>
      </Grid>
    </Box>
  )
}