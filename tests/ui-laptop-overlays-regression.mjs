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
  await verifyRowMenus();
  await verifyDialogRecovery();
  await verifyPurgeAtZoomSize();
  console.log('Laptop overlay regressions passed');
} finally {
  await browser.close();
}

async function verifyRowMenus() {
  const page = await browser.newPage({ viewport: { width: 1366, height: 768 }, reducedMotion: 'reduce' });
  await page.goto(base);
  const task = page.locator('#task-card-cd-1-t-kiran-2');
  const brief = page.locator('#team-pipeline-body .task-card').first();
  const member = page.locator('#member-actions-btn-u-content');
  for (const [trigger, action, dialogName] of [
    [task.getByRole('button', { name: /^Actions for/ }), 'Edit Details', 'Task details'],
    [brief.getByRole('button', { name: /^Actions for/ }), 'Edit Brief', 'Task details'],
    [member, 'Edit Member Profile', 'Edit team member'],
  ]) {
    const menu = page.getByRole('menu');
    for (const direction of ['Tab', 'Shift+Tab']) {
      await trigger.focus();
      await page.keyboard.press(direction);
      const neighbor = await page.locator(':focus').elementHandle();
      assert.ok(neighbor);
      await trigger.press('Enter');
      const firstItem = menu.getByRole('menuitem').first();
      await firstItem.waitFor();
      await page.waitForFunction(el => document.activeElement === el, await firstItem.elementHandle());
      await page.keyboard.press(direction);
      await menu.waitFor({ state: 'hidden' });
      assert.equal(await neighbor.evaluate(el => document.activeElement === el), true);
    }
    await trigger.press('Enter');
    await menu.getByRole('menuitem', { name: action, exact: true }).press('Enter');
    const dialog = page.getByRole('dialog', { name: dialogName, exact: true });
    await dialog.waitFor();
    await page.keyboard.press('Escape');
    await dialog.waitFor({ state: 'hidden' });
    assert.ok(await isFocused(trigger));
  }

  const actions = task.getByRole('button', { name: /^Actions for/ });
  await actions.press('Enter');
  await page.getByRole('menuitem', { name: 'Delete Task' }).press('Enter');
  const deletion = page.getByRole('dialog', { name: 'Delete Task' });
  await deletion.getByRole('button', { name: 'Delete Task' }).press('Enter');
  await deletion.waitFor({ state: 'hidden' });
  assert.ok(await isFocused(page.locator('#swimlane-cd-1')));

  await page.emulateMedia({ forcedColors: 'active' });
  for (const form of ['add', 'edit']) {
    await page.goto(base);
    if (form === 'add') {
      await page.locator('#user-profile-menu-button').click();
      await page.getByRole('menuitem', { name: 'Add Team Member' }).click();
    } else {
      await member.click();
      await page.getByRole('menuitem', { name: 'Edit Member Profile' }).click();
    }
    const dialog = page.getByRole('dialog');
    const content = dialog.getByRole('button', { name: /^Content/ });
    const design = dialog.getByRole('button', { name: /^Design/ });
    await design.click();
    await dialog.getByRole('textbox', { name: 'Full Name' }).focus();
    assert.equal(await design.getAttribute('aria-pressed'), 'true');
    assert.equal(await design.locator('svg.lucide-check').isVisible(), true);
    assert.equal(await content.locator('svg.lucide-check').count(), 0);
  }
  await page.close();
}

async function verifyDialogRecovery() {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, reducedMotion: 'reduce' });
  await page.goto(base);
  await page.getByRole('button', { name: 'View Analytics' }).click();
  const analytics = page.getByRole('dialog', { name: 'Workspace analytics' });
  await analytics.getByRole('button', { name: 'Date Range' }).click();
  await analytics.getByLabel('Analytics end date').fill('1800-01-01');
  await analytics.getByRole('button', { name: 'Jump to Today' }).press('Enter');
  assert.ok(await isFocused(analytics.getByRole('button', { name: 'Today', exact: true, pressed: true })));

  await page.goto(`${base}?clickupErrors=once`);
  await page.getByRole('button', { name: 'New Brief', exact: true }).click();
  const brief = page.getByRole('dialog', { name: 'New Brief' });
  await brief.getByRole('button', { name: /ClickUp Destination/ }).click();
  const space = brief.locator('#disciplinetaskmodal-clickup-space');
  const folder = brief.locator('#disciplinetaskmodal-clickup-folder');
  const list = brief.locator('#disciplinetaskmodal-clickup-list');
  await space.selectOption('sp-1');
  const hierarchyError = brief.getByRole('alert').filter({ hasText: 'Could not load ClickUp folders and lists' });
  await hierarchyError.getByRole('button', { name: 'Retry' }).press('Enter');
  await hierarchyError.waitFor({ state: 'hidden' });
  assert.ok(await isFocused(space));
  await folder.selectOption('f-1');
  await list.selectOption('l-1');
  const typesError = brief.getByRole('alert').filter({ hasText: 'Could not load ClickUp task types' });
  await typesError.getByRole('button', { name: 'Retry' }).press('Enter');
  await typesError.waitFor({ state: 'hidden' });
  assert.ok(await isFocused(list));

  await page.goto(`${base}?move=fail-once`);
  await page.locator('#task-card-cd-1-t-kiran-3').getByRole('button', { name: 'Sent' }).click();
  const link = page.getByRole('dialog', { name: 'Attach content document link' });
  const field = link.getByLabel(/Content Document URL/);
  const submit = link.getByRole('button', { name: /Save Link/ });
  await field.fill('https://example.com/document');
  await submit.press('Enter');
  await link.getByRole('alert').waitFor();
  assert.ok(await isFocused(submit));
  assert.equal(await field.inputValue(), 'https://example.com/document');
  await page.keyboard.press('Enter');
  await link.waitFor({ state: 'detached' });
  await page.close();
}

async function verifyPurgeAtZoomSize() {
  // A 1280 × 720 laptop at 200% zoom has a 640 × 360 CSS pixel viewport.
  const page = await browser.newPage({ viewport: { width: 640, height: 360 }, forcedColors: 'active', reducedMotion: 'reduce' });
  await page.goto(base);
  await page.locator('#connection-status-button').click();
  await page.getByRole('button', { name: /Cloud Storage \(Firestore\)/ }).click();
  await page.getByRole('button', { name: 'Purge Database', exact: true }).click();
  const purge = page.getByRole('dialog', { name: 'Purge Database' });
  const bounds = await purge.boundingBox();
  assert.ok(bounds);
  const hold = purge.getByRole('button', { name: /Hold to purge database/ });
  const typed = purge.getByRole('button', { name: /Prefer typing PURGE/ });
  await page.mouse.move(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2);
  await page.mouse.wheel(0, -550);
  await page.waitForFunction(el => el.getBoundingClientRect().bottom <= innerHeight, await hold.elementHandle());
  assert.ok(await isUncovered(hold));
  await page.mouse.wheel(0, 550);
  await page.waitForFunction(el => {
    const r = el.getBoundingClientRect();
    return el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
  }, await typed.elementHandle());
  assert.ok(await isUncovered(purge.getByRole('button', { name: 'Cancel', exact: true })));
  await typed.click();
  await purge.getByRole('textbox', { name: /Type PURGE/ }).fill('PURGE');
  await purge.getByRole('button', { name: 'Confirm Purge' }).click();
  await purge.getByText('Database purged successfully.').waitFor();
  await page.close();
}
