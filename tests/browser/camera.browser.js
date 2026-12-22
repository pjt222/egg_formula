/** The camera buttons; where each one moves the camera is tested in tests/camera-moves.test.js. */
import { test, expect } from '@playwright/test';
import { openPage, expectNoErrors, pictureOfView, modeButton } from './open-page.js';

const cameraButton = (page, name) => page.getByRole('group', { name: 'Camera' }).getByRole('button', { name, exact: true });

let pageErrors;
test.beforeEach(async ({ page }) => {
  pageErrors = await openPage(page);
});
test.afterEach(async ({ page }) => {
  await expectNoErrors(page, pageErrors);
});

for (const name of ['Turn left', 'Turn right', 'Turn up', 'Turn down', 'Zoom in', 'Zoom out']) {
  test(`${name} works from the keyboard, and Reset view undoes it`, async ({ page }) => {
    const start = await pictureOfView(page);
    await cameraButton(page, name).focus();
    await page.keyboard.press('Enter');
    await expect.poll(async () => start.equals(await pictureOfView(page))).toBe(false);

    await cameraButton(page, 'Reset view').focus();
    await page.keyboard.press('Enter');
    await expect.poll(async () => start.equals(await pictureOfView(page))).toBe(true);
  });
}

test('the camera buttons are gone while the Info page is open', async ({ page }) => {
  await expect(cameraButton(page, 'Zoom in')).toBeVisible();
  await modeButton(page, 'Info').click();
  await expect(page.locator('#camera-buttons')).toBeHidden();
  await modeButton(page, 'Points').click();
  await expect(cameraButton(page, 'Zoom in')).toBeVisible();
});
