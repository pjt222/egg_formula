/** The Info page on small screens: everything can be reached, and the formula box is not squeezed. */
import { test, expect } from '@playwright/test';
import { openPage, modeButton, expectMode } from './open-page.js';

for (const [width, height] of [[320, 568], [390, 844], [667, 375], [844, 390]]) {
  test(`the whole Info page can be reached at ${width}×${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    const pageErrors = await openPage(page);
    await modeButton(page, 'Info').click();
    await expectMode(page, 'Info');
    expect(pageErrors).toEqual([]);

    // With the wheel, as a visitor would: setting scrollTop also works on a page that cannot be scrolled by hand
    const infoOverlay = page.locator('#info-overlay');
    await infoOverlay.hover({ position: { x: 5, y: 60 } });
    await page.mouse.wheel(0, 5000);
    await expect
      .poll(() => infoOverlay.evaluate((overlay) => overlay.scrollHeight - overlay.clientHeight - overlay.scrollTop))
      .toBeLessThan(1);

    const layout = await infoOverlay.evaluate((overlay) => {
      const box = (element) => element.getBoundingClientRect();
      const formula = overlay.querySelector('.formula');
      const headerBottom = box(document.querySelector('.header')).bottom;
      const lastLineBottom = box(overlay.lastElementChild).bottom;
      overlay.scrollTop = 0;
      const headingTop = box(overlay.querySelector('h2')).top;
      return {
        headerBottom,
        headingTop,
        lastLineBottom,
        formulaHeight: formula.clientHeight,
        formulaContentHeight: formula.scrollHeight,
      };
    });

    expect(layout.headingTop).toBeGreaterThanOrEqual(layout.headerBottom);
    expect(layout.lastLineBottom).toBeLessThanOrEqual(height);
    // Less than its content means that the box is cut off
    expect(layout.formulaHeight).toBeGreaterThanOrEqual(layout.formulaContentHeight);
  });
}
