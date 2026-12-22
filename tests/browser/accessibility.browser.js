/** What assistive technology and the Tab key get to see, as far as the browser can tell. */
import { test, expect } from '@playwright/test';
import { openPage, modeButton, expectMode } from './open-page.js';

let pageErrors;
test.beforeEach(async ({ page }) => {
  pageErrors = await openPage(page);
});
test.afterEach(() => {
  expect(pageErrors).toEqual([]);
});

const panelToggle = (page) => page.getByRole('button', { name: 'Parameter panel', exact: true });

/** Press Tab through the page once and note whether the focus ever lands in the control panel. */
async function tabReachesPanel(page) {
  const focusableCount = await page.locator('button, input, select, a').count();
  for (let press = 0; press <= focusableCount; press++) {
    await page.keyboard.press('Tab');
    if (await page.locator('#control-panel :focus').count()) return true;
  }
  return false;
}

test('every control has a name', async ({ page }) => {
  // Invert is there only with a palette, the off switch and the link only on the Info page
  await page.locator('#palette-select').selectOption('viridis');
  await modeButton(page, 'Info').click();
  for (const name of ['Egg length (L)', 'X Resolution', 'Smoothness', 'Key Intensity', 'Fill Intensity', 'Ambient Intensity']) {
    await expect(page.getByRole('slider', { name, exact: true })).toHaveCount(1);
  }
  await expect(page.getByRole('combobox', { name: 'Palette', exact: true })).toHaveCount(1);

  const controls = page.locator('button:visible, input:visible, select:visible, a:visible');
  expect(await controls.count()).toBeGreaterThan(20);
  for (const control of await controls.all()) await expect(control).toHaveAccessibleName(/[a-z]/i);
});

test('the panel button keeps its name, and the collapsed panel cannot be reached', async ({ page }) => {
  const lengthSlider = page.getByRole('slider', { name: 'Egg length (L)' });
  await expect(panelToggle(page)).toHaveAttribute('aria-expanded', 'true');
  await expect(lengthSlider).toHaveCount(1);
  expect(await tabReachesPanel(page)).toBe(true);

  await panelToggle(page).click();
  await expect(panelToggle(page)).toHaveAttribute('aria-expanded', 'false');
  await expect(page.locator('#control-panel')).toBeHidden();
  await expect(lengthSlider).toHaveCount(0);
  expect(await tabReachesPanel(page)).toBe(false);

  await panelToggle(page).click();
  await expect(page.locator('#control-panel')).toBeVisible();
  await expect(lengthSlider).toHaveCount(1);
});

test('on a small screen the panel starts out of reach and can be opened', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 600 });
  await expect(panelToggle(page)).toHaveAttribute('aria-expanded', 'false');
  await expect(page.locator('#control-panel')).toBeHidden();
  expect(await tabReachesPanel(page)).toBe(false);

  await panelToggle(page).click();
  await expect(page.getByRole('slider', { name: 'Egg length (L)' })).toBeVisible();
});

test('the focus moves to the panel button when the panel closes around it', async ({ page }) => {
  await page.getByRole('slider', { name: 'Egg length (L)' }).focus();
  await page.setViewportSize({ width: 390, height: 600 });
  await expect(panelToggle(page)).toBeFocused();

  // R clicks the Rotate button, which lies outside the panel; on a small screen that closes it
  await panelToggle(page).click();
  await page.locator('#palette-select').selectOption('viridis');
  await page.locator('#btn-invert-palette').focus();
  await page.keyboard.press('r');
  await expect(page.locator('#control-panel')).toBeHidden();
  await expect(panelToggle(page)).toBeFocused();
});

test('the text alternative of the 3D view follows the mode and the parameters', async ({ page }) => {
  const view = page.getByRole('img', { name: /^3D view of an egg/ });
  await expect(view).toHaveAccessibleName(/drawn as a surface\. Egg length 8, axis shift 1, maximum breadth 6, diameter at L\/4 4\.5\.$/);
  await modeButton(page, 'Points').click();
  await expect(view).toHaveAccessibleName(/drawn as a point cloud\./);
  await page.getByRole('slider', { name: 'Egg length (L)' }).fill('11');
  await expect(view).toHaveAccessibleName(/Egg length 11,/);
});

test('mode changes and the export are announced', async ({ page }) => {
  const appStatus = page.locator('#app-status');
  await expect(appStatus).toHaveRole('status');
  await expect(appStatus).toHaveText('');
  await modeButton(page, 'Wireframe').click();
  await expect(appStatus).toHaveText('Mode: Wireframe');

  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export', exact: true }).click();
  expect((await download).suggestedFilename()).toMatch(/^eggplotr-export-\d+\.json$/);
  await expect(appStatus).toHaveText('Egg data exported as a JSON file');
});

test('the link on the Info page is underlined', async ({ page }) => {
  await modeButton(page, 'Info').click();
  await expectMode(page, 'Info');
  await expect(page.getByRole('link', { name: /Egg and math/ })).toHaveCSS('text-decoration-line', 'underline');
});
