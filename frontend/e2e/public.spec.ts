import { test, expect } from '@playwright/test'

const API_BASE = process.env.API_BASE_URL ?? 'http://localhost:5000/api/v1'

async function createApp(request: any, token: string, name: string, url: string) {
  const res = await request.post(`${API_BASE}/apps/`, {
    data: { name, url },
    headers: { Authorization: `Bearer ${token}` },
  })
  const { app } = await res.json()
  return app
}

async function getAuthToken(request: any): Promise<string> {
  const res = await request.post(`${API_BASE}/auth/login`, {
    data: { username: 'admin', password: 'admin' },
  })
  const { access_token } = await res.json()
  return access_token
}

test.beforeEach(async ({ request }) => {
  const token = await getAuthToken(request)
  await request.delete(`${API_BASE}/apps/`, {
    headers: { Authorization: `Bearer ${token}` },
  })
})

test.describe('Public status page', () => {
  test('loads without auth and shows the status heading', async ({ page }) => {
    await page.goto('/public')
    await expect(page.getByRole('heading', { name: /status/i })).toBeVisible()
  })

  test('shows empty state when no apps', async ({ page }) => {
    await page.goto('/public')
    await expect(page.getByText(/no services are being monitored/i)).toBeVisible()
  })

  test('shows app cards when apps exist', async ({ page, request }) => {
    const token = await getAuthToken(request)
    await createApp(request, token, 'My Service', 'https://example.com')

    await page.goto('/public')
    await expect(page.getByText('My Service')).toBeVisible()
  })

  test('app name links to per-app status page', async ({ page, request }) => {
    const token = await getAuthToken(request)
    const app = await createApp(request, token, 'Linked Service', 'https://linked.example.com')

    await page.goto('/public')
    await page.getByRole('link', { name: 'Linked Service' }).click()
    await expect(page).toHaveURL(`/public/status/${app.id}`)
    await expect(page.getByRole('heading', { name: 'Linked Service' })).toBeVisible()
  })
})

test.describe('Per-app public status page', () => {
  test('shows app name and back link', async ({ page, request }) => {
    const token = await getAuthToken(request)
    const app = await createApp(request, token, 'Detail Service', 'https://detail.example.com')

    await page.goto(`/public/status/${app.id}`)
    await expect(page.getByRole('heading', { name: 'Detail Service' })).toBeVisible()
    await expect(page.getByRole('link', { name: /all services/i })).toBeVisible()
  })

  test('back link navigates to /public', async ({ page, request }) => {
    const token = await getAuthToken(request)
    const app = await createApp(request, token, 'Back Link Service', 'https://back.example.com')

    await page.goto(`/public/status/${app.id}`)
    await page.getByRole('link', { name: /all services/i }).click()
    await expect(page).toHaveURL('/public')
  })

  test('shows error for unknown app id', async ({ page }) => {
    await page.goto('/public/status/00000000-0000-0000-0000-000000000000')
    await expect(page.getByText(/monitor not found/i)).toBeVisible()
  })
})
