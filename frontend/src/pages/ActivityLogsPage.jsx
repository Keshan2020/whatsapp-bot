import { useState, useEffect, useCallback } from 'react'
import {
  Box, Card, CardContent, Typography, Table, TableBody, TableCell,
  TableContainer, TableHead, TableRow, Chip, TextField, MenuItem,
  IconButton, Tooltip, TablePagination, InputAdornment,
} from '@mui/material'
import {
  Refresh as RefreshIcon, Search as SearchIcon,
  Error as ErrorIcon, Info as InfoIcon, Warning as WarningIcon,
} from '@mui/icons-material'
import { motion } from 'framer-motion'
import { getActivityLogs } from '../api/activityLogs'
import { formatDateTime } from '../utils/format'
import { TableSkeleton } from '../components/common/SkeletonLoader'
import PageHeader from '../components/common/PageHeader'

const severityColors = {
  info: 'info',
  warning: 'warning',
  error: 'error',
  debug: 'default',
}

const SeverityIcon = ({ severity }) => {
  if (severity === 'error') return <ErrorIcon fontSize="small" color="error" />
  if (severity === 'warning') return <WarningIcon fontSize="small" color="warning" />
  return <InfoIcon fontSize="small" color="info" />
}

const actionOptions = [
  '', 'create', 'read', 'update', 'delete', 'login', 'logout',
  'send', 'receive', 'assign', 'resolve', 'close', 'block', 'unblock', 'other',
]

const entityOptions = [
  '', 'user', 'contact', 'conversation', 'message', 'ticket',
  'broadcast', 'role', 'permission', 'ai_setting', 'whatsapp_session', 'system', 'file', 'other',
]

export default function ActivityLogsPage() {
  const [logs, setLogs] = useState([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [page, setPage] = useState(0)
  const [rowsPerPage, setRowsPerPage] = useState(50)
  const [filters, setFilters] = useState({
    action: '', entity_type: '', severity: '', search: '',
  })

  const fetchLogs = useCallback(async () => {
    setLoading(true)
    try {
      const params = { skip: page * rowsPerPage, limit: rowsPerPage }
      if (filters.action) params.action = filters.action
      if (filters.entity_type) params.entity_type = filters.entity_type
      if (filters.severity) params.severity = filters.severity
      if (filters.search) params.search = filters.search
      const response = await getActivityLogs(params)
      setLogs(response.data.items || [])
      setTotal(response.data.total || 0)
    } catch (error) {
      console.error('Failed to fetch activity logs:', error)
    } finally {
      setLoading(false)
    }
  }, [page, rowsPerPage, filters])

  useEffect(() => { fetchLogs() }, [fetchLogs])

  const handleChangePage = (_, newPage) => setPage(newPage)
  const handleChangeRowsPerPage = (event) => {
    setRowsPerPage(parseInt(event.target.value, 10))
    setPage(0)
  }

  return (
    <Box>
      <PageHeader
        title="Activity Logs"
        subtitle="Audit trail of all system activities"
        actions={[
          { label: 'Refresh', icon: <RefreshIcon />, onClick: fetchLogs },
        ]}
      />

      <Card sx={{ mb: 3 }}>
        <CardContent>
          <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap' }}>
            <TextField
              size="small" placeholder="Search logs..."
              value={filters.search}
              onChange={(e) => setFilters({ ...filters, search: e.target.value })}
              sx={{ minWidth: 250 }}
              InputProps={{
                startAdornment: <InputAdornment position="start"><SearchIcon /></InputAdornment>,
              }}
            />
            <TextField
              select size="small" label="Action" value={filters.action}
              onChange={(e) => setFilters({ ...filters, action: e.target.value })}
              sx={{ minWidth: 140 }}
            >
              {actionOptions.map((opt) => (
                <MenuItem key={opt} value={opt}>{opt || 'All Actions'}</MenuItem>
              ))}
            </TextField>
            <TextField
              select size="small" label="Entity" value={filters.entity_type}
              onChange={(e) => setFilters({ ...filters, entity_type: e.target.value })}
              sx={{ minWidth: 160 }}
            >
              {entityOptions.map((opt) => (
                <MenuItem key={opt} value={opt}>{opt || 'All Entities'}</MenuItem>
              ))}
            </TextField>
            <TextField
              select size="small" label="Severity" value={filters.severity}
              onChange={(e) => setFilters({ ...filters, severity: e.target.value })}
              sx={{ minWidth: 130 }}
            >
              <MenuItem value="">All Severities</MenuItem>
              <MenuItem value="info">Info</MenuItem>
              <MenuItem value="warning">Warning</MenuItem>
              <MenuItem value="error">Error</MenuItem>
            </TextField>
          </Box>
        </CardContent>
      </Card>

      <Card>
        <CardContent>
          {loading ? (
            <TableSkeleton rows={10} columns={5} />
          ) : (
            <>
              <TableContainer>
                <Table size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell>Time</TableCell>
                      <TableCell>User</TableCell>
                      <TableCell>Action</TableCell>
                      <TableCell>Entity</TableCell>
                      <TableCell>Description</TableCell>
                      <TableCell>Severity</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {logs.map((log, index) => (
                      <motion.tr
                        key={log.id}
                        initial={{ opacity: 0, x: -10 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: index * 0.02 }}
                        component={TableRow}
                      >
                        <TableCell sx={{ whiteSpace: 'nowrap', fontSize: '0.8rem' }}>
                          {formatDateTime(log.created_at)}
                        </TableCell>
                        <TableCell>
                          {log.user ? (
                            <Typography variant="body2">
                              {log.user.full_name || log.user.username}
                            </Typography>
                          ) : (
                            <Typography variant="body2" color="text.secondary">System</Typography>
                          )}
                        </TableCell>
                        <TableCell>
                          <Chip
                            label={log.action}
                            size="small"
                            variant="outlined"
                            color={log.action === 'delete' ? 'error' : log.action === 'create' ? 'success' : 'default'}
                          />
                        </TableCell>
                        <TableCell>
                          <Typography variant="body2">{log.entity_type}</Typography>
                          {log.entity_id && (
                            <Typography variant="caption" color="text.secondary">
                              ID: {log.entity_id}
                            </Typography>
                          )}
                        </TableCell>
                        <TableCell>
                          <Typography variant="body2" sx={{
                            maxWidth: 350, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                          }}>
                            {log.description || '-'}
                          </Typography>
                        </TableCell>
                        <TableCell>
                          <Chip
                            icon={<SeverityIcon severity={log.severity} />}
                            label={log.severity}
                            size="small"
                            color={severityColors[log.severity] || 'default'}
                          />
                        </TableCell>
                      </motion.tr>
                    ))}
                    {logs.length === 0 && (
                      <TableRow>
                        <TableCell colSpan={6} align="center">
                          <Typography color="text.secondary">No activity logs found</Typography>
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </TableContainer>
              <TablePagination
                component="div"
                count={total}
                page={page}
                onPageChange={handleChangePage}
                rowsPerPage={rowsPerPage}
                onRowsPerPageChange={handleChangeRowsPerPage}
                rowsPerPageOptions={[25, 50, 100, 200]}
              />
            </>
          )}
        </CardContent>
      </Card>
    </Box>
  )
}
