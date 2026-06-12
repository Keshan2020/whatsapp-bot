import { create } from 'zustand'
import { Snackbar, Alert, Slide } from '@mui/material'

function SlideTransition(props) {
  return <Slide {...props} direction="up" />
}

const useToastStore = create((set) => ({
  toast: null,
  showToast: (message, severity = 'info') => {
    set({ toast: { message, severity, open: true } })
  },
  showSuccess: (message) => set({ toast: { message, severity: 'success', open: true } }),
  showError: (message) => set({ toast: { message, severity: 'error', open: true } }),
  showWarning: (message) => set({ toast: { message, severity: 'warning', open: true } }),
  showInfo: (message) => set({ toast: { message, severity: 'info', open: true } }),
  hideToast: () => set((state) => ({ toast: { ...state.toast, open: false } })),
}))

export default function Toast() {
  const { toast, hideToast } = useToastStore()

  if (!toast) return null

  return (
    <Snackbar
      open={toast.open}
      autoHideDuration={4000}
      onClose={hideToast}
      anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
      TransitionComponent={SlideTransition}
    >
      <Alert
        onClose={hideToast}
        severity={toast.severity}
        variant="filled"
        sx={{ width: '100%', borderRadius: 2 }}
      >
        {toast.message}
      </Alert>
    </Snackbar>
  )
}

export const useToast = () => {
  const { showSuccess, showError, showWarning, showInfo } = useToastStore()
  return { showSuccess, showError, showWarning, showInfo }
}