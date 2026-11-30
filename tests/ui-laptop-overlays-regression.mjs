import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const base = 'http://127.0.0.1:4175/tests/ui-preview/index.html';
const browser = await chromium.launch();
const page = await browser.newPage({ reducedMotion: 'reduce' });
page.setDefaultTimeout(5000);

const isFocused = locator => locator.evaluate(element => element === document.activeElement);
const isUncovered = locator => locator.evaluate(element => {
  const { left, right, top, bottom } = element.getBoundingClientRect();
  return element.contains(document.elementFromPoint((left + right) / 2, (top + bottom) / 2));
});

try {
  for (const [width, height, theme, forcedColors] of [
    [1280, 720, 'light', 'none'],
    [911, 454, 'dark', 'none'],
    [683, 340, 'light', 'active'],
  ]) {
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ forcedColors });
    await page.goto(`${base}?theme=${theme}&fixture=free-pool-briefs`);
    await page.locator('#free-pool-trigger').click();
    const picker = page.getByRole('button', { name: 'Assign brief for Mia Designer' });
    const menu = page.getByRole('menu', { name: 'Select brief to assign to Mia Designer' });
    const items = menu.getByRole('menuitem');
    await picker.press('Enter');
    await items.first().waitFor();
    const firstItem = await items.first().elementHandle();
    await page.waitForFunction(item => item === document.activeElement, firstItem);
    assert.equal(await items.count(), 30);
    assert.ok(await menu.evaluate(element => {
      const { top, bottom } = element.getBoundingClientRect();
      return top >= 0 && bottom <= innerHeight && element.scrollHeight > element.clientHeight;
    }));
    assert.ok(await isUncovered(picker));
    await page.keyboard.press('End');
    assert.ok(await isFocused(items.last()));
    assert.ok(await isUncovered(items.last()));
    await page.keyboard.press('ArrowDown');
    assert.ok(await isFocused(items.first()));
    assert.ok(await isUncovered(items.first()));
    await page.keyboard.press('End');
    await page.keyboard.press('Home');
    assert.ok(await isFocused(items.first()));
    await page.keyboard.press('Escape');
    await menu.waitFor({ state: 'detached' });
    assert.ok(await isFocused(picker));

    await picker.click();
    const bounds = await menu.boundingBox();
    await page.mouse.move(bounds.x + 20, bounds.y + 40);
    await page.mouse.wheel(0, 1800);
    const menuElement = await menu.elementHandle();
    await page.waitForFunction(element => element.scrollTop + element.clientHeight >= element.scrollHeight - 1, menuElement);
    assert.ok(await isUncovered(items.last()));
    await items.last().click();
    await page.getByRole('dialog', { name: 'Assign task' }).getByRole('heading', { name: 'Design brief 29' }).waitFor();

    await page.goto(`${base}?theme=${theme}&fixture=audit-corrections`);
    const trigger = page.locator('#user-profile-menu-button');
    const profile = page.getByRole('menu', { name: 'User menu' });
    await trigger.press('Enter');
    await page.keyboard.press('End');
    assert.ok(await isUncovered(profile.getByRole('menuitem', { name: 'Sign Out' })));
    await page.keyboard.press('Tab');
    await profile.waitFor({ state: 'detached' });
    const destination = page.locator(':focus');
    assert.ok(await isUncovered(destination));
    assert.notEqual(await destination.getAttribute('id'), 'user-profile-menu-button');

    await trigger.press('Enter');
    await page.keyboard.press('Shift+Tab');
    await profile.waitFor({ state: 'detached' });
    assert.ok(await isFocused(trigger));
    await trigger.press('Enter');
    await trigger.click();
    await profile.waitFor({ state: 'detached' });
  }

  await page.setViewportSize({ width: 1366, height: 768 });
  await page.emulateMedia({ forcedColors: 'none' });
  await page.goto(`${base}?scope=clusters`);
  const cluster = page.locator('#board-selector-btn');
  const clusters = page.getByRole('menu', { name: 'Select Team Board' });
  await cluster.press('ArrowDown');
  assert.ok(await isFocused(clusters.getByRole('menuitemradio', { name: 'All Clusters (Superadmin)', checked: true })));
  await page.keyboard.press('End');
  const other = clusters.getByRole('menuitemradio', { name: "Other Director's Team", checked: false });
  assert.ok(await isFocused(other));
  await page.keyboard.press('Enter');
  await clusters.waitFor({ state: 'detached' });
  assert.ok(await isFocused(cluster));
  assert.equal(await cluster.innerText(), "Other Director's Team");
  await cluster.press('ArrowUp');
  assert.ok(await isFocused(clusters.getByRole('menuitemradio', { name: "Other Director's Team", checked: true })));
  assert.equal(await clusters.getByRole('menuitemradio', { checked: true }).count(), 1);

  await page.goto(base);
  await page.clock.install();
  const card = page.locator('#task-card-cd-1-t-kiran-2');
  const reschedule = card.getByRole('button', { name: /Reschedule deadline/ });
  const flyout = page.getByRole('dialog', { name: 'Quick reschedule deadline' });
  const undo = page.getByRole('button', { name: 'Undo', exact: true });
  const dismiss = page.getByRole('button', { name: 'Dismiss notification', exact: true });
  const changeDeadline = async () => {
    await reschedule.press('Enter');
    await flyout.getByRole('textbox', { name: 'Pick Date', exact: true }).waitFor();
    await flyout.getByRole('button', { name: 'In 3 days +3d' }).click();
    await undo.waitFor();
    assert.ok(await isFocused(reschedule));
  };
  const originalName = await reschedule.getAttribute('aria-label');
  await changeDeadline();
  await undo.focus();
  await page.clock.fastForward(6500);
  assert.ok(await isFocused(undo));
  await page.keyboard.press('Enter');
  await undo.waitFor({ state: 'detached' });
  assert.ok(await isFocused(reschedule));
  await page.waitForFunction(({ element, name }) => element.getAttribute('aria-label') === name,
    { element: await reschedule.elementHandle(), name: originalName });

  await changeDeadline();
  await dismiss.focus();
  await page.clock.fastForward(6500);
  assert.ok(await isFocused(dismiss));
  await page.keyboard.press('Enter');
  await dismiss.waitFor({ state: 'detached' });
  assert.ok(await isFocused(reschedule));

  await reschedule.press('Enter');
  await flyout.getByRole('button', { name: 'Tomorrow +1d' }).click();
  await undo.waitFor();
  await undo.focus();
  await reschedule.focus();
  await page.clock.fastForward(6500);
  await undo.waitFor({ state: 'detached' });
  assert.ok(await isFocused(reschedule));
  console.log('Laptop overlay regressions passed');
} finally {
  await browser.close();
}
