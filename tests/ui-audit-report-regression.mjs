import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright';

const base = 'http://127.0.0.1:4175/tests/ui-preview/index.html';
const browser = await chromium.launch();

try {
  const desktop = await browser.newPage({ viewport: { width: 1440, height: 760 }, reducedMotion: 'reduce', forcedColors: 'active' });
  await desktop.clock.setFixedTime(new Date('2026-11-26T07:00:00Z'));
  await desktop.goto(base);
  await desktop.locator('#tab-content').click();
  const selectionRule = desktop.locator('#tab-content .team-discipline-marker');
  assert.equal(await selectionRule.evaluate(el => getComputedStyle(el).borderBlockEndWidth), '2px');
  assert.equal(await desktop.locator('.workspace-jump-bar a[aria-current]').evaluate(el => getComputedStyle(el).textDecorationLine), 'underline');

  const sort = desktop.getByRole('button', { name: /Sort overloaded first/ });
  await sort.focus();
  const scroller = desktop.locator('.workspace-scroll');
  const scrollBefore = await scroller.evaluate(el => el.scrollTop);
  await desktop.keyboard.press('Enter');
  await desktop.getByRole('button', { name: /Sorted/, pressed: true }).waitFor();
  assert.equal(await desktop.locator('[id^="swimlane-"][tabindex="-1"]').first().getAttribute('id'), 'swimlane-u-content');
  assert.equal(await scroller.evaluate(el => el.scrollTop), scrollBefore);
  assert.equal(await desktop.evaluate(() => {
    const el = document.activeElement;
    const rect = el.getBoundingClientRect();
    return el.getAttribute('aria-pressed') === 'true'
      && el.contains(document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2));
  }), true);

  await desktop.getByRole('button', { name: 'View Analytics' }).click();
  const analytics = desktop.getByRole('dialog', { name: 'Workspace analytics' });
  await analytics.getByRole('button', { name: 'Date Range' }).click();
  const start = analytics.getByLabel('Analytics start date');
  const end = analytics.getByLabel('Analytics end date');
  await start.fill('2025-01-01');
  await analytics.getByText('Live · 2026-11-26', { exact: true }).waitFor();
  await analytics.getByText(/Headline utilization, time totals and efficiency are as of 2026-11-26/).waitFor();
  for (const date of ['2025-01-09', '2025-01-08']) {
    await end.fill('2026-01-08');
    await start.fill(date);
    await analytics.getByText('No historical snapshot was saved for this period.').waitFor();
    await end.fill('2026-01-09');
    await analytics.getByText('Locked snapshot · 2026-01-09').waitFor();
    assert.equal(await analytics.getByText(/No snapshot was saved for the end/).count(), 0);
  }
  await end.fill('2026-11-26');
  await start.fill('2026-11-26');
  await end.fill('2027-11-27');
  await analytics.getByText('Choose an end date within 366 days of today, including today.').waitFor();
  assert.equal(await end.getAttribute('aria-invalid'), 'true');
  await end.fill('2027-11-26');
  await analytics.getByText(/Headline utilization, time totals and efficiency are as of 2026-11-26/).waitFor();
  await desktop.keyboard.press('Escape');
  await analytics.waitFor({ state: 'hidden' });

  const mobile = await browser.newPage({ viewport: { width: 390, height: 790 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce', forcedColors: 'active' });
  await mobile.goto(`${base}?theme=dark`);
  const mobileDisciplines = mobile.locator('.mobile-team-navigation');
  await mobileDisciplines.getByRole('button', { name: /^Content/ }).tap();
  assert.equal(await mobileDisciplines.getByRole('button', { pressed: true }).locator('.team-discipline-marker').evaluate(el => getComputedStyle(el).borderBlockEndWidth), '2px');

  await mobile.getByRole('button', { name: 'More actions for Ava Writer' }).tap();
  await mobile.getByRole('menuitem', { name: 'Edit Member Profile' }).tap();
  const edit = mobile.getByRole('dialog', { name: 'Edit team member' });
  const fetchMembers = edit.getByRole('button', { name: 'Fetch from ClickUp' });
  if (await fetchMembers.count()) await fetchMembers.tap();
  const input = edit.getByRole('combobox', { name: 'ClickUp Member Mapping' });
  await input.focus();
  const list = edit.getByRole('listbox');
  const memberOption = list.getByRole('option', { name: /Kiran S/ });
  await memberOption.waitFor();
  const resetOption = list.getByRole('option', { name: /No ClickUp Mapping/ });
  assert.ok((await resetOption.boundingBox()).height >= 44);
  assert.deepEqual(await list.getByRole('option').evaluateAll(options => options.map(el => el.tabIndex)), [-1, -1]);
  await mobile.keyboard.press('Tab');
  await list.waitFor({ state: 'hidden' });
  assert.match(await mobile.evaluate(() => document.activeElement.textContent), /Task Remapping Tool/);
  await input.focus();
  await input.fill('no fixture member');
  await list.getByText(/No ClickUp members match/).waitFor();
  await mobile.keyboard.press('Escape');
  await list.waitFor({ state: 'hidden' });
  assert.equal(await edit.isVisible(), true);
  await input.fill('Kiran');
  await input.press('ArrowDown');
  assert.equal(await input.getAttribute('aria-activedescendant'), await memberOption.getAttribute('id'));
  await input.press('Enter');
  const change = edit.getByRole('button', { name: 'Change', exact: true });
  await change.waitFor();
  assert.equal(await change.evaluate(el => document.activeElement === el), true);
  await change.tap();
  await list.getByRole('option', { name: /No ClickUp Mapping/ }).tap();
  assert.equal(await input.getAttribute('aria-expanded'), 'false');
  await mobile.keyboard.press('Escape');
  await edit.waitFor({ state: 'hidden' });

  for (const [page, selector] of [[desktop, '#export-workspace-btn'], [mobile, '#mobile-actions-menu-btn']]) {
    const trigger = page.locator(selector);
    await trigger.press('Enter');
    const downloading = page.waitForEvent('download');
    await page.getByRole('menuitem', { name: 'Export Excel Report' }).press('Enter');
    const file = await downloading;
    assert.match(file.suggestedFilename(), /^zenflow-workspace-\d{4}-\d{2}-\d{2}\.xlsx$/);
    assert.equal((await readFile(await file.path())).subarray(0, 4).toString('hex'), '504b0304');
    assert.equal(await trigger.evaluate(el => document.activeElement === el), true);
  }
  console.log('Current audit: date boundaries, focus, forced colors, ClickUp combobox and workbook download passed');
} finally {
  await browser.close();
}
