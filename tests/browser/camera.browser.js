/** The camera buttons, and whether large eggs fit in the picture; where each one moves the camera is tested in tests/camera-moves.test.js. */
import { test, expect } from '@playwright/test';
import { openPage, expectNoErrors, pictureOfView, eggIsCut, modeButton } from './open-page.js';

const cameraButton = (page, name) => page.getByRole('group', { name: 'Camera' }).getByRole('button', { name, exact: true });

let pageErrors;
test.beforeEach(async ({ page }) => {
  pageErrors = await openPage(page);
});
test.afterEach(async ({ page }) => {
  await expectNoErrors(page, pageErrors);
});

const NAMES = ['Turn left', 'Turn right', 'Turn up', 'Turn down', 'Zoom in', 'Zoom out', 'Move left', 'Move right', 'Move up', 'Move down'];
for (const name of NAMES) {
  test(`${name} works from the keyboard, and Reset view undoes it`, async ({ page }) => {
    const start = await pictureOfView(page);
    if (name.startsWith('Move')) {
      await cameraButton(page, 'Move the view with the arrows').focus();
      await page.keyboard.press('Enter');
    }
    // The unit tests check the moves by these keys
    await expect(cameraButton(page, name)).toHaveAttribute('data-camera', name.replace('Turn ', '').replace(' ', '-').toLowerCase());
    await cameraButton(page, name).focus();
    await page.keyboard.press('Enter');
    await expect.poll(async () => start.equals(await pictureOfView(page))).toBe(false);

    await cameraButton(page, 'Reset view').focus();
    await page.keyboard.press('Enter');
    await expect.poll(async () => start.equals(await pictureOfView(page))).toBe(true);
  });
}

/** Coast for a second after Reset: the view must stay at the start, not only pass through it. */
async function expectResetToHold(page, start) {
  expect(start.equals(await pictureOfView(page))).toBe(false);
  await cameraButton(page, 'Reset view').press('Enter');
  await page.waitForTimeout(1000);
  expect(start.equals(await pictureOfView(page))).toBe(true);
}

test('Reset view holds right after auto-rotate, and undoes the tumble', async ({ page }) => {
  const start = await pictureOfView(page);
  const rotateButton = page.getByRole('button', { name: 'Rotate', exact: true });
  await rotateButton.click();
  await page.waitForTimeout(1500);
  await rotateButton.click();
  await expectResetToHold(page, start);
});

for (const button of ['left', 'right']) {
  test(`Reset view holds right after a drag with the ${button} mouse button`, async ({ page }) => {
    const start = await pictureOfView(page);
    await page.mouse.move(500, 250);
    await page.mouse.down({ button });
    await page.mouse.move(620, 280, { steps: 4 });
    await page.mouse.up({ button });
    await expectResetToHold(page, start);
  });
}

test('the arrows change between turning and moving the view', async ({ page }) => {
  const toggle = cameraButton(page, 'Move the view with the arrows');
  await expect(toggle).toHaveAttribute('aria-pressed', 'false');
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-pressed', 'true');
  await expect(cameraButton(page, 'Move left')).toBeVisible();
  await expect(cameraButton(page, 'Turn left')).toHaveCount(0);
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-pressed', 'false');
  await expect(cameraButton(page, 'Turn left')).toBeVisible();
  await expect(cameraButton(page, 'Move left')).toHaveCount(0);
});

test('the longest egg fits in the picture, also after Reset and on a phone, and the default egg looks as before', async ({ page }) => {
  const start = await pictureOfView(page);
  const lengthSlider = page.getByRole('slider', { name: 'Egg length (L)' });
  await lengthSlider.fill('20');
  await expect.poll(async () => start.equals(await pictureOfView(page))).toBe(false);
  expect(await eggIsCut(page)).toBe(false);
  // The check does see an egg that is cut
  for (let press = 0; press < 3; press++) await cameraButton(page, 'Zoom in').press('Enter');
  await expect.poll(() => eggIsCut(page)).toBe(true);
  await cameraButton(page, 'Reset view').press('Enter');
  await expect.poll(() => eggIsCut(page)).toBe(false);

  await lengthSlider.fill('8');
  await expect.poll(async () => start.equals(await pictureOfView(page))).toBe(true);

  await lengthSlider.fill('20');
  await page.setViewportSize({ width: 320, height: 568 });
  await expect.poll(() => eggIsCut(page)).toBe(false);
});

test('the zoom of the visitor is kept when the egg gets too long and short again', async ({ page }) => {
  const start = await pictureOfView(page);
  await cameraButton(page, 'Zoom in').press('Enter');
  await expect.poll(async () => start.equals(await pictureOfView(page))).toBe(false);
  await page.waitForTimeout(500);
  const zoomed = await pictureOfView(page);

  const lengthSlider = page.getByRole('slider', { name: 'Egg length (L)' });
  await lengthSlider.fill('20');
  await expect.poll(async () => zoomed.equals(await pictureOfView(page))).toBe(false);
  await lengthSlider.fill('8');
  await expect.poll(async () => zoomed.equals(await pictureOfView(page))).toBe(true);
});

test('a broad egg fits when the picture gets narrow', async ({ page }) => {
  const start = await pictureOfView(page);
  await page.getByRole('slider', { name: 'B: maximum breadth of the egg' }).fill('10');
  // Drawn 100 ms later; only after that the change of the window is on its own
  await expect.poll(async () => start.equals(await pictureOfView(page))).toBe(false);
  await page.setViewportSize({ width: 320, height: 900 });
  await expect(page.locator('#viewport canvas')).toHaveCSS('width', '320px');
  await expect.poll(() => eggIsCut(page)).toBe(false);
});

test('the camera buttons are gone while the Info page is open', async ({ page }) => {
  await expect(cameraButton(page, 'Zoom in')).toBeVisible();
  await modeButton(page, 'Info').click();
  await expect(page.locator('#camera-buttons')).toBeHidden();
  await modeButton(page, 'Points').click();
  await expect(cameraButton(page, 'Zoom in')).toBeVisible();
});
