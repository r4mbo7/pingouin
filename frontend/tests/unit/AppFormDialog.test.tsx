import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, it, expect, vi } from 'vitest'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import AppFormDialog from '../../src/components/apps/AppFormDialog'
import type { App } from '../../src/types/app'

function wrapper({ children }: { children: React.ReactNode }) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
  return <QueryClientProvider client={qc}>{children}</QueryClientProvider>
}

const mockApp: App = {
  id: 'test-id',
  name: 'Existing App',
  url: 'https://existing.com',
  is_active: true,
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
}

describe('AppFormDialog', () => {
  it('shows "Add App" title in create mode', () => {
    render(<AppFormDialog open={true} onClose={() => {}} />, { wrapper })
    expect(screen.getByText('Add App')).toBeInTheDocument()
  })

  it('shows "Edit App" title in edit mode', () => {
    render(<AppFormDialog open={true} onClose={() => {}} app={mockApp} />, { wrapper })
    expect(screen.getByText('Edit App')).toBeInTheDocument()
  })

  it('pre-fills fields in edit mode', () => {
    render(<AppFormDialog open={true} onClose={() => {}} app={mockApp} />, { wrapper })
    expect(screen.getByTestId('app-name-input')).toHaveValue('Existing App')
    expect(screen.getByTestId('app-url-input')).toHaveValue('https://existing.com')
  })

  it('shows validation error for empty name', async () => {
    const user = userEvent.setup()
    render(<AppFormDialog open={true} onClose={() => {}} />, { wrapper })
    await user.click(screen.getByRole('button', { name: /create/i }))
    await waitFor(() => {
      expect(screen.getByText('Name is required')).toBeInTheDocument()
    })
  })

  it('shows validation error for invalid URL', async () => {
    const user = userEvent.setup()
    render(<AppFormDialog open={true} onClose={() => {}} />, { wrapper })
    await user.type(screen.getByTestId('app-name-input'), 'My App')
    await user.type(screen.getByTestId('app-url-input'), 'not-a-url')
    await user.click(screen.getByRole('button', { name: /create/i }))
    await waitFor(() => {
      expect(screen.getByText(/must start with http/i)).toBeInTheDocument()
    })
  })

  it('calls onClose when cancel is clicked', async () => {
    const user = userEvent.setup()
    const onClose = vi.fn()
    render(<AppFormDialog open={true} onClose={onClose} />, { wrapper })
    await user.click(screen.getByRole('button', { name: /cancel/i }))
    expect(onClose).toHaveBeenCalled()
  })

  it('submits valid form and calls API', async () => {
    const user = userEvent.setup()
    const onClose = vi.fn()
    render(<AppFormDialog open={true} onClose={onClose} />, { wrapper })
    await user.type(screen.getByTestId('app-name-input'), 'New App')
    await user.type(screen.getByTestId('app-url-input'), 'https://new.example.com')
    await user.click(screen.getByRole('button', { name: /create/i }))
    await waitFor(() => {
      expect(onClose).toHaveBeenCalled()
    })
  })
})
