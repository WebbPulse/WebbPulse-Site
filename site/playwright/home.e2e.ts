import { expect, test } from '@playwright/test';

test('serves the landing page as prerendered HTML', async ({ page }) => {
  const response = await page.goto('/');
  expect(response?.status()).toBe(200);
  await expect(page).toHaveTitle('WebbPulse | Software products');
  await expect(
    page.getByRole('heading', {
      level: 1,
      name: 'WebbPulse builds and runs software products.',
    })
  ).toBeVisible();
});

test('links every product to its live site', async ({ page }) => {
  await page.goto('/');
  const products = page.getByRole('region', { name: 'Products' });
  await expect(
    products.getByRole('link', { name: /standupless\.dev/ })
  ).toHaveAttribute('href', 'https://standupless.dev');
  await expect(
    products.getByRole('link', { name: /carmodpicker\.com/ })
  ).toHaveAttribute('href', 'https://www.carmodpicker.com');
});

test('ships one HTML file with the stylesheet inlined and no bundle', async ({
  page,
}) => {
  const requested: string[] = [];
  page.on('request', (request) => requested.push(request.url()));
  await page.goto('/');
  await expect(page.locator('style')).not.toHaveCount(0);
  await expect(page.locator('link[rel="stylesheet"]')).toHaveCount(0);
  await expect(page.locator('script[src]')).toHaveCount(0);
  expect(requested.filter((url) => /\.(js|css)(\?|$)/.test(url))).toEqual([]);
});

test('renders the hero with the inlined styles applied', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveCSS(
    'font-weight',
    '500'
  );
});
