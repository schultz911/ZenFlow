import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const base = 'http://127.0.0.1:4175/tests/ui-preview/index.html?fixture=audit-corrections';
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1366, height: 768 }, reducedMotion: 'reduce' });
page.setDefaultTimeout(5000);

const assertVisibleFocus = async locator => {
  assert.ok(await locator.evaluate(element => {
    const { left, right, top, bottom } = element.getBoundingClientRect();
    return document.activeElement === element && top >= 0 && bottom <= innerHeight
      && element.contains(document.elementFromPoint((left + right) / 2, (top + bottom) / 2));
  }));
};

try {
  for (const [width, height, theme, forcedColors] of [
    [1366, 768, 'light', 'none'],
    [1093, 545, 'dark', 'none'],
    [911, 454, 'light', 'none'],
    [683, 341, 'dark', 'active'],
  ]) {
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ forcedColors });
    await page.goto(`${base}&theme=${theme}`);
    await page.getByRole('region', { name: 'Urgent deadlines' }).waitFor();
    const toggle = page.getByRole('button', { name: 'Toggle dark mode', exact: true });
    assert.equal(await toggle.getAttribute('aria-pressed'), String(theme === 'dark'));
    await toggle.press('Space');
    assert.equal(await toggle.getAttribute('aria-pressed'), String(theme !== 'dark'));
    assert.equal(await page.locator('html').evaluate(element => element.classList.contains('dark')), theme !== 'dark');

    const trigger = page.locator('#user-profile-menu-button');
    const menu = page.getByRole('menu', { name: 'User menu' });
    const first = menu.getByRole('menuitem', { name: 'Approve request for applicant-1@example.com' });
    const lastApplicant = menu.getByRole('menuitem', { name: 'Approve request for applicant-8@example.com' });
    const signOut = menu.getByRole('menuitem', { name: 'Sign Out' });
    await trigger.press('Enter');
    await assertVisibleFocus(first);
    await page.keyboard.press('Tab');
    await assertVisibleFocus(menu.getByRole('menuitem', { name: 'Dismiss request for applicant-1@example.com' }));
    for (let i = 0; i < 13; i++) await page.keyboard.press('ArrowDown');
    await assertVisibleFocus(lastApplicant);
    await page.keyboard.press('End');
    await assertVisibleFocus(signOut);
    await page.keyboard.press('ArrowUp');
    await assertVisibleFocus(menu.getByRole('menuitem', { name: 'Help', exact: true }));
    await page.keyboard.press('Home');
    await assertVisibleFocus(first);
    await page.keyboard.press('Escape');
    await menu.waitFor({ state: 'hidden' });
    await assertVisibleFocus(trigger);

    if (height <= 454) {
      await trigger.click();
      const bounds = await menu.boundingBox();
      await page.mouse.move(bounds.x + bounds.width - 18, bounds.y + bounds.height - 18);
      await page.mouse.wheel(0, 1200);
      await page.waitForFunction(element => {
        const { x, y, width, height } = element.getBoundingClientRect();
        return element.contains(document.elementFromPoint(x + width / 2, y + height / 2));
      }, await signOut.elementHandle());
      await signOut.click({ trial: true });
      await page.keyboard.press('Escape');
    }
  }

  await page.setViewportSize({ width: 1280, height: 720 });
  await page.emulateMedia({ forcedColors: 'none' });
  await page.goto(base);
  const dialog = page.getByRole('dialog', { name: 'Adjust billable hours' });
  const apply = dialog.getByRole('button', { name: 'Apply Correction' });
  const reason = dialog.getByRole('textbox', { name: /Reason for Adjustment/ });
  const openCorrection = async taskId => {
    const card = page.locator(`#task-card-cd-1-${taskId}`);
    await card.getByRole('button', { name: /billable duration/i }).click();
    await dialog.waitFor();
    return card;
  };
  const stopped = await openCorrection('t-kiran-3');
  await dialog.getByText('1m 29s', { exact: true }).waitFor();
  assert.ok(await apply.isDisabled());
  await reason.fill('Reason only');
  await reason.press('Enter');
  assert.ok(await apply.isDisabled());
  assert.ok(await dialog.isVisible());
  assert.match(await stopped.getByRole('button', { name: /billable duration/i, includeHidden: true }).getAttribute('title'), /1m 29s/);
  await dialog.locator('#billablehoursmodal-minutes').fill('2');
  assert.ok(await apply.isEnabled());
  await dialog.locator('#billablehoursmodal-minutes').fill('1');
  assert.ok(await apply.isDisabled());
  await dialog.getByRole('button', { name: 'Add 15m' }).click();
  await apply.click();
  await dialog.waitFor({ state: 'hidden' });
  assert.match(await stopped.getByRole('button', { name: /billable duration/i }).getAttribute('title'), /16m 0s/);

  const subMinute = await openCorrection('t-kiran-2');
  await dialog.getByText('19s', { exact: true }).waitFor();
  assert.ok(await apply.isDisabled());
  await dialog.getByRole('button', { name: 'Reset to 0h' }).click();
  await apply.click();
  await dialog.waitFor({ state: 'hidden' });
  await subMinute.getByRole('button', { name: /Log billable hours/ }).waitFor();

  const running = await openCorrection('t-kiran-1');
  const clock = running.getByRole('button', { name: /billable duration/i, includeHidden: true });
  const clockBefore = await clock.getAttribute('title');
  await reason.fill('Running timer note only');
  await reason.press('Enter');
  assert.ok(await apply.isDisabled());
  await dialog.getByRole('button', { name: 'Cancel', exact: true }).click();
  await page.getByRole('button', { name: 'Discard', exact: true }).click();
  await dialog.waitFor({ state: 'hidden' });
  const clockElement = await clock.elementHandle();
  await page.waitForFunction(({ element, initial }) => {
    const seconds = title => {
      const [, minutes, seconds] = title.match(/(\d+)m (\d+)s/);
      return Number(minutes) * 60 + Number(seconds);
    };
    return seconds(element.title) >= seconds(initial) + 9;
  }, { element: clockElement, initial: clockBefore }, { timeout: 12000 });
  await openCorrection('t-kiran-1');
  await dialog.locator('#billablehoursmodal-minutes').fill('8');
  await apply.click();
  await dialog.waitFor({ state: 'hidden' });
  assert.match(await clock.getAttribute('title'), /8m [0-9]s/);
  await page.waitForFunction(element => /8m [1-9]\d?s/.test(element.title), clockElement, { timeout: 15000 });

  await page.locator('#task-card-u-content-t-ava-3').getByRole('button', { name: /^in progress$/i }).press('Enter');
  const wip = page.getByRole('dialog', { name: 'Work in progress limit' });
  for (const title of ['Homepage Narrative Rewrite', 'Enterprise Security Whitepaper', 'Customer Onboarding Email Flow']) {
    const row = wip.getByRole('group', { name: title });
    await row.getByRole('button', { name: `To Do: ${title}` }).waitFor();
    await row.getByRole('button', { name: `Sent: ${title}` }).waitFor();
  }

  console.log('Audit corrections passed at four laptop viewport sizes with keyboard, pointer and forced colors');
} finally {
  await browser.close();
}
