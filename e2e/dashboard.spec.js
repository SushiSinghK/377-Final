const { test, expect } = require('@playwright/test');
test('Compare two properties, navigate the map and reset filters', async ({ page }, testInfo) => {
  await page.goto('/');
  const cards = page.locator('.card');
  await expect(cards).toHaveCount(3);
  await page.screenshot({ path: testInfo.outputPath('desktop.png'), fullPage: true });
  await page.getByRole('button', { name: 'Compare', exact: true }).first().click();
  await page.getByRole('button', { name: 'Compare', exact: true }).nth(1).click();
  await page.getByRole('button', { name: 'Compare 2' }).click();
  await expect(page.getByRole('table')).toContainText('BRRR cash flow');
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Map view' }).click();
  await expect(page.locator('.leaflet-marker-icon')).toHaveCount(3);
  await page.getByRole('button', { name: 'Grid view' }).click();
  await page.getByLabel('Maximum price').fill('220000');
  await expect(cards).toHaveCount(1);
  await expect(cards).toContainText('38 Upmanor Rd');
  await page.getByRole('button', { name: 'Reset', exact: true }).click();
  await expect(cards).toHaveCount(3);
});
test('Edit a scenario, save, update, reload and remove it', async ({ page }, testInfo) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Wholesale' }).click();
  await page.getByRole('button', { name: 'Analyze', exact: true }).first().click();
  await page.getByLabel('After-repair value').fill('400000');
  await expect(page.locator('.big')).toContainText('$265,000');
  await page.getByRole('button', { name: 'BRRR' }).click();
  await expect(page.locator('.big')).toContainText('$300,000');
  await page.getByRole('button', { name: 'Rental' }).click();
  await page.getByLabel('Monthly rent').fill('3000');
  await page.getByLabel('Deal notes').fill('Inspect roof');
  await page.getByRole('button', { name: 'Save deal', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('Deal saved');
  await page.getByLabel('Deal notes').fill('Inspect roof and gutters');
  await page.getByRole('button', { name: 'Update saved deal' }).click();
  await expect(page.getByRole('button', { name: 'Update saved deal' })).toBeEnabled();
  await page.getByRole('link', { name: /Saved deals/ }).click();
  await expect(page.locator('.card')).toHaveCount(1);
  await page.reload();
  await expect(page.getByText('Inspect roof and gutters')).toBeVisible();
  await page.getByRole('button', { name: 'Open deal' }).click();
  await expect(page.getByLabel('Monthly rent')).toHaveValue('3000');
  await page.screenshot({ path: testInfo.outputPath('analysis.png'), fullPage: true });
  await page.getByRole('link', { name: /Saved deals/ }).click();
  await page.getByRole('button', { name: /Remove 4109/ }).click();
  await page.getByRole('button', { name: 'Remove deal', exact: true }).click();
  await expect(page.getByText('Your shortlist is empty')).toBeVisible();
});
test('Small screens can filter and navigate without horizontal overflow', async ({
  page,
}, testInfo) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await expect(page.locator('.card')).toHaveCount(3);
  await page
    .locator('.card img')
    .first()
    .evaluate((el) => el.decode().catch(() => {}));
  await page.screenshot({ path: testInfo.outputPath('phone.png') });
  await page.getByRole('button', { name: 'Filters', exact: true }).click();
  await page.getByRole('searchbox').fill('21224');
  await page.getByRole('button', { name: 'Show results' }).click();
  await expect(page.locator('.card')).toHaveCount(1);
  for (const path of [
    '/',
    '/help.html',
    '/about.html',
    '/saved.html',
    '/analyze.html?id=36610964',
  ]) {
    await page.goto(path);
    await expect(page.locator('h1')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      390
    );
  }
});
