/** The keyboard shortcuts as js/app.js wires them up; the rules themselves are tested in tests/shortcuts.test.js. */
import { test, expect } from '@playwright/test';
import { openPage, expectLoaded, expectNoErrors, modeButton, expectMode } from './open-page.js';

const infoScrollTop = (page) => page.locator('#info-overlay').evaluate((overlay) => overlay.scrollTop);

let pageErrors;
test.beforeEach(async ({ page }) => {
  pageErrors = await openPage(page);
});
test.afterEach(async ({ page }) => {
  await expectNoErrors(page, pageErrors);
});

test('the page starts in Surface mode with a canvas', async ({ page }) => {
  await expectMode(page, 'Surface');
  await expect(page.locator('#viewport canvas')).toBeVisible();
});

test('the arrow keys do nothing while the focus is outside the mode switcher', async ({ page }) => {
  await page.keyboard.press('ArrowRight');
  await expectMode(page, 'Surface');

  await page.locator('#btn-export').focus();
  for (const key of ['ArrowRight', 'ArrowLeft', 'ArrowDown', 'ArrowUp']) {
    await page.keyboard.press(key);
    await expectMode(page, 'Surface');
  }
});

test('Left and Right step through the modes from the focused button, and the focus moves along', async ({ page }) => {
  await modeButton(page, 'Surface').focus();
  for (const [key, mode] of [
    ['ArrowRight', 'Wireframe'],
    ['ArrowRight', 'Points'],
    ['ArrowRight', 'Info'],
    ['ArrowRight', 'Surface'],
    ['ArrowLeft', 'Info'],
    ['ArrowLeft', 'Points'],
  ]) {
    await page.keyboard.press(key);
    await expectMode(page, mode);
    await expect(modeButton(page, mode)).toBeFocused();
  }
});

test('the step starts at the focused button, not at the active mode', async ({ page }) => {
  await modeButton(page, 'Points').focus();
  await expectMode(page, 'Surface');
  await page.keyboard.press('ArrowRight');
  await expectMode(page, 'Info');
});

test('Up and Down scroll the open Info page from its button and do not change the mode', async ({ page }) => {
  await page.setViewportSize({ width: 800, height: 300 });
  const infoButton = modeButton(page, 'Info');

  await infoButton.focus();
  await page.keyboard.press('ArrowDown');
  await expectMode(page, 'Surface');

  await page.keyboard.press('Enter');
  await expectMode(page, 'Info');
  expect(await infoScrollTop(page)).toBe(0);
  for (let press = 0; press < 3; press++) await page.keyboard.press('ArrowDown');
  await expect.poll(() => infoScrollTop(page)).toBe(120);
  await page.keyboard.press('ArrowUp');
  await expect.poll(() => infoScrollTop(page)).toBe(80);
  await expectMode(page, 'Info');
  await expect(infoButton).toBeFocused();
});

test('R switches auto-rotate, I inverts the palette where there is one', async ({ page }) => {
  const rotateButton = page.locator('#btn-auto-rotate');
  const invertButton = page.locator('#btn-invert-palette');
  await page.locator('#btn-export').focus();

  await page.keyboard.press('r');
  await expect(rotateButton).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('r');
  await expect(rotateButton).toHaveAttribute('aria-pressed', 'false');

  await page.keyboard.press('i');
  await expect(invertButton).toBeHidden();
  await expect(invertButton).toHaveAttribute('aria-pressed', 'false');

  await page.locator('#palette-select').selectOption('viridis');
  await page.locator('#btn-export').focus();
  await page.keyboard.press('i');
  await expect(invertButton).toBeVisible();
  await expect(invertButton).toHaveAttribute('aria-pressed', 'true');
});

test('the switch on the Info page turns R and I off, also after a reload, and on again', async ({ page }) => {
  const rotateButton = page.locator('#btn-auto-rotate');
  const invertButton = page.locator('#btn-invert-palette');
  const letterKeysSwitch = page.getByRole('checkbox', { name: 'Use the letter keys R and I' });
  const pressLettersOnExport = async () => {
    await page.locator('#palette-select').selectOption('viridis');
    await page.locator('#btn-export').focus();
    await page.keyboard.press('r');
    await page.keyboard.press('i');
  };

  await expect(rotateButton).toHaveAttribute('title', /key R/);
  await modeButton(page, 'Info').click();
  await letterKeysSwitch.uncheck();
  await expect(rotateButton).not.toHaveAttribute('title', /key R/);
  await expect(invertButton).not.toHaveAttribute('title', /key I/);
  await pressLettersOnExport();
  await expect(rotateButton).toHaveAttribute('aria-pressed', 'false');
  await expect(invertButton).toHaveAttribute('aria-pressed', 'false');

  await page.reload();
  await expectLoaded(page);
  await expect(rotateButton).not.toHaveAttribute('title', /key R/);
  await pressLettersOnExport();
  await expect(rotateButton).toHaveAttribute('aria-pressed', 'false');
  await expect(invertButton).toHaveAttribute('aria-pressed', 'false');

  await modeButton(page, 'Info').click();
  await expect(letterKeysSwitch).not.toBeChecked();
  await letterKeysSwitch.check();
  // The focus is still on the switch
  await page.keyboard.press('r');
  await expect(rotateButton).toHaveAttribute('aria-pressed', 'true');
});
