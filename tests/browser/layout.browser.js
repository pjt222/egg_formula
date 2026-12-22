/** Where the parts of the page are: the 3D view and the Info page follow the panel, the window and the header. */
import { test, expect } from '@playwright/test';
import { openPage, modeButton, expectNoErrors } from './open-page.js';

let pageErrors;

test.beforeEach(async ({ page }) => {
  pageErrors = await openPage(page);
});

test.afterEach(async ({ page }) => {
  await expectNoErrors(page, pageErrors);
});

/** The edges of an element in the window, in CSS pixels. */
function edgesOf(page, selector) {
  return page.locator(selector).evaluate((element) => {
    const { left, top, right, bottom } = element.getBoundingClientRect();
    return { left, top, right, bottom };
  });
}

/** Wait until an element fills the window from the given left edge, below the header. */
async function expectToFill(page, selector, left) {
  const { width, height } = page.viewportSize();
  const { bottom: top } = await edgesOf(page, '.header');
  await expect.poll(() => edgesOf(page, selector)).toEqual({ left, top, right: width, bottom: height });
}

const panelButton = (page) => page.getByRole('button', { name: 'Parameter panel' });

test('the canvas follows the panel', async ({ page }) => {
  await expectToFill(page, '#viewport canvas', 260);
  await panelButton(page).click();
  await expectToFill(page, '#viewport canvas', 0);
  await panelButton(page).click();
  await expectToFill(page, '#viewport canvas', 260);
});

test('the canvas follows the window into the layout for phones and back', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await expectToFill(page, '#viewport canvas', 0);
  await page.setViewportSize({ width: 800, height: 520 });
  await expectToFill(page, '#viewport canvas', 260);
});

test('the Info page follows the panel', async ({ page }) => {
  await modeButton(page, 'Info').click();
  await expectToFill(page, '#info-overlay', 260);
  await panelButton(page).click();
  await expectToFill(page, '#info-overlay', 0);
});

test('everything starts below the header, however tall it is', async ({ page }) => {
  // The buttons wrap with the web fonts, which the tests do without, so make the header taller by hand
  for (const headerHeight of [106, 60]) {
    await page.addStyleTag({ content: `.header { height: ${headerHeight}px; }` });
    await expectToFill(page, '#viewport canvas', 260);
    expect((await edgesOf(page, '.header')).bottom).toBe(headerHeight);
    expect((await edgesOf(page, '#control-panel')).top).toBe(headerHeight);
    expect((await edgesOf(page, '#panel-toggle')).top).toBe(headerHeight + 8);
    await modeButton(page, 'Info').click();
    await expectToFill(page, '#info-overlay', 260);
    await modeButton(page, 'Surface').click();
  }
});

for (const width of [320, 500]) {
  test(`the formula stays inside a screen ${width} px wide and can be scrolled from the keyboard`, async ({ page }) => {
    await page.setViewportSize({ width, height: 568 });
    await modeButton(page, 'Info').click();
    const infoOverlay = page.locator('#info-overlay');
    await expect.poll(() => infoOverlay.evaluate((overlay) => overlay.scrollWidth - overlay.clientWidth)).toBe(0);

    const formula = page.getByRole('group', { name: 'Egg shape formula' });
    const { left, right } = await edgesOf(page, '#formula-container');
    expect(left).toBeGreaterThanOrEqual(0);
    expect(right).toBeLessThanOrEqual(width);
    // The formula of the tests is wider than both screens
    // By Tab: the browser makes a box that scrolls a stop, and only then
    await modeButton(page, 'Info').focus();
    for (let press = 0; press < 12 && !(await formula.evaluate((box) => box === document.activeElement)); press++) {
      await page.keyboard.press('Tab');
    }
    await expect(formula).toBeFocused();
    await page.keyboard.press('ArrowRight');
    await expect.poll(() => formula.evaluate((box) => box.scrollLeft)).toBeGreaterThan(0);
  });
}
