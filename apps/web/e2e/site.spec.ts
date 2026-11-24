import { expect, test, type Page } from '@playwright/test';

const ADMIN_EMAIL = process.env.ADMIN_EMAIL ?? 'admin@theseorush.local';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD ?? 'ChangeMe!2026x';
const SHOTS = process.env.SCREENSHOT_DIR;

async function noHorizontalOverflow(page: Page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow, 'page must not scroll horizontally').toBeLessThanOrEqual(1);
}

test.describe('public website', () => {
  for (const path of ['/', '/services', '/services/technical-seo', '/locations', '/blog', '/pricing', '/careers', '/contact', '/about', '/portfolio', '/case-studies']) {
    test(`renders ${path} without overflow and with one h1`, async ({ page }, info) => {
      const res = await page.goto(path);
      expect(res?.status()).toBe(200);
      await expect(page.locator('h1')).toHaveCount(1);
      await expect(page.locator('header')).toBeVisible();
      await noHorizontalOverflow(page);
      if (SHOTS && ['/', '/services/technical-seo', '/contact'].includes(path)) await page.screenshot({ path: `${SHOTS}/${info.project.name}${path.replace(/\//g, '_') || '_home'}.png`, fullPage: path === '/' });
    });
  }

  test('404 page', async ({ page }) => {
    const res = await page.goto('/this-page-does-not-exist');
    expect(res?.status()).toBe(404);
    await expect(page.getByText('This page has gone off the map')).toBeVisible();
  });

  test('contact form validates inline and submits', async ({ page }) => {
    await page.goto('/contact');
    await page.getByRole('button', { name: 'Send message' }).click();
    await expect(page.getByText('Enter your name')).toBeVisible();
    await page.getByLabel('Full name').fill('Playwright Tester');
    await page.getByLabel('Work email').fill(`pw-${Date.now()}@example.com`);
    await page.getByLabel('How can we help?').fill('Testing the contact form end to end.');
    await page.getByRole('button', { name: 'Send message' }).click();
    await expect(page.getByText('Message received')).toBeVisible();
  });

  test('FAQ accordion is keyboard accessible', async ({ page }) => {
    await page.goto('/');
    const first = page.locator('[data-radix-collection-item]').first();
    await first.focus();
    await page.keyboard.press('Enter');
    await expect(first).toHaveAttribute('data-state', 'open');
  });
});

test.describe('auth & portals', () => {
  test('portal routes redirect anonymous users to login', async ({ page }) => {
    await page.goto('/admin');
    await expect(page).toHaveURL(/\/login\?next=%2Fadmin/);
  });

  test('admin can sign in and see live dashboard metrics', async ({ page }, info) => {
    await page.goto('/login');
    await page.getByLabel('Email').fill(ADMIN_EMAIL);
    await page.getByLabel('Password', { exact: true }).fill(ADMIN_PASSWORD);
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page).toHaveURL(/\/admin$/);
    await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();
    await expect(page.getByText('Total leads')).toBeVisible();
    await noHorizontalOverflow(page);
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/${info.project.name}_admin_dashboard.png`, fullPage: false });
    await page.goto('/admin/locations');
    await expect(page.getByRole('heading', { name: 'Location pages' })).toBeVisible();
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/${info.project.name}_admin_locations.png` });
  });

  test('wrong password shows a generic error', async ({ page }) => {
    await page.goto('/login');
    await page.getByLabel('Email').fill(ADMIN_EMAIL);
    await page.getByLabel('Password', { exact: true }).fill('definitely-wrong');
    await page.getByRole('button', { name: 'Sign in' }).click();
    // (Next.js also renders a route announcer with role=alert, so filter by text)
    await expect(page.getByRole('alert').filter({ hasText: 'Invalid email or password' })).toBeVisible();
  });
});
