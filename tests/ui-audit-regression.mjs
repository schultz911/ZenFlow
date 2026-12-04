import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const base = 'http://127.0.0.1:4175/tests/ui-preview/index.html';
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
  await page.goto(`${base}?onboarding=fresh`, { waitUntil: 'networkidle' });
  const setup = page.getByRole('region', { name: 'Workspace Setup' });
  const key = setup.getByLabel('Personal ClickUp API token');
  await key.fill('invalid');
  await setup.getByRole('button', { name: 'Connect' }).click();
  await setup.getByRole('alert').getByText(/ClickUp rejected this API token.*then try again/).waitFor();
  assert.equal(await key.getAttribute('aria-invalid'), 'true');
  assert.equal(await key.getAttribute('aria-describedby'), 'onboarding-key-error');
  await setup.getByRole('button', { name: 'Skip for now' }).click();
  await page.locator('#user-profile-menu-button').click();
  await page.getByRole('menuitem', { name: 'Add Team Member' }).click();
  const member = page.getByRole('dialog', { name: 'Add team member' });
  assert.equal(await member.getByRole('checkbox', { name: 'Administrator Privileges' }).count(), 1);
  assert.match(await member.getByRole('checkbox', { name: 'Administrator Privileges' }).getAttribute('aria-describedby'), /admin-description/);
  await page.keyboard.press('Escape');
  await member.waitFor({ state: 'detached' });

  const lane = page.locator('#swimlane-u-content');
  const first = lane.locator('#task-card-u-content-t-ava-3');
  const second = lane.locator('#task-card-u-content-t-ava-4');
  const order = () => lane.locator('[id^="task-card-u-content-t-ava-"]').evaluateAll(els => els.filter(e => ['task-card-u-content-t-ava-3', 'task-card-u-content-t-ava-4'].includes(e.id)).map(e => e.id));
  assert.deepEqual(await order(), ['task-card-u-content-t-ava-3', 'task-card-u-content-t-ava-4']);
  const action = first.getByRole('button', { name: 'Actions for Product Architecture Blog Series' });
  await action.focus();
  await action.press('Enter');
  await page.getByRole('menuitem', { name: 'Move later' }).press('Enter');
  await lane.getByRole('status').getByText(/moved later to position 2/).waitFor();
  assert.deepEqual(await order(), ['task-card-u-content-t-ava-4', 'task-card-u-content-t-ava-3']);
  assert.equal(await action.evaluate(el => document.activeElement === el), true);
  await second.getByRole('button', { name: 'Actions for Analyst Briefing Messaging Pack' }).click();
  await page.getByRole('menuitem', { name: 'Move later' }).click();
  await lane.getByRole('status').getByText(/moved later to position 2/).waitFor();
  assert.deepEqual(await order(), ['task-card-u-content-t-ava-3', 'task-card-u-content-t-ava-4']);
  const dated = lane.locator('#task-card-u-content-t-active');
  await dated.getByRole('button', { name: 'Actions for Homepage Narrative Rewrite' }).click();
  assert.equal(await page.getByRole('menuitem', { name: /Move (earlier|later)/ }).count(), 0);
  await page.keyboard.press('Escape');
  const indicatorColors = () => page.evaluate(() => {
    const colors = getComputedStyle(document.documentElement);
    return ['--success-indicator', '--warning-indicator', '--danger-indicator'].map(name => colors.getPropertyValue(name).trim());
  });
  assert.match(await page.locator('body').evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--accent-ink').trim()), /#1d4ed8/i);
  assert.deepEqual(await indicatorColors(), ['oklch(59.6% .145 163.225)', 'oklch(66.6% .179 58.318)', 'oklch(57.7% .245 27.325)']);
  await page.locator('#theme-toggle').click();
  assert.match(await page.locator('body').evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--accent-ink').trim()), /oklch\(70\.7%/i);
  assert.deepEqual(await indicatorColors(), ['oklch(76.5% .177 163.223)', 'oklch(82.8% .189 84.429)', 'oklch(70.4% .191 22.216)']);
  await page.close();

  const failed = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await failed.goto(`${base}?move=fail-once`, { waitUntil: 'networkidle' });
  await failed.locator('#task-card-u-content-t-ava-3').getByRole('button', { name: 'Actions for Product Architecture Blog Series' }).click();
  await failed.getByRole('menuitem', { name: 'Move later' }).click();
  await failed.getByRole('alert').getByText('Could not reorder the task. Please try again.').waitFor();
  await failed.close();

  const context = await browser.newContext({ viewport: { width: 768, height: 900 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });
  const tablet = await context.newPage();
  await tablet.goto(base, { waitUntil: 'networkidle' });
  const target = tablet.locator('#swimlane-u-content').getByRole('button', { name: 'Quick add to To Do' });
  const rect = await target.boundingBox();
  assert.ok(rect.width >= 44 && rect.height >= 44, JSON.stringify(rect));
  assert.equal(await tablet.evaluate(() => matchMedia('(pointer: coarse)').matches), true);
  const reduced = await tablet.evaluate(() => {
    const probe = document.createElement('div');
    probe.className = 'transition-colors animate-spin';
    document.body.appendChild(probe);
    const style = getComputedStyle(probe);
    const result = { duration: style.transitionDuration, animation: style.animationName, properties: style.transitionProperty };
    probe.remove();
    return result;
  });
  assert.equal(reduced.duration, '0.12s');
  assert.equal(reduced.animation, 'none');
  assert.match(reduced.properties, /color/);
  await tablet.locator('#task-card-u-content-t-ava-3').getByRole('button', { name: 'Actions for Product Architecture Blog Series' }).tap();
  await tablet.getByRole('menuitem', { name: 'Move later' }).tap();
  await tablet.locator('#swimlane-u-content').getByRole('status').getByText(/moved later/).waitFor();
  await context.close();
  const loadFailure = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await loadFailure.route('**/src/components/AnalyticsModal.tsx*', route => route.abort());
  await loadFailure.goto(base, { waitUntil: 'networkidle' });
  await loadFailure.getByRole('button', { name: 'View Analytics' }).click();
  const failure = loadFailure.getByRole('alert').filter({ hasText: 'Could not load analytics' });
  await failure.waitFor();
  assert.equal(await loadFailure.getByRole('region', { name: 'Team overview' }).isVisible(), true);
  await failure.getByRole('button', { name: 'Dismiss' }).click();
  assert.equal(await failure.count(), 0);
  await loadFailure.close();
  console.log('audit: named permission, setup announcements, ordering, failure recovery, theme and coarse touch targets passed');
} finally {
  await browser.close();
}
