import { test as base, expect } from '@playwright/test'

export const test = base.extend<{ authenticatedPage: ReturnType<typeof base['page']['goto']> }>({
  authenticatedPage: async ({ page }, use) => {
    await page.goto('/login')
    await page.getByTestId('username-input').fill('admin')
    await page.getByTestId('password-input').fill('admin')
    await page.getByRole('button', { name: /sign in/i }).click()
    await page.waitForURL('/dashboard')
    await use(page as any)
  },
})

export { expect }
