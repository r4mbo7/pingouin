import { test, expect, type Page } from '@playwright/test'

async function login(page: Page) {
  await page.goto('/login')
  await page.getByTestId('username-input').fill('admin')
  await page.getByTestId('password-input').fill('admin')
  await page.getByRole('button', { name: /sign in/i }).click()
  await page.waitForURL('/dashboard')
}

test.describe('Status page', () => {
  test('shows status page with app list', async ({ page }) => {
    await login(page)
    await page.goto('/status')
    await expect(page.getByRole('heading', { name: /status/i })).toBeVisible()
  })

  test('shows empty state when no apps', async ({ page }) => {
    await login(page)
    await page.goto('/status')
    await expect(page.getByText(/no apps configured/i)).toBeVisible()
  })

  test('dashboard shows summary cards', async ({ page }) => {
    await login(page)
    await expect(page.getByText('Total Apps')).toBeVisible()
    await expect(page.getByText('Apps Up')).toBeVisible()
    await expect(page.getByText('Apps Down')).toBeVisible()
  })

  test('can toggle between 24h and 48h views', async ({ page }) => {
    await login(page)
    await page.goto('/status')
    await page.getByRole('button', { name: '24h' }).click()
    await page.getByRole('button', { name: '48h' }).click()
  })

  test('navigates between pages via sidebar', async ({ page }) => {
    await login(page)
    await page.getByRole('link', { name: /apps/i }).click()
    await expect(page).toHaveURL('/apps')
    await page.getByRole('link', { name: /status/i }).click()
    await expect(page).toHaveURL('/status')
    await page.getByRole('link', { name: /dashboard/i }).click()
    await expect(page).toHaveURL('/dashboard')
  })
})
