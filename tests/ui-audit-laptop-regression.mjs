import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const base = 'http://127.0.0.1:4175/tests/ui-preview/index.html';
const browser = await chromium.launch();

const isFocused = locator => locator.evaluate(element => element === document.activeElement);
const isUncovered = locator => locator.evaluate(element => {
  const rect = element.getBoundingClientRect();
  return element.contains(document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2));
});
const contrast = ([foreground, background]) => {
  const luminance = color => {
    const channels = color.match(/\d+/g).slice(0, 3).map(channel => {
      const value = Number(channel) / 255;
      return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
  };
  const values = [luminance(foreground), luminance(background)];
  return (Math.max(...values) + 0.05) / (Math.min(...values) + 0.05);
};

try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, reducedMotion: 'reduce' });
  page.setDefaultTimeout(8000);
  for (const [width, height] of [[1280, 720], [1366, 768], [1440, 900]]) {
    await page.setViewportSize({ width, height });
    await page.goto(`${base}?fixture=large`);
    await page.locator('#theme-toggle').focus();
    for (const direction of ['Tab', 'Shift+Tab']) {
      let quickAdds = 0;
      for (let step = 0; step < 145; step++) {
        await page.keyboard.press(direction);
        const focusedQuickAdd = page.locator('button[aria-label^="Quick add to "]:focus');
        if (await focusedQuickAdd.count()) {
          quickAdds++;
          assert.ok(await isUncovered(focusedQuickAdd), `${width}×${height}: ${direction} left a lane control covered`);
        }
      }
      assert.ok(quickAdds > 0, `${direction} did not reach any lane controls`);
    }
  }

  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto(base);
  const exportTrigger = page.locator('#export-workspace-btn');
  const exportMenu = page.getByRole('menu', { name: 'Export options' });
  const setup = page.getByRole('button', { name: 'Finish setup' });
  await exportTrigger.press('Enter');
  assert.ok(await isFocused(exportMenu.getByRole('menuitem', { name: 'Export Excel Report' })));
  await page.keyboard.press('End');
  assert.ok(await isFocused(exportMenu.getByRole('menuitem', { name: 'Download audit stream (NDJSON)' })));
  await page.keyboard.press('Tab');
  await exportMenu.waitFor({ state: 'detached' });
  assert.ok(await isFocused(setup));
  assert.ok(await isUncovered(setup));
  for (const key of ['Shift+Tab', 'Escape']) {
    await exportTrigger.press('Enter');
    await exportMenu.waitFor();
    await page.keyboard.press(key);
    await exportMenu.waitFor({ state: 'detached' });
    assert.ok(await isFocused(exportTrigger));
  }

  for (const [theme, forcedColors] of [['light', 'none'], ['dark', 'none'], ['dark', 'active']]) {
    await page.emulateMedia({ forcedColors });
    await page.goto(`${base}?theme=${theme}`);
    await page.locator('#workload-btn-cd-1').click();
    const chart = page.getByRole('dialog', { name: 'Member workload' });
    const count = chart.locator('svg g[aria-label*=": 0 completed"] text').first();
    const [fill, plot, opacity] = await count.evaluate(element => [
      getComputedStyle(element).fill,
      getComputedStyle(element.ownerSVGElement.parentElement).backgroundColor,
      getComputedStyle(element).opacity,
    ]);
    assert.equal(opacity, '1');
    assert.ok(contrast([fill, plot]) >= 4.5, `${theme}, forced colors ${forcedColors}: chart contrast`);
    await page.keyboard.press('Escape');
    await chart.waitFor({ state: 'detached' });
    await page.getByRole('searchbox', { name: 'Search tasks, members, clients, and projects' }).fill('no such fixture match');
    const selected = page.getByRole('button', { name: 'All (0 matches)', pressed: true });
    await selected.waitFor();
    if (forcedColors === 'active') {
      assert.equal(await selected.evaluate(element => getComputedStyle(element).textDecorationLine), 'underline');
    } else {
      const colors = await selected.evaluate(element => {
        const style = getComputedStyle(element);
        return [style.color, style.backgroundColor];
      });
      assert.ok(contrast(colors) >= 4.5, `${theme}: selected filter contrast`);
    }
  }

  await page.goto(`${base}?theme=dark&delete=fail-once`);
  const card = page.locator('#task-card-cd-1-t-kiran-2');
  await card.getByRole('button', { name: 'Partner Summit Script Outline', exact: true }).click();
  const details = page.getByRole('dialog', { name: 'Task details' });
  const title = page.locator('#task-title-input');
  await title.fill('Draft title');
  const form = page.locator('#task-modal-tabpanel');
  const scrollTop = await form.evaluate(element => {
    element.scrollTop = element.scrollHeight;
    return element.scrollTop;
  });
  assert.ok(scrollTop > 0);
  const trigger = details.getByRole('button', { name: 'Delete task', exact: true });
  const confirmation = page.getByRole('dialog', { name: 'Delete task', exact: true });
  const cancel = confirmation.getByRole('button', { name: 'Cancel' });
  const confirm = confirmation.getByRole('button', { name: 'Delete Task', exact: true });
  for (const dismiss of [() => cancel.press('Escape'), () => cancel.click()]) {
    await trigger.press('Enter');
    await cancel.waitFor();
    assert.ok(await isFocused(cancel));
    assert.ok(await isUncovered(confirm));
    assert.ok(await page.locator('#task-modal').evaluate(element => Boolean(element.closest('[inert]'))));
    await dismiss();
    await confirmation.waitFor({ state: 'detached' });
    assert.ok(await isFocused(trigger));
    assert.equal(await title.inputValue(), 'Draft title');
    assert.equal(await form.evaluate(element => element.scrollTop), scrollTop);
  }
  await trigger.press('Enter');
  await confirm.press('Enter');
  await confirmation.getByRole('alert').getByText('Preview delete rejected').waitFor();
  assert.equal(await title.inputValue(), 'Draft title');
  await confirm.press('Enter');
  await confirmation.waitFor({ state: 'detached' });
  await details.waitFor({ state: 'detached' });
  await card.waitFor({ state: 'detached' });

  await page.goto(base);
  await page.locator('#member-actions-btn-cd-1').click();
  await page.getByRole('menuitem', { name: 'Add Ongoing Task' }).click();
  const ongoingTitle = page.getByLabel('Ongoing task name');
  const addOngoing = page.getByRole('button', { name: 'Add Ongoing', exact: true });
  const emptyNameError = page.getByRole('alert').getByText('Enter an ongoing task name.');
  await ongoingTitle.press('Enter');
  await emptyNameError.waitFor();
  assert.ok(await isFocused(ongoingTitle));
  assert.equal(await ongoingTitle.getAttribute('aria-invalid'), 'true');
  await ongoingTitle.fill('  ');
  await emptyNameError.waitFor({ state: 'detached' });
  await addOngoing.click();
  await emptyNameError.waitFor();
  assert.ok(await isFocused(ongoingTitle));
  await ongoingTitle.fill('Keep this Ongoing draft');
  assert.equal(await ongoingTitle.getAttribute('aria-invalid'), null);
  const designTab = page.locator('#tab-design');
  await designTab.click();
  const discard = page.getByRole('alertdialog', { name: 'Discard Ongoing draft' });
  await discard.waitFor();
  await page.keyboard.press('a');
  await page.keyboard.press('3');
  assert.equal(await page.getByRole('dialog', { name: 'Workspace analytics' }).count(), 0);
  assert.equal(await designTab.getAttribute('aria-pressed'), 'false');
  await page.keyboard.press('Escape');
  await discard.waitFor({ state: 'detached' });
  assert.equal(await ongoingTitle.inputValue(), 'Keep this Ongoing draft');
  await designTab.click();
  await discard.getByRole('button', { name: 'Discard', exact: true }).click();
  await page.keyboard.press('3');
  await page.waitForFunction(() => document.querySelector('#tab-design')?.getAttribute('aria-pressed') === 'true');

  // 1280 × 720 at 125% browser zoom.
  await page.setViewportSize({ width: 1024, height: 576 });
  await page.goto(`${base}?theme=dark&fixture=audit-corrections&dismiss=fail-once`);
  const profile = page.locator('#user-profile-menu-button');
  const request = page.getByRole('menuitem', { name: 'Dismiss request for applicant-1@example.com' });
  const dismissRequest = page.getByRole('alertdialog', { name: 'Dismiss access request?' });
  await profile.press('Enter');
  const pendingEmail = page.getByText('applicant-1@example.com', { exact: true });
  assert.ok(await pendingEmail.evaluate(element => element.scrollWidth <= element.clientWidth));
  await request.press('Enter');
  assert.ok(await isFocused(dismissRequest.getByRole('button', { name: 'Cancel', exact: true })));
  await dismissRequest.getByText('applicant-1@example.com', { exact: true }).waitFor();
  await page.keyboard.press('Escape');
  await dismissRequest.waitFor({ state: 'detached' });
  assert.ok(await isFocused(profile));
  await profile.press('Enter');
  await request.press('Enter');
  const dismissButton = dismissRequest.getByRole('button', { name: 'Dismiss request', exact: true });
  await dismissButton.press('Enter');
  const dismissError = dismissRequest.getByRole('alert');
  await dismissError.getByText('Could not dismiss the request. Try again.').waitFor();
  const errorColors = await dismissError.evaluate(element => [
    getComputedStyle(element).color, getComputedStyle(element.closest('[role=alertdialog]')).backgroundColor,
  ]);
  assert.ok(contrast(errorColors) >= 4.5);
  await dismissButton.press('Enter');
  await dismissRequest.waitFor({ state: 'detached' });
  await profile.press('Enter');
  assert.equal(await request.count(), 0);
  await page.keyboard.press('Escape');

  for (const theme of ['light', 'dark']) {
    await page.goto(`${base}?theme=${theme}&scope=clusters`);
    const field = page.locator('#task-search-input');
    const fieldColors = await field.evaluate(element => {
      const style = getComputedStyle(element);
      return [style.borderColor, style.backgroundColor];
    });
    assert.ok(contrast(fieldColors) >= 3);
    const filters = page.getByRole('group', { name: 'Filter Pipeline briefs' });
    for (const label of ['All', 'Unassigned', 'Assigned']) {
      const filter = filters.getByRole('button', { name: new RegExp('^' + label + ' ') });
      await filter.click();
      assert.equal(await filter.getAttribute('aria-pressed'), 'true');
      assert.equal(await filter.evaluate(element => getComputedStyle(element).textDecorationLine), 'none');
    }

    await page.evaluate(() => { document.documentElement.dir = 'rtl'; });
    const board = page.locator('#board-selector-btn');
    await board.press('Enter');
    const menuBox = await page.getByRole('menu', { name: 'Select Team Board' }).boundingBox();
    const boardBox = await board.boundingBox();
    assert.ok(Math.abs(menuBox.x + menuBox.width - boardBox.x - boardBox.width) < 1);
    await page.keyboard.press('Escape');
  }

  await page.goto(`${base}?scope=clusters`);
  const board = page.locator('#board-selector-btn');
  const boardMenu = page.getByRole('menu', { name: 'Select Team Board' });
  await board.press('Enter');
  await page.keyboard.press('ArrowDown');
  assert.ok(await isFocused(boardMenu.getByRole('menuitemradio', { name: "Kiran S's Team" })));
  await page.keyboard.press('Tab');
  await boardMenu.waitFor({ state: 'detached' });
  assert.ok(await isFocused(page.getByRole('button', { name: 'View Analytics', exact: true })));
  await board.press('Enter');
  await page.keyboard.press('End');
  assert.ok(await isFocused(boardMenu.getByRole('menuitemradio', { name: "Other Director's Team" })));
  await page.keyboard.press('Shift+Tab');
  await boardMenu.waitFor({ state: 'detached' });
  assert.ok(await isFocused(board));

  await page.goto(`${base}?scope=clusters`);
  await page.getByRole('button', { name: 'New Brief', exact: true }).click();
  const brief = page.getByRole('dialog', { name: 'New Brief' });
  const create = brief.getByRole('button', { name: 'Create Brief' });
  const cluster = brief.getByLabel(/^Cluster/);
  await create.press('Enter');
  await brief.getByRole('alert').getByText('Choose a cluster before creating a brief.').waitFor();
  assert.ok(await isFocused(cluster));
  await cluster.selectOption('cd-1');
  await brief.getByRole('tab', { name: /Discipline Specs/ }).click();
  await create.press('Enter');
  await brief.getByRole('alert').getByText('Enter a deliverable title.').waitFor();
  assert.ok(await isFocused(brief.getByRole('textbox', { name: /Deliverable Title/ })));

  await page.goto(`${base}?fixture=audit-corrections`);
  await page.clock.install();
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000));
  const timer = page.locator('#task-card-cd-1-t-kiran-1').getByRole('button', { name: /billable duration/i });
  await timer.press('Enter');
  const correction = page.getByRole('dialog', { name: 'Adjust billable hours' });
  const minutes = correction.getByRole('spinbutton', { name: 'Minutes', exact: true });
  await minutes.focus();
  await page.clock.fastForward(80);
  assert.ok(await isFocused(minutes));
  await page.clock.resume();

  console.log('Laptop audit regressions passed');
} finally {
  await browser.close();
}
