import { renderHook, act } from '@testing-library/react'
import { describe, it, expect, beforeEach } from 'vitest'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { createElement } from 'react'
import { useAuth } from '../../src/hooks/useAuth'

function makeWrapper() {
  const qc = new QueryClient()
  return ({ children }: { children: React.ReactNode }) =>
    createElement(QueryClientProvider, { client: qc }, children)
}

describe('useAuth', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it('starts unauthenticated when no token in localStorage', () => {
    const { result } = renderHook(() => useAuth(), { wrapper: makeWrapper() })
    expect(result.current.isAuthenticated).toBe(false)
  })

  it('starts authenticated when token exists in localStorage', () => {
    localStorage.setItem('pingouin_token', 'existing-token')
    const { result } = renderHook(() => useAuth(), { wrapper: makeWrapper() })
    expect(result.current.isAuthenticated).toBe(true)
  })

  it('stores token in localStorage after successful login', async () => {
    const { result } = renderHook(() => useAuth(), { wrapper: makeWrapper() })
    await act(async () => {
      await result.current.login('admin', 'admin')
    })
    expect(localStorage.getItem('pingouin_token')).toBe('test-token')
    expect(result.current.isAuthenticated).toBe(true)
  })

  it('sets error on failed login', async () => {
    const { result } = renderHook(() => useAuth(), { wrapper: makeWrapper() })
    await act(async () => {
      await result.current.login('admin', 'wrong')
    })
    expect(result.current.error).toBeTruthy()
    expect(result.current.isAuthenticated).toBe(false)
  })

  it('clears token from localStorage on logout', () => {
    localStorage.setItem('pingouin_token', 'some-token')
    const { result } = renderHook(() => useAuth(), { wrapper: makeWrapper() })
    act(() => {
      result.current.logout()
    })
    expect(localStorage.getItem('pingouin_token')).toBeNull()
    expect(result.current.isAuthenticated).toBe(false)
  })
})
