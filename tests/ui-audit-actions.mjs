import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright';

const base = 'http://127.0.0.1:4175/tests/ui-preview/index.html';
const browser = await chromium.launch();

async function closeDialog(page, dialog) {
  await page.keyboard.press('Escape');
  await dialog.waitFor({ state: 'hidden' });
}

async function checkFocus(locator) {
  assert.equal(await locator.evaluate(el => el === document.activeElement), true);
}

async function checkControlFits(locator) {
  await locator.scrollIntoViewIfNeeded();
  assert.equal(await locator.evaluate(el => {
    const target = el.getBoundingClientRect();
    let left = 0;
    let right = innerWidth;
    for (let parent = el.parentElement; parent; parent = parent.parentElement) {
      if (getComputedStyle(parent).overflowX !== 'visible') {
        const bounds = parent.getBoundingClientRect();
        left = Math.max(left, bounds.left);
        right = Math.min(right, bounds.right);
      }
    }
    return target.width > 0 && target.left >= left - 1 && target.right <= right + 1;
  }), true, 'Control must fit within the viewport and clipping ancestors');
}

try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
  await page.goto(base);
  const setup = page.getByRole('region', { name: 'Workspace Setup' });
  await setup.getByRole('button', { name: /^Skip for now/ }).waitFor();
  const shortcuts = page.getByRole('dialog', { name: 'Keyboard shortcuts' });
  const openShortcuts = async () => {
    await page.locator('#user-profile-menu-button').click();
    await page.getByRole('menuitem', { name: 'Keyboard Shortcuts' }).click();
  };
  await openShortcuts();
  const preference = shortcuts.getByRole('checkbox', { name: 'Enable single-key shortcuts' });
  assert.equal(await preference.isChecked(), true);
  await preference.uncheck();
  await closeDialog(page, shortcuts);
  await page.reload();
  await openShortcuts();
  assert.equal(await preference.isChecked(), false, 'Disabled shortcuts persist across reload');
  await closeDialog(page, shortcuts);
  for (const key of ['n', 'a', 'f', '2', '3', '/', '?']) await page.keyboard.press(key);
  assert.equal(await page.getByRole('dialog').count(), 0);
  assert.equal(await page.locator('#free-pool-trigger').getAttribute('aria-expanded'), 'false');
  assert.equal(await page.locator('#tab-all').getAttribute('aria-pressed'), 'true');
  assert.equal(await page.locator('#task-search-input').getAttribute('aria-keyshortcuts'), null);
  const newBrief = page.getByRole('dialog', { name: 'New Brief' });
  await page.getByRole('button', { name: 'New Brief', exact: true }).first().click();
  await newBrief.waitFor();
  await closeDialog(page, newBrief);
  await openShortcuts();
  await preference.check();
  await closeDialog(page, shortcuts);
  await page.keyboard.press('n');
  await newBrief.waitFor();
  await closeDialog(page, newBrief);
  await page.close();

  for (const width of [390, 1440]) {
    const exportPage = await browser.newPage({ viewport: { width, height: 844 } });
    await exportPage.goto(base);
    const trigger = exportPage.locator(width < 640 ? '#mobile-actions-menu-btn' : '#export-workspace-btn');
    const menu = exportPage.getByRole('menu', { name: width < 640 ? 'Analytics and export actions' : 'Export options' });
    await trigger.press('Enter');
    const downloaded = exportPage.waitForEvent('download');
    await menu.getByRole('menuitem', { name: 'Export workspace backup (JSON)' }).press('Enter');
    const file = await downloaded;
    assert.match(file.suggestedFilename(), /^zenflow-workspace-backup-.*\.json$/);
    const payload = JSON.parse(await readFile(await file.path(), 'utf8'));
    assert.ok(Array.isArray(payload.users) && Array.isArray(payload.tasks));
    await checkFocus(trigger);

    await trigger.press('Enter');
    await menu.getByRole('menuitem', { name: 'Download audit stream (NDJSON)' }).press('Enter');
    await checkFocus(trigger);
    await exportPage.close();
  }

  const tickerPage = await browser.newPage({ viewport: { width: 650, height: 770 } });
  await tickerPage.goto(base);
  const ticker = tickerPage.locator('#urgent-task-list');
  const originals = ticker.locator('button:not([aria-hidden=true])');
  await tickerPage.getByRole('button', { name: 'Pause urgent tasks ticker' }).waitFor();
  const insideStrip = item => item.evaluate(el => {
    const target = el.getBoundingClientRect();
    const strip = el.closest('#urgent-task-list').getBoundingClientRect();
    return target.left >= strip.left - 1 && target.right <= strip.right + 1;
  });
  for (const time of [0, 14000, 29000]) {
    await tickerPage.locator('header .mobile-team-navigation button').last().focus();
    await ticker.evaluate((el, offset) => { el.firstElementChild.getAnimations()[0].currentTime = offset; }, time);
    await tickerPage.keyboard.press('Tab');
    await checkFocus(originals.first());
    assert.equal(await ticker.evaluate(el => getComputedStyle(el.firstElementChild).animationName), 'none');
    assert.equal(await insideStrip(originals.first()), true);
    await tickerPage.keyboard.press('Tab');
    await checkFocus(originals.last());
    assert.equal(await insideStrip(originals.last()), true);
    await tickerPage.keyboard.press('Shift+Tab');
    await checkFocus(originals.first());
    assert.equal(await insideStrip(originals.first()), true);
  }
  await tickerPage.emulateMedia({ reducedMotion: 'reduce' });
  assert.equal(await ticker.locator('button[aria-hidden=true]:visible').count(), 0);
  await tickerPage.close();

  for (const theme of ['light', 'dark']) {
    const phone = await browser.newPage({
      viewport: { width: 320, height: 700 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce',
    });
    await phone.goto(base + '?fixture=large&theme=' + theme);
    const pool = phone.locator('#free-pool-trigger');
    await pool.tap();
    const members = phone.getByRole('list', { name: 'Free Pool members' });
    assert.equal(await phone.evaluate(() => document.documentElement.scrollWidth), 320);
    await members.scrollIntoViewIfNeeded();
    const bounds = await members.boundingBox();
    const touch = await phone.context().newCDPSession(phone);
    const y = bounds.y + bounds.height / 2;
    await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: bounds.x + bounds.width - 30, y }] });
    for (let step = 1; step <= 8; step++) {
      await touch.send('Input.dispatchTouchEvent', {
        type: 'touchMove', touchPoints: [{ x: bounds.x + bounds.width - 30 - step * 23, y }],
      });
    }
    await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await phone.waitForFunction(() => document.querySelector('.free-pool-members').scrollLeft > 0);
    assert.equal(await phone.evaluate(() => document.documentElement.scrollWidth), 320);
    await pool.tap();

    await phone.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
    await phone.locator('#connection-status-button').tap();
    const compliance = phone.getByRole('dialog', { name: 'Database & Compliance' });
    for (const [section, control] of [
      [/Cloud Storage \(Firestore\)/, 'Refresh database status'],
      [/ClickUp API Integration/, 'Disconnect'],
      [/SOC2 Compliance Audit Stream/, 'View Log'],
    ]) {
      const toggle = compliance.getByRole('button', { name: section });
      await toggle.tap();
      await checkControlFits(compliance.getByRole('button', { name: control, exact: true }));
      await toggle.tap();
    }
    await closeDialog(phone, compliance);
    await phone.locator('[data-pipeline-task]').first().getByRole('button', { name: /^Assign / }).tap();
    const assignment = phone.getByRole('dialog', { name: 'Assign task' });
    const help = assignment.getByRole('button', { name: 'About assignment load points' });
    await checkControlFits(help);
    await help.tap();
    assert.equal(await help.getAttribute('aria-expanded'), 'true');
    await checkControlFits(assignment.getByRole('button', { name: 'Save estimates in Pipeline' }));
    await phone.close();
  }
  console.log('audit actions: shortcut preference, ticker focus, exports, Free Pool touch, and enlarged controls passed');
} finally {
  await browser.close();
}
