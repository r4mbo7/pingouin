import { useState, useCallback } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { login as apiLogin } from '../api/auth'

const TOKEN_KEY = 'pingouin_token'

export function useAuth() {
  const queryClient = useQueryClient()
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(
    () => !!localStorage.getItem(TOKEN_KEY)
  )
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  const login = useCallback(async (username: string, password: string) => {
    setLoading(true)
    setError(null)
    try {
      const token = await apiLogin(username, password)
      localStorage.setItem(TOKEN_KEY, token)
      setIsAuthenticated(true)
      return true
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } catch (err: any) {
      const msg = err.response?.data?.error ?? 'Login failed'
      setError(msg)
      return false
    } finally {
      setLoading(false)
    }
  }, [])

  const logout = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY)
    setIsAuthenticated(false)
    queryClient.clear()
  }, [queryClient])

  return { isAuthenticated, login, logout, error, loading }
}
