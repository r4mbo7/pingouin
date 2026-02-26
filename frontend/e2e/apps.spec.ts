import { test, expect, type Page } from '@playwright/test'

const API_BASE = process.env.API_BASE_URL ?? 'http://localhost:5000/api/v1'

test.use({ storageState: { cookies: [], origins: [] } })

test.beforeEach(async ({ request }) => {
  const res = await request.post(`${API_BASE}/auth/login`, {
    data: { username: 'admin', password: 'admin' },
  })
  const { access_token } = await res.json()
  await request.delete(`${API_BASE}/apps/`, {
    headers: { Authorization: `Bearer ${access_token}` },
  })
})

async function loginAndGoToApps(page: Page) {
  await page.goto('/login')
  await page.getByTestId('username-input').fill('admin')
  await page.getByTestId('password-input').fill('admin')
  await page.getByRole('button', { name: /sign in/i }).click()
  await page.waitForURL('/dashboard')
  await page.goto('/apps')
}

test.describe('Apps CRUD', () => {
  test('shows empty state when no apps', async ({ page }) => {
    await loginAndGoToApps(page)
    await expect(page.getByText(/no apps configured/i)).toBeVisible()
  })

  test('creates a new app', async ({ page }) => {
    await loginAndGoToApps(page)
    await page.getByRole('button', { name: /add app/i }).click()
    await page.getByTestId('app-name-input').fill('My Test App')
    await page.getByTestId('app-url-input').fill('https://test.example.com')
    await page.getByRole('button', { name: /create/i }).click()
    await expect(page.getByText('My Test App')).toBeVisible()
  })

  test('shows validation error for empty name', async ({ page }) => {
    await loginAndGoToApps(page)
    await page.getByRole('button', { name: /add app/i }).click()
    await page.getByRole('button', { name: /create/i }).click()
    await expect(page.getByText('Name is required')).toBeVisible()
  })

  test('shows validation error for invalid URL', async ({ page }) => {
    await loginAndGoToApps(page)
    await page.getByRole('button', { name: /add app/i }).click()
    await page.getByTestId('app-name-input').fill('App')
    await page.getByTestId('app-url-input').fill('not-a-url')
    await page.getByRole('button', { name: /create/i }).click()
    await expect(page.getByText(/must start with http/i)).toBeVisible()
  })

  test('edits an existing app', async ({ page }) => {
    await loginAndGoToApps(page)
    const id = Date.now()
    // Create first
    await page.getByRole('button', { name: /add app/i }).click()
    await page.getByTestId('app-name-input').fill(`Original Name ${id}`)
    await page.getByTestId('app-url-input').fill('https://original.com')
    await page.getByRole('button', { name: /create/i }).click()
    await expect(page.getByRole('row').filter({ hasText: `Original Name ${id}` })).toBeVisible()
    // Edit
    await page.getByRole('row').filter({ hasText: `Original Name ${id}` }).getByLabel('Edit').click()
    await page.getByTestId('app-name-input').clear()
    await page.getByTestId('app-name-input').fill(`Updated Name ${id}`)
    await page.getByRole('button', { name: /save/i }).click()
    await expect(page.getByRole('row').filter({ hasText: `Updated Name ${id}` })).toBeVisible()
  })

  test('deletes an app', async ({ page }) => {
    await loginAndGoToApps(page)
    const id = Date.now()
    await page.getByRole('button', { name: /add app/i }).click()
    await page.getByTestId('app-name-input').fill(`App To Delete ${id}`)
    await page.getByTestId('app-url-input').fill('https://delete.com')
    await page.getByRole('button', { name: /create/i }).click()
    await expect(page.getByRole('row').filter({ hasText: `App To Delete ${id}` })).toBeVisible()
    await page.getByRole('row').filter({ hasText: `App To Delete ${id}` }).getByLabel('Delete').click()
    await page.getByRole('button', { name: /^delete$/i }).click()
    await expect(page.getByRole('row').filter({ hasText: `App To Delete ${id}` })).not.toBeVisible()
  })
})
