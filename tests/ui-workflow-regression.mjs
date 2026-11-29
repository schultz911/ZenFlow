import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const base = 'http://127.0.0.1:4175/tests/ui-preview/index.html';
const browser = await chromium.launch({ headless: true });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' });
  await page.goto(`${base}?quickAdd=fail-once&reschedule=fail-once`, { waitUntil: 'networkidle' });
  const lane = page.locator('#swimlane-cd-1');
  await lane.getByRole('button', { name: 'Quick add to To Do' }).click();
  const title = lane.getByRole('textbox', { name: 'Quick-add task title' });
  const deadline = lane.getByLabel('Quick-add deadline');
  await title.fill('Regression task');
  await deadline.fill('');
  await title.press('Enter');
  assert.equal(await lane.getByRole('alert').getByText('Choose a deadline.').isVisible(), true);
  assert.equal(await lane.getByText('Regression task', { exact: true }).count(), 0);
  assert.equal(await lane.getByRole('button', { name: 'medium', pressed: true }).count(), 1);
  await deadline.fill('2026-12-31');
  await title.press('Enter');
  await lane.getByRole('alert').getByText(/Could not add the task/).waitFor();
  assert.equal(await title.inputValue(), 'Regression task');
  assert.equal(await deadline.inputValue(), '2026-12-31');
  await title.press('Enter');
  await lane.getByText('Regression task', { exact: true }).waitFor();

  const card = page.locator('#task-card-cd-1-t-kiran-2');
  const trigger = card.getByRole('button', { name: /Reschedule deadline for Partner Summit Script Outline/ });
  await trigger.click();
  const flyout = page.getByRole('dialog', { name: 'Quick reschedule deadline' });
  await flyout.getByRole('button', { name: /Tomorrow/ }).click();
  await flyout.getByRole('alert').getByText(/Could not update the deadline/).waitFor();
  await flyout.getByRole('button', { name: /Tomorrow/ }).click();
  await flyout.waitFor({ state: 'detached' });
  await assertFocus(page, trigger);

  await page.close();
  const movePage = await browser.newPage({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' });
  await movePage.goto(`${base}?move=fail-once`, { waitUntil: 'networkidle' });
  await movePage.locator('#task-card-cd-1-t-kiran-3').getByRole('button', { name: 'Move back to in progress' }).click();
  const deadlineDialog = movePage.getByRole('dialog', { name: 'Deadline required' });
  await deadlineDialog.getByLabel('Select Due Date').fill('2026-12-31');
  await deadlineDialog.getByRole('button', { name: 'Set Deadline & Move' }).click();
  await deadlineDialog.getByRole('alert').getByText(/Could not move the task/).waitFor();
  assert.equal(await deadlineDialog.getByLabel('Select Due Date').inputValue(), '2026-12-31');
  await deadlineDialog.getByRole('button', { name: 'Set Deadline & Move' }).click();
  await deadlineDialog.waitFor({ state: 'detached' });
  await movePage.close();

  const linkPage = await browser.newPage({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' });
  await linkPage.goto(`${base}?move=fail-once`, { waitUntil: 'networkidle' });
  await linkPage.locator('#task-card-cd-1-t-kiran-3').getByRole('button', { name: 'Sent' }).click();
  const linkDialog = linkPage.getByRole('dialog', { name: 'Attach content document link' });
  await linkDialog.getByLabel(/Content Document URL/).fill('https://example.com/document');
  await linkDialog.getByRole('button', { name: /Save Link/ }).click();
  await linkDialog.getByRole('alert').getByText(/Could not move the task/).waitFor();
  assert.equal(await linkDialog.getByLabel(/Content Document URL/).inputValue(), 'https://example.com/document');
  await linkDialog.getByRole('button', { name: /Save Link/ }).click();
  await linkDialog.waitFor({ state: 'detached' });
  await linkPage.close();

  const directMovePage = await browser.newPage({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' });
  await directMovePage.goto(`${base}?move=fail-once`, { waitUntil: 'networkidle' });
  await directMovePage.locator('#task-card-cd-1-t-kiran-2').getByRole('button', { name: 'in progress' }).click();
  const moveAlert = directMovePage.getByRole('alert').filter({ hasText: 'Could not move the task' });
  await moveAlert.waitFor();
  assert.equal(await moveAlert.evaluate(el => getComputedStyle(el).position), 'fixed');
  await moveAlert.getByRole('button', { name: 'Dismiss notice' }).click();
  await moveAlert.waitFor({ state: 'detached' });
  await directMovePage.close();

  const assignPage = await browser.newPage({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' });
  await assignPage.goto(`${base}?move=fail-once`, { waitUntil: 'networkidle' });
  const transfer = await assignPage.evaluateHandle(() => {
    const data = new DataTransfer();
    data.setData('application/json', JSON.stringify({ taskId: 't-pipe-content', status: 'pipeline' }));
    return data;
  });
  await assignPage.locator('#swimlane-cd-1 .board-column-cell').first().dispatchEvent('drop', { dataTransfer: transfer });
  await transfer.dispose();
  const assignDialog = assignPage.getByRole('dialog', { name: 'Assign pipeline task' });
  await assignDialog.getByLabel(/Estimated Time/).fill('4');
  await assignDialog.getByLabel(/^Deadline/).fill('2026-12-31');
  await assignDialog.getByRole('button', { name: 'Assign & Start' }).click();
  await assignDialog.getByRole('alert').getByText(/Could not assign the task/).waitFor();
  assert.equal(await assignDialog.getByLabel(/Estimated Time/).inputValue(), '4');
  assert.equal(await assignDialog.getByLabel(/^Deadline/).inputValue(), '2026-12-31');
  await assignDialog.getByRole('button', { name: 'Assign & Start' }).click();
  await assignDialog.waitFor({ state: 'detached' });
  await assignPage.close();

  const stressPage = await browser.newPage({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' });
  await stressPage.goto(`${base}?fixture=stress`, { waitUntil: 'networkidle' });
  const scrollRow = stressPage.getByRole('region', { name: 'Pipeline cards' });
  await stressPage.getByRole('button', { name: 'Next Pipeline cards' }).click();
  await stressPage.waitForFunction(() => document.querySelector('[aria-label="Pipeline cards"]').scrollLeft > 0);
  await stressPage.getByRole('button', { name: 'Previous Pipeline cards' }).click();
  await stressPage.waitForFunction(() => document.querySelector('[aria-label="Pipeline cards"]').scrollLeft === 0);
  const measured = await scrollRow.evaluate(async row => {
    const original = Element.prototype.getBoundingClientRect;
    let reads = 0;
    Element.prototype.getBoundingClientRect = function () { reads++; return original.call(this); };
    row.scrollLeft = 12000;
    row.dispatchEvent(new Event('scroll'));
    await new Promise(resolve => setTimeout(resolve, 150));
    Element.prototype.getBoundingClientRect = original;
    const outer = original.call(row);
    const visible = Array.from(row.children).flatMap((card, index) => {
      const rect = original.call(card);
      return rect.left >= outer.left - 2 && rect.right <= outer.right + 2 ? [index + 1] : [];
    });
    return { reads, count: row.children.length, first: visible[0], last: visible.at(-1) };
  });
  assert.equal(measured.count, 1002);
  assert.ok(measured.reads < 100, `scroll measured ${measured.reads} elements`);
  if (measured.first) await stressPage.getByText(`${measured.first}–${measured.last} of 1002`, { exact: true }).waitFor();
  await stressPage.close();
  const phone = await browser.newPage({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
  await phone.goto(base, { waitUntil: 'networkidle' });
  await phone.getByRole('button', { name: 'Next cards' }).click();
  await phone.getByRole('button', { name: 'Next cards' }).waitFor({ state: 'hidden' });
  assert.ok(await phone.getByRole('region', { name: 'Pipeline cards' }).evaluate(row => row.scrollLeft > 0));
  await phone.close();
  console.log('workflow: quick-add, rescheduling and failed-move retries passed');
  console.log(`pipeline: ${measured.reads} geometry reads for ${measured.count} cards`);
} finally {
  await browser.close();
}

async function assertFocus(page, locator) {
  await page.waitForFunction(element => document.activeElement === element, await locator.elementHandle());
}
