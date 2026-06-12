import { Box, Skeleton, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Card, CardContent, List, ListItem, ListItemAvatar, ListItemText } from '@mui/material'

export function CardSkeleton() {
  return (
    <Card>
      <CardContent>
        <Skeleton variant="text" width="40%" height={24} />
        <Skeleton variant="text" width="60%" height={32} />
        <Skeleton variant="text" width="30%" height={20} />
      </CardContent>
    </Card>
  )
}

export function TableSkeleton({ rows = 5, columns = 4 }) {
  return (
    <TableContainer>
      <Table>
        <TableHead>
          <TableRow>
            {Array.from({ length: columns }).map((_, i) => (
              <TableCell key={i}><Skeleton variant="text" width={100} /></TableCell>
            ))}
          </TableRow>
        </TableHead>
        <TableBody>
          {Array.from({ length: rows }).map((_, i) => (
            <TableRow key={i}>
              {Array.from({ length: columns }).map((_, j) => (
                <TableCell key={j}><Skeleton variant="text" width={120} /></TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableContainer>
  )
}

export function ChatListSkeleton() {
  return (
    <List>
      {Array.from({ length: 8 }).map((_, i) => (
        <ListItem key={i} disablePadding>
          <ListItemAvatar>
            <Skeleton variant="circular" width={48} height={48} />
          </ListItemAvatar>
          <ListItemText
            primary={<Skeleton variant="text" width="50%" />}
            secondary={<Skeleton variant="text" width="70%" />}
          />
        </ListItem>
      ))}
    </List>
  )
}

export function MessageSkeleton() {
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, p: 2 }}>
      {Array.from({ length: 5 }).map((_, i) => (
        <Box
          key={i}
          sx={{
            display: 'flex',
            justifyContent: i % 2 === 0 ? 'flex-end' : 'flex-start',
          }}
        >
          <Skeleton
            variant="rounded"
            width={i % 2 === 0 ? '40%' : '60%'}
            height={40}
            sx={{ borderRadius: 2 }}
          />
        </Box>
      ))}
    </Box>
  )
}

export function FormSkeleton() {
  return (
    <Box sx={{ p: 3 }}>
      <Skeleton variant="text" width="30%" height={32} sx={{ mb: 2 }} />
      <Skeleton variant="rectangular" width="100%" height={56} sx={{ mb: 2, borderRadius: 1 }} />
      <Skeleton variant="text" width="30%" height={32} sx={{ mb: 2 }} />
      <Skeleton variant="rectangular" width="100%" height={56} sx={{ mb: 3, borderRadius: 1 }} />
      <Skeleton variant="rounded" width={120} height={40} sx={{ borderRadius: 1 }} />
    </Box>
  )
}

export function DetailSkeleton() {
  return (
    <Box>
      <Box sx={{ display: 'flex', gap: 3, mb: 4 }}>
        <Skeleton variant="rounded" width={200} height={200} sx={{ borderRadius: 3 }} />
        <Box sx={{ flex: 1 }}>
          <Skeleton variant="text" width="40%" height={36} sx={{ mb: 1 }} />
          <Skeleton variant="text" width="60%" height={24} sx={{ mb: 2 }} />
          <Skeleton variant="text" width="30%" height={20} />
        </Box>
      </Box>
    </Box>
  )
}