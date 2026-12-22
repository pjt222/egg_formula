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

    const layout = await page.locator('#info-overlay').evaluate((overlay) => {
      const box = (element) => element.getBoundingClientRect();
      const formula = overlay.querySelector('.formula');
      const headerBottom = box(document.querySelector('.header')).bottom;
      overlay.scrollTop = 0;
      const headingTop = box(overlay.querySelector('h2')).top;
      overlay.scrollTop = overlay.scrollHeight;
      const lastLineBottom = box(overlay.lastElementChild).bottom;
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
