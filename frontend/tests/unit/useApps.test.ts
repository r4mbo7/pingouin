import { renderHook, waitFor } from '@testing-library/react'
import { describe, it, expect } from 'vitest'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { createElement } from 'react'
import { useApps, useCreateApp, useDeleteApp } from '../../src/hooks/useApps'

function makeWrapper() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
  return ({ children }: { children: React.ReactNode }) =>
    createElement(QueryClientProvider, { client: qc }, children)
}

describe('useApps', () => {
  it('fetches and returns apps list', async () => {
    const { result } = renderHook(() => useApps(), { wrapper: makeWrapper() })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data).toHaveLength(1)
    expect(result.current.data![0].name).toBe('Test App')
  })
})

describe('useCreateApp', () => {
  it('calls POST and returns new app', async () => {
    const { result } = renderHook(() => useCreateApp(), { wrapper: makeWrapper() })
    const newApp = await result.current.mutateAsync({ name: 'Created', url: 'https://created.com' })
    expect(newApp.name).toBe('Created')
    expect(newApp.id).toBe('new-app-id')
  })
})

describe('useDeleteApp', () => {
  it('calls DELETE without error', async () => {
    const { result } = renderHook(() => useDeleteApp(), { wrapper: makeWrapper() })
    // mutateAsync resolves on 204 — no error thrown means success
    await expect(result.current.mutateAsync('app-1')).resolves.toBeUndefined()
  })
})
