import { createBrowserRouter, Navigate } from 'react-router-dom'
import LoginPage from './pages/LoginPage'
import DashboardPage from './pages/DashboardPage'
import AppsPage from './pages/AppsPage'
import StatusPage from './pages/StatusPage'
import PublicPage from './pages/PublicPage'
import PublicAppPage from './pages/PublicAppPage'
import ProtectedRoute from './components/layout/ProtectedRoute'

const router = createBrowserRouter([
  {
    path: '/login',
    element: <LoginPage />,
  },
  {
    path: '/public',
    element: <PublicPage />,
  },
  {
    path: '/public/status/:appId',
    element: <PublicAppPage />,
  },
  {
    path: '/dashboard',
    element: (
      <ProtectedRoute>
        <DashboardPage />
      </ProtectedRoute>
    ),
  },
  {
    path: '/apps',
    element: (
      <ProtectedRoute>
        <AppsPage />
      </ProtectedRoute>
    ),
  },
  {
    path: '/status',
    element: (
      <ProtectedRoute>
        <StatusPage />
      </ProtectedRoute>
    ),
  },
  {
    path: '/',
    element: <Navigate to="/dashboard" replace />,
  },
  {
    path: '*',
    element: <Navigate to="/dashboard" replace />,
  },
])

export default router
