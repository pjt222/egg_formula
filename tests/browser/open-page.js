import { expect } from '@playwright/test';

/** Size of the formula that KaTeX draws, roughly; see openPage(). */
const FORMULA_STAND_IN = `
  window.katex = {
    render(source, container) {
      container.innerHTML = '<span class="katex" style="display: block; width: 420px; height: 60px"></span>';
    },
  };`;

const isOwnFile = (url) => url.hostname === '127.0.0.1';

/**
 * Open the page without the outside network, so that a failing font or script host cannot fail a test.
 * Text is drawn in fallback fonts, and a box of fixed size stands in for the formula.
 *
 * @returns {Promise<string[]>} errors of the page's scripts and files that failed to load; the list grows while the page is open
 */
export async function openPage(page) {
  const pageErrors = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));
  page.on('requestfailed', (request) => {
    if (isOwnFile(new URL(request.url()))) pageErrors.push(`${request.url()}: ${request.failure()?.errorText}`);
  });
  page.on('response', (response) => {
    if (isOwnFile(new URL(response.url())) && response.status() >= 400) pageErrors.push(`${response.url()}: ${response.status()}`);
  });

  await page.route((url) => !isOwnFile(url), (route) => {
    if (route.request().url().endsWith('/katex.min.js')) {
      return route.fulfill({ contentType: 'text/javascript', body: FORMULA_STAND_IN });
    }
    return route.abort();
  });

  await page.goto('./');
  await expectLoaded(page);
  await expect(page.locator('#formula-container .katex')).toBeAttached();
  return pageErrors;
}

/** Wait until the app has drawn the first egg and the loading overlay is gone, also for assistive technology. */
export async function expectLoaded(page) {
  await expect(page.locator('#loading')).toBeHidden();
}

/** Check that the page reported no errors, after the redraw that js/app.js delays by 100 ms. */
export async function expectNoErrors(page, pageErrors) {
  await page.waitForTimeout(250);
  expect(pageErrors).toEqual([]);
}

export function modeButton(page, name) {
  return page.getByRole('group', { name: 'Rendering mode' }).getByRole('button', { name, exact: true });
}

/** Check that exactly this mode is shown as active, and that the Info page is open only in its own mode. */
export async function expectMode(page, name) {
  await expect(page.locator('.mode-buttons [aria-pressed="true"]')).toHaveText([name]);
  await expect(page.locator('.mode-buttons .active')).toHaveText([name]);
  await expect(page.locator('#info-overlay')).toBeVisible({ visible: name === 'Info' });
}

/** A picture of the 3D view, without the buttons on top of it: a focus ring is not a change of the view. */
export function pictureOfView(page) {
  return page.locator('#viewport canvas').screenshot({ style: '.camera-buttons { opacity: 0 !important; }' });
}

/** Wait until something is drawn differently, or check that nothing is for a second. */
export async function expectMoving(page, moving) {
  const before = await pictureOfView(page);
  if (moving) {
    await expect.poll(async () => before.equals(await pictureOfView(page))).toBe(false);
  } else {
    await page.waitForTimeout(1000);
    expect(before.equals(await pictureOfView(page))).toBe(true);
  }
}
