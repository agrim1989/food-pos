import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { Toaster } from 'react-hot-toast'
import { useAuthStore } from '@/store/authStore'
import Layout from '@/components/layout/Layout'
import LoginPage from '@/pages/LoginPage'
import DashboardPage from '@/pages/DashboardPage'
import ItemsPage from '@/pages/ItemsPage'
import ItemDetailPage from '@/pages/ItemDetailPage'
import ActivityFeedPage from '@/pages/ActivityFeedPage'
import UsersPage from '@/pages/UsersPage'
import OrganizationPage from '@/pages/OrganizationPage'
import TeamPage from '@/pages/TeamPage'
import AnalyticsPage from '@/pages/AnalyticsPage'
import SalesPage from '@/pages/SalesPage'

const qc = new QueryClient({
  defaultOptions: { queries: { retry: 1, staleTime: 30_000 } },
})

function Guard({ children }: { children: React.ReactNode }) {
  const { user, activeBranch } = useAuthStore()
  if (!user) return <Navigate to="/login" replace />
  if (!activeBranch) return <Navigate to="/login" replace />
  return <>{children}</>
}

function AdminOnly({ children }: { children: React.ReactNode }) {
  const { user } = useAuthStore()
  if (!user || user.role !== 'admin') {
    return <Navigate to="/" replace />
  }
  return <>{children}</>
}

function ManagerOrAdmin({ children }: { children: React.ReactNode }) {
  const { user } = useAuthStore()
  if (!user || (user.role !== 'admin' && user.role !== 'manager')) {
    return <Navigate to="/" replace />
  }
  return <>{children}</>
}

export default function App() {
  return (
    <QueryClientProvider client={qc}>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/" element={<Guard><Layout /></Guard>}>
            <Route index element={<DashboardPage />} />
            <Route path="items" element={<ItemsPage />} />
            <Route path="items/:itemId" element={<ItemDetailPage />} />
            <Route path="activity" element={<ActivityFeedPage />} />
            <Route path="team" element={<TeamPage />} />
            <Route
              path="analytics"
              element={
                <ManagerOrAdmin>
                  <AnalyticsPage />
                </ManagerOrAdmin>
              }
            />
            <Route path="sales" element={<SalesPage />} />
            <Route
              path="users"
              element={
                <AdminOnly>
                  <UsersPage />
                </AdminOnly>
              }
            />
            <Route
              path="organization"
              element={
                <AdminOnly>
                  <OrganizationPage />
                </AdminOnly>
              }
            />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
      <Toaster
        position="bottom-right"
        toastOptions={{
          style: {
            fontFamily: 'DM Sans, sans-serif',
            fontSize: '14px',
            borderRadius: '12px',
            border: '1px solid #E8E8E8',
          },
        }}
      />
    </QueryClientProvider>
  )
}
