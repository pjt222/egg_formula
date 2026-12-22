/** The pause button of the iridescent animation, and the reduced-motion preference. */
import { test, expect } from '@playwright/test';
import { openPage, expectNoErrors, expectMoving, modeButton } from './open-page.js';

const pauseButton = (page) => page.getByRole('button', { name: 'Pause animation', exact: true });

let pageErrors;
test.afterEach(async ({ page }) => {
  await expectNoErrors(page, pageErrors);
});

test('the pause button stops the iridescent animation and lets it go on', async ({ page }) => {
  pageErrors = await openPage(page);
  await expect(pauseButton(page)).toBeHidden();
  await page.locator('#palette-select').selectOption('iridescent');
  await expect(pauseButton(page)).toHaveAttribute('aria-pressed', 'false');
  await expectMoving(page, true);

  await pauseButton(page).click();
  await expect(pauseButton(page)).toHaveAttribute('aria-pressed', 'true');
  await expectMoving(page, false);

  await pauseButton(page).click();
  await expect(pauseButton(page)).toHaveAttribute('aria-pressed', 'false');
  await expectMoving(page, true);
});

test('the pause button is there only while there is an animation', async ({ page }) => {
  pageErrors = await openPage(page);
  await page.locator('#palette-select').selectOption('iridescent');
  await expect(pauseButton(page)).toBeVisible();
  await modeButton(page, 'Points').click();
  await expect(pauseButton(page)).toBeHidden();
  await modeButton(page, 'Wireframe').click();
  await expect(pauseButton(page)).toBeVisible();
  await page.locator('#palette-select').selectOption('viridis');
  await expect(pauseButton(page)).toBeHidden();
});

test('with reduced motion the animation starts paused and can be started', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  pageErrors = await openPage(page);
  await page.locator('#palette-select').selectOption('iridescent');
  await expect(pauseButton(page)).toHaveAttribute('aria-pressed', 'true');
  // The new palette is drawn 100 ms later
  await page.waitForTimeout(500);
  await expectMoving(page, false);

  await pauseButton(page).click();
  await expectMoving(page, true);
});
