import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const url = 'http://127.0.0.1:4175/tests/ui-preview/index.html';
const browser = await chromium.launch();

try {
  const auth = await browser.newPage({ reducedMotion: 'reduce' });
  await auth.clock.install();
  for (const [scenario, outcomes] of [
    ['error', ['Google sign-in was interrupted. Try again.']],
    ['request', ['Access Request Submitted', 'Access Request Already Pending']],
  ]) {
    await auth.goto(`${url}?auth=${scenario}`);
    const dialog = auth.getByRole('dialog', { name: 'Sign in to zenFlow' });
    const google = dialog.locator('#google-signin-button');
    for (const outcome of outcomes) {
      await google.press('Enter');
      await dialog.getByRole('status').getByText('Verifying Google sign-in.').waitFor();
      assert.equal(await google.getAttribute('aria-disabled'), 'true');
      assert.equal(await google.evaluate(el => document.activeElement === el), true);
      assert.notEqual(await dialog.getAttribute('aria-busy'), 'true');
      await google.press('Enter');
      if (scenario === 'error') await dialog.focus();
      await auth.clock.fastForward(600);
      await dialog.getByRole(scenario === 'error' ? 'alert' : 'status').getByText(outcome, { exact: true }).waitFor();
      assert.equal(await google.getAttribute('aria-busy'), 'false');
      assert.equal(await google.evaluate(el => document.activeElement === el), true);
    }
    await google.press('Escape');
    assert.equal(await dialog.isVisible(), true);
  }

  const desktop = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce', timezoneId: 'Asia/Kolkata' });
  await desktop.clock.setFixedTime(new Date('2026-11-29T09:00:00Z'));
  await desktop.goto(url);
  const task = desktop.locator('#task-card-cd-1-t-kiran-3');
  await task.getByRole('button', { name: 'Move back to in progress' }).click();
  const deadline = desktop.getByRole('dialog', { name: 'Deadline required' });
  const date = deadline.getByLabel('Select Due Date');
  const move = deadline.getByRole('button', { name: 'Set Deadline & Move' });
  await date.fill('2026-11-28');
  await move.press('Enter');
  await deadline.getByRole('alert').getByText('Choose today or a later date.').waitFor();
  assert.equal(await date.inputValue(), '2026-11-28');
  assert.equal(await date.evaluate(el => document.activeElement === el), true);
  const stage = () => task.evaluate(el => el.closest('.board-column-cell').querySelector('h4').textContent.trim());
  assert.equal(await stage(), 'In Review');
  await date.fill('2026-11-29');
  await move.press('Enter');
  await deadline.waitFor({ state: 'hidden' });
  assert.equal(await stage(), 'In Progress');
  await task.getByRole('button', { name: /Nov 29.*Reschedule deadline/ }).waitFor();

  const phone = await browser.newPage({ viewport: { width: 320, height: 406 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });
  await phone.clock.setFixedTime(new Date('2026-11-29T09:00:00Z'));
  await phone.goto(`${url}?theme=dark`);
  await phone.locator('#mobile-actions-menu-btn').tap();
  await phone.getByRole('menuitem', { name: 'View Analytics' }).tap();
  const analytics = phone.getByRole('dialog', { name: 'Workspace analytics' });
  await analytics.getByRole('button', { name: 'Date Range' }).tap();
  await analytics.getByLabel('Analytics end date').fill('2027-01-17');
  await analytics.getByLabel('Analytics scope').selectOption('user');
  await analytics.getByLabel('Analytics member').selectOption('u-design');
  const results = analytics.getByRole('region', { name: 'Analytics results' });
  assert.ok(await results.evaluate(el => el.clientHeight > 0));
  await analytics.getByText(/Underutilized Employees/).tap();
  const more = analytics.getByText('31 more dates', { exact: true });
  const january = analytics.locator('time[datetime="2027-01-01"]');
  assert.equal(await january.isVisible(), false);
  await more.press('Enter');
  await january.waitFor({ state: 'visible' });
  assert.equal(await january.innerText(), 'Jan 1, 2027');
  assert.equal(await more.evaluate(el => el.parentElement.querySelectorAll('time').length), 31);
  await more.press('Space');
  await january.waitFor({ state: 'hidden' });
  await analytics.getByRole('button', { name: 'Close', exact: true }).tap();
  await analytics.waitFor({ state: 'hidden' });

  await phone.setViewportSize({ width: 320, height: 680 });
  await phone.locator('#team-pipeline-body .task-card').first().getByRole('button', { name: /^Assign / }).tap();
  const assignment = phone.getByRole('dialog', { name: 'Assign task' });
  await phone.addStyleTag({ content: 'html { font-size: 200% !important; }' });
  const help = assignment.getByRole('button', { name: 'About assignment load points' });
  await help.tap();
  const explanation = assignment.locator(`[id="${await help.getAttribute('aria-controls')}"]`);
  await explanation.waitFor({ state: 'visible' });
  assert.equal(await explanation.evaluate(el => {
    const rect = el.getBoundingClientRect();
    const hit = document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2);
    return rect.left >= 0 && rect.right <= innerWidth && rect.top >= 0 && rect.bottom <= innerHeight
      && !el.closest('[inert]') && el.contains(hit);
  }), true);
  assert.ok((await help.boundingBox()).height >= 44);
  await explanation.getByRole('button', { name: 'Close metric help' }).tap();
  await explanation.waitFor({ state: 'hidden' });
  await help.press('Enter');
  await explanation.waitFor({ state: 'visible' });
  await phone.keyboard.press('Escape');
  await explanation.waitFor({ state: 'hidden' });
  assert.equal(await assignment.isVisible(), true);
  assert.equal(await help.evaluate(el => document.activeElement === el), true);

  console.log('Audit regression: sign-in announcements and focus, deadline validation, short Analytics, full date disclosure, and enlarged metric help passed');
} finally {
  await browser.close();
}
