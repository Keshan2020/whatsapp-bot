import { useEffect, useMemo } from 'react'
import { Routes, Route, Navigate } from 'react-router-dom'
import { ThemeProvider, CssBaseline } from '@mui/material'
import useAuthStore from './store/authStore'
import useUIStore from './store/uiStore'
import getTheme from './theme/theme'
import Layout from './components/layout/Layout'
import LoginPage from './pages/LoginPage'
import RegisterPage from './pages/RegisterPage'
import DashboardPage from './pages/DashboardPage'
import ChatsPage from './pages/ChatsPage'
import ConversationsPage from './pages/ConversationsPage'
import ContactsPage from './pages/ContactsPage'
import TicketsPage from './pages/TicketsPage'
import BroadcastPage from './pages/BroadcastPage'
import SettingsPage from './pages/SettingsPage'
import AnalyticsPage from './pages/AnalyticsPage'
import NotificationsPage from './pages/NotificationsPage'
import UsersPage from './pages/UsersPage'
import AISettingsPage from './pages/AISettingsPage'
import RolesPage from './pages/RolesPage'
import ActivityLogsPage from './pages/ActivityLogsPage'
import Toast from './components/common/Toast'
import ErrorBoundary from './components/common/ErrorBoundary'
import useWebSocket from './hooks/useWebSocket'

function PrivateRoute({ children }) {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated)
  return isAuthenticated ? children : <Navigate to="/login" replace />
}

function PublicRoute({ children }) {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated)
  return isAuthenticated ? <Navigate to="/" replace /> : children
}

export default function App() {
  const darkMode = useUIStore((s) => s.darkMode)
  const fetchUser = useAuthStore((s) => s.fetchUser)
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated)
  const user = useAuthStore((s) => s.user)

  const theme = useMemo(() => getTheme(darkMode ? 'dark' : 'light'), [darkMode])

  useEffect(() => {
    if (isAuthenticated) {
      fetchUser()
    }
  }, [])

  useWebSocket()

  const isAdmin = user?.role === 'admin'
  const isManager = user?.role === 'admin' || user?.role === 'manager'

  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <ErrorBoundary>
        <Toast />
        <Routes>
          <Route
            path="/login"
            element={
              <PublicRoute>
                <LoginPage />
              </PublicRoute>
            }
          />
          <Route
            path="/register"
            element={
              <PublicRoute>
                <RegisterPage />
              </PublicRoute>
            }
          />
          <Route
            path="/"
            element={
              <PrivateRoute>
                <Layout />
              </PrivateRoute>
            }
          >
            <Route index element={<DashboardPage />} />
            <Route path="chats" element={<ChatsPage />} />
            <Route path="chats/:id" element={<ChatsPage />} />
            <Route path="conversations" element={<ConversationsPage />} />
            <Route path="conversations/:id" element={<ConversationsPage />} />
            <Route path="contacts" element={<ContactsPage />} />
            <Route path="tickets" element={<TicketsPage />} />
            <Route path="broadcast" element={<BroadcastPage />} />
            <Route path="analytics" element={<AnalyticsPage />} />
            <Route path="notifications" element={<NotificationsPage />} />
            {isAdmin && <Route path="users" element={<UsersPage />} />}
            {isAdmin && <Route path="roles" element={<RolesPage />} />}
            {isAdmin && <Route path="activity-logs" element={<ActivityLogsPage />} />}
            <Route path="settings" element={<SettingsPage />} />
            <Route path="ai-settings" element={<AISettingsPage />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </ErrorBoundary>
    </ThemeProvider>
  )
}