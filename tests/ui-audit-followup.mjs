import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const base = 'http://127.0.0.1:4175/tests/ui-preview/index.html';
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 }, reducedMotion: 'reduce' });
  await page.addInitScript(() => localStorage.setItem('zenflow_onboarding_synced_v1_cd-1', 'true'));
  await page.goto(`${base}?onboarding=linked-other&sync=fail-once`, { waitUntil: 'networkidle' });
  const setup = page.getByRole('region', { name: 'Workspace Setup' });
  await setup.getByText('2/3 complete').waitFor();
  await setup.getByRole('button', { name: 'Finish setup' }).click();
  await setup.getByText('No successful task sync recorded in this session.').waitFor();
  await setup.getByText(/zenFlow controls task titles/).waitFor();
  await setup.getByRole('button', { name: 'Sync Tasks' }).click();
  await setup.getByText('Sent 1 of 2 tasks to ClickUp. 1 failed. Retry to finish syncing.').waitFor();
  assert.equal(await setup.getByText('2/3 complete').count(), 1);
  await setup.getByRole('button', { name: 'Sync Tasks' }).click();
  await setup.waitFor({ state: 'detached' });
  await page.locator('#user-profile-menu-button').click();
  await page.getByRole('menuitem', { name: 'Workspace Setup' }).click();
  await setup.getByText('3/3 complete').waitFor();
  await page.reload({ waitUntil: 'networkidle' });
  await page.locator('#user-profile-menu-button').click();
  await page.getByRole('menuitem', { name: 'Workspace Setup' }).click();
  await setup.getByText('2/3 complete').waitFor();

  const due = page.locator('#task-card-cd-1-t-kiran-2').getByRole('button', { name: /Reschedule deadline for Partner Summit Script Outline/ });
  const dueText = (await due.innerText()).trim();
  assert.ok((await due.getAttribute('aria-label')).includes(dueText));
  const overload = page.getByRole('button', { name: /Sort overloaded first/ });
  const visible = (await overload.innerText()).replace(/\s+/g, ' ').trim();
  assert.equal(await overload.getAttribute('aria-label'), visible);
  await page.close();

  const noStorage = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  await noStorage.addInitScript(() => {
    Storage.prototype.getItem = () => { throw new Error('Storage unavailable'); };
    Storage.prototype.setItem = () => { throw new Error('Storage unavailable'); };
  });
  await noStorage.goto(`${base}?onboarding=fresh`, { waitUntil: 'networkidle' });
  const fresh = noStorage.getByRole('region', { name: 'Workspace Setup' });
  await fresh.getByLabel('Personal ClickUp API token').fill('fixture-key');
  await fresh.getByRole('button', { name: 'Connect' }).click();
  await fresh.getByRole('button', { name: 'Sync Tasks' }).click();
  await fresh.waitFor({ state: 'detached' });
  await noStorage.close();

  const small = await browser.newPage({ viewport: { width: 320, height: 900 }, reducedMotion: 'reduce' });
  await small.goto(base, { waitUntil: 'networkidle' });
  await small.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
  const insideViewport = async locator => {
    const rect = await locator.boundingBox();
    assert.ok(rect && rect.x >= 0 && rect.x + rect.width <= 321, `Control clipped: ${JSON.stringify(rect)}`);
  };
  for (const selector of ['#connection-status-button', '#theme-toggle', '#user-profile-menu-button']) await insideViewport(small.locator(selector));
  await insideViewport(small.getByRole('button', { name: /Design 1/ }).first());
  assert.equal(await small.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  await small.getByRole('button', { name: 'New Brief', exact: true }).first().click();
  const brief = small.getByRole('dialog', { name: 'New Brief' });
  for (const control of [brief.getByRole('button', { name: 'Design', exact: true }), brief.getByRole('tab', { name: /Discipline Specs/ })]) await insideViewport(control);
  await brief.getByRole('tab', { name: /Discipline Specs/ }).focus();
  await small.keyboard.press('ArrowLeft');
  assert.equal(await brief.getByRole('tab', { name: 'Brief & Routing' }).getAttribute('aria-selected'), 'true');
  await small.keyboard.press('Escape');
  await small.locator('#user-profile-menu-button').click();
  await small.getByRole('menuitem', { name: 'Add Team Member' }).click();
  await insideViewport(small.locator('#addmember-admin-label'));
  await small.close();
  console.log('audit follow-up: session sync evidence, partial failure, labels and enlarged layout passed');
} finally {
  await browser.close();
}
