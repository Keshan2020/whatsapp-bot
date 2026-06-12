import { createTheme } from '@mui/material/styles'

const getTheme = (mode) => createTheme({
  palette: {
    mode,
    primary: {
      main: '#25D366',
      light: '#6AE09C',
      dark: '#128C7E',
      contrastText: '#fff',
    },
    secondary: {
      main: '#00A884',
      light: '#34B7F1',
      dark: '#005D4B',
    },
    background: mode === 'dark' ? {
      default: '#111B21',
      paper: '#1F2C33',
    } : {
      default: '#F0F2F5',
      paper: '#FFFFFF',
    },
    text: mode === 'dark' ? {
      primary: '#E9EDEF',
      secondary: '#8696A0',
    } : {
      primary: '#111B21',
      secondary: '#667781',
    },
    divider: mode === 'dark' ? '#313D45' : '#E9EDEF',
  },
  typography: {
    fontFamily: '"Inter", "Roboto", "Helvetica", "Arial", sans-serif',
    h4: { fontWeight: 700 },
    h5: { fontWeight: 600 },
    h6: { fontWeight: 600 },
    subtitle1: { fontWeight: 500 },
  },
  shape: {
    borderRadius: 12,
  },
  components: {
    MuiButton: {
      styleOverrides: {
        root: {
          textTransform: 'none',
          fontWeight: 600,
          borderRadius: 8,
        },
      },
    },
    MuiCard: {
      styleOverrides: {
        root: {
          borderRadius: 16,
          boxShadow: mode === 'dark'
            ? '0 1px 3px rgba(0,0,0,0.3)'
            : '0 1px 3px rgba(0,0,0,0.08)',
        },
      },
    },
    MuiDrawer: {
      styleOverrides: {
        paper: {
          borderRight: 'none',
        },
      },
    },
    MuiChip: {
      styleOverrides: {
        root: {
          borderRadius: 8,
        },
      },
    },
  },
})

export default getTheme
