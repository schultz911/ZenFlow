import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const browser = await chromium.launch({ headless: true });
try {
  for (const [mode, selector, value] of [
    ['task', '#task-title-input', 'Draft title'],
    ['assignment', '#taskassignmentmodal-field-2', '17'],
    ['duplicate', '#duplicatetaskmodal-field-3', 'Draft subtask'],
    ['billable', '#billablehoursmodal-field-2', 'Draft reason'],
    ['member', '#addmember-name', 'Draft member name'],
  ]) {
    const page = await browser.newPage();
    await page.goto(`http://127.0.0.1:4175/tests/ui-preview/draft-check.html?mode=${mode}`);
    const field = page.locator(selector);
    await field.waitFor();
    await field.fill(value);
    await page.evaluate(() => window.fixtureChange());
    await page.waitForTimeout(150);
    assert.equal(await field.inputValue(), value, `${mode}: draft lost on update`);
    if (mode === 'task') {
      await page.locator('#task-submit-button').click();
      assert.match(await page.locator('[role="alert"]').first().innerText(), /changed while you were editing/);
      assert.equal(await field.inputValue(), value);
    }
    if (mode === 'billable') {
      await page.getByRole('button', { name: 'Add 15m' }).click();
      await page.getByRole('button', { name: /apply correction/i }).click();
      assert.match(await page.locator('[role="alert"]').first().innerText(), /changed while you were editing/);
      assert.equal(await field.inputValue(), value);
    }
    await page.evaluate(() => window.fixtureReopen());
    await page.waitForTimeout(300);
    assert.notEqual(await field.inputValue(), value, `${mode}: reopening did not reset draft`);
    console.log(`${mode}: draft preserved; reopen resets`);
    await page.close();
  }
  const page = await browser.newPage();
  await page.goto('http://127.0.0.1:4175/tests/ui-preview/draft-check.html?mode=links');
  const dialog = page.getByRole('dialog', { name: 'Reference links' });
  await dialog.waitFor();
  await page.keyboard.press('Escape');
  await dialog.waitFor({ state: 'hidden' });
  const opener = page.getByRole('button', { name: 'Open references' });
  await opener.click();
  await dialog.waitFor();
  const devtools = await page.context().newCDPSession(page);
  const { nodes } = await devtools.send('Accessibility.getFullAXTree');
  assert.equal(nodes.some(node => !node.ignored && node.name?.value === 'Open references'), false,
    'Background is exposed in the accessibility tree while modal is open');
  await page.getByRole('button', { name: 'Add Link' }).click();
  await page.locator('#reference').press('Escape');
  assert.equal(await dialog.isVisible(), true, 'Escape in the link editor closed the whole dialog');
  assert.equal(await page.getByRole('button', { name: 'Add Link' }).evaluate(el => el === document.activeElement), true);
  await page.getByRole('button', { name: 'Add Link' }).click();
  await page.locator('#reference').fill('ftp://example.com/file');
  await page.getByRole('button', { name: 'Save' }).click();
  assert.match(await page.getByRole('alert').innerText(), /valid URL/);
  assert.equal(await page.locator('#reference').inputValue(), 'ftp://example.com/file');
  assert.equal(await page.locator('#reference').evaluate(el => el.validity.valid), false);
  await page.locator('#reference').fill('https://example.com/file');
  await page.locator('#reference').press('Enter');
  assert.equal(await page.getByRole('button', { name: 'Add Link' }).evaluate(el => el === document.activeElement), true, 'Adding a link should restore focus');
  await page.getByRole('button', { name: 'Add Link' }).click();
  await page.locator('#reference').fill('https://example.com/second');
  await page.locator('#reference').press('Enter');
  await page.getByRole('button', { name: 'Remove link https://example.com/second' }).click();
  assert.equal(await page.getByRole('button', { name: 'Add Link' }).evaluate(el => el === document.activeElement), true, 'Removing a link should restore focus');
  await page.getByRole('button', { name: 'Save' }).click();
  assert.equal(await page.locator('output').innerText(), 'https://example.com/file');
  await page.keyboard.press('Escape');
  await dialog.waitFor({ state: 'hidden' });
  assert.equal(await opener.evaluate(el => el === document.activeElement), true);
  console.log('reference links: invalid draft blocks save, Escape stays local, and closing restores focus');
  await page.close();

  const picker = await browser.newPage();
  await picker.goto('http://127.0.0.1:4175/tests/ui-preview/draft-check.html?mode=picker');
  const input = picker.getByRole('combobox');
  await input.focus();
  for (let i = 0; i < 18; i++) await input.press('ArrowDown');
  const visibleActive = await input.evaluate(element => {
    const list = document.getElementById(element.getAttribute('aria-controls'));
    const option = document.getElementById(element.getAttribute('aria-activedescendant'));
    if (!list || !option) return false;
    const a = list.getBoundingClientRect(), b = option.getBoundingClientRect();
    return b.top >= a.top && b.bottom <= a.bottom;
  });
  assert.equal(visibleActive, true, 'Keyboard-selected member must be visible in the list');
  await picker.close();
} finally { await browser.close(); }
