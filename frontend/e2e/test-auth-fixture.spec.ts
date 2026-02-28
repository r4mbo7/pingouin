import { test, expect } from './fixtures/auth'

test('authenticatedPage fixture works', async ({ authenticatedPage }) => {
  await expect(authenticatedPage).toHaveURL('/dashboard')
  await expect(authenticatedPage.getByRole('heading', { name: 'Dashboard' })).toBeVisible()
})
