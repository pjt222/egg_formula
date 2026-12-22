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
  // The new palette is drawn 100 ms later; that change does not count
  await page.waitForTimeout(500);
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
  await modeButton(page, 'Info').click();
  await expect(pauseButton(page)).toBeHidden();
  await modeButton(page, 'Wireframe').click();
  await expect(pauseButton(page)).toBeVisible();
  await page.locator('#palette-select').selectOption('viridis');
  await expect(pauseButton(page)).toBeHidden();
});

test('the animation stands still behind the Info page, whatever palette is picked there', async ({ page }) => {
  pageErrors = await openPage(page);
  await page.locator('#palette-select').selectOption('iridescent');
  // The iridescent egg is drawn 100 ms later; behind an earlier Info page there would be nothing to stop
  await page.waitForTimeout(500);
  await expectMoving(page, true);
  await modeButton(page, 'Info').click();
  await page.locator('#palette-select').selectOption('viridis');
  await expect(pauseButton(page)).toBeHidden();
  // The view is dimmed in 0.3 s
  await page.waitForTimeout(1000);
  await expectMoving(page, false);
});

test('a change of the system setting is followed until the button is used', async ({ page }) => {
  pageErrors = await openPage(page);
  await page.locator('#palette-select').selectOption('iridescent');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(pauseButton(page)).toHaveAttribute('aria-pressed', 'true');
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await expect(pauseButton(page)).toHaveAttribute('aria-pressed', 'false');

  // Paused and started again by hand: from now on the animation runs because the visitor wants it to
  await pauseButton(page).click();
  await pauseButton(page).click();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.waitForTimeout(500);
  await expect(pauseButton(page)).toHaveAttribute('aria-pressed', 'false');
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
