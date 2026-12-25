// Optional browser acceptance: npm install --no-save playwright && npx playwright install chromium
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const path = require('node:path');

// Keep test runs (and any local history in the sidebar) out of published screenshots.
const output = path.join('test-results', 'screenshots');

async function settle(page) {
  await page.mouse.move(0, 0);
  await page.locator('#toast-region .toast').first().waitFor({ state: 'detached' });
  await page.evaluate(() => document.fonts.ready);
}

// End at a complete row, even when text wraps differently on another OS.
async function captureThrough(page, name, lastRow, padding = 0) {
  await lastRow.waitFor();
  await settle(page);
  const height = await lastRow.evaluate((row, extra) =>
    Math.ceil(row.getBoundingClientRect().bottom + window.scrollY + extra), padding);
  await page.setViewportSize({ width: page.viewportSize().width, height });
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  await page.screenshot({ path: path.join(output, name), animations: 'disabled' });
}

(async () => {
  const browser = await chromium.launch({ headless: true,
    ...(process.env.EF_BROWSER_CHANNEL ? { channel: process.env.EF_BROWSER_CHANNEL } : {}) });
  const page = await browser.newPage({
    viewport: { width: 1200, height: 960 }, deviceScaleFactor: 2, reducedMotion: 'reduce',
  });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('dialog', dialog => dialog.accept());
  const base = process.env.EF_TEST_URL || 'http://127.0.0.1:8000';
  await page.goto(base, { waitUntil: 'networkidle' });
  await page.locator('#question').fill('如何追溯 RAG 回答中的引用？');
  await page.locator('#start-research').click();
  await page.locator('#approval-panel').waitFor({ state: 'visible', timeout: 20000 });
  await page.locator('#approval-feedback').fill('重点说明怎样从引用定位到原文。');
  await page.locator('#approval-feedback').blur();
  await settle(page);
  await page.locator('#approval-panel').screenshot({ path: path.join(output, 'approval.png') });
  await page.locator('#accept-approval').click();
  await page.waitForFunction(() => document.getElementById('run-status').textContent === '已完成', null, { timeout: 30000 });
  const citation = page.locator('#report-content .citation-button').first();
  const evidenceId = (await citation.innerText()).slice(1, -1);
  await citation.click();
  const card = page.locator('.evidence-card:focus');
  if (await card.getAttribute('id') !== 'evidence-' + evidenceId) {
    throw new Error('Citation did not open its evidence card');
  }
  await settle(page);
  await page.locator('.evidence-card.highlight').waitFor({ state: 'detached' });
  await card.screenshot({ path: path.join(output, 'evidence.png') });
  await page.locator('[data-tab="trace"]').click();
  await page.locator('[data-tab="report"]').click();
  const download = page.waitForEvent('download');
  await page.locator('#export-report').click();
  if (!(await download).suggestedFilename().endsWith('.md')) throw new Error('Markdown export failed');
  await captureThrough(page, 'workspace.png', page.locator('#workflow'), 10);
  await page.locator('[data-view="evaluations"]').click();
  const summary = page.locator('.eval-summary-grid');
  await summary.waitFor();
  const cases = page.locator('.eval-case');
  const rows = Math.min(await cases.count(), 6);
  await captureThrough(page, 'evaluation.png', rows ? cases.nth(rows - 1) : summary);
  await page.locator('[data-view="workspace"]').click();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.locator('#mobile-backdrop').waitFor({ state: 'hidden' });
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 2);
  if (overflow) throw new Error('Mobile viewport overflows horizontally');
  await captureThrough(page, 'mobile.png', page.locator('#workflow'), 10);
  await page.locator('#mobile-menu').click();
  await page.locator('[data-view="knowledge"]').click();
  await page.locator('#view-knowledge').waitFor({ state: 'visible' });
  await page.setViewportSize({ width: 1200, height: 960 });
  await page.locator('#document-title').fill('Browser acceptance fixture');
  await page.locator('#document-content').fill('Browser fixture for checkpoint recovery and evidence retrieval. <script>window.bad=1</script>');
  await page.locator('#add-document').click();
  await page.getByRole('button', { name: '删除文档 Browser acceptance fixture' }).waitFor();
  await page.getByRole('button', { name: '删除文档 Browser acceptance fixture' }).click();
  await page.getByRole('button', { name: '删除文档 Browser acceptance fixture' }).waitFor({ state: 'detached' });
  if (await page.evaluate(() => window.bad)) throw new Error('Untrusted document HTML executed');
  await page.locator('[data-view="memory"]').click();
  await page.locator('#memory-content').fill('Browser fixture: prefer SQLite');
  await page.locator('#add-memory').click();
  await page.getByRole('button', { name: '删除记忆：Browser fixture: prefer SQLite' }).waitFor();
  await page.getByRole('button', { name: '删除记忆：Browser fixture: prefer SQLite' }).click();
  await page.getByRole('button', { name: '删除记忆：Browser fixture: prefer SQLite' }).waitFor({ state: 'detached' });
  await page.goto(base + '/docs', { waitUntil: 'networkidle' });
  await page.locator('#api-endpoint-count').filter({ hasText: /\d/ }).waitFor();
  await page.locator('#api-search').fill('/approve');
  if (!(await page.locator('#api-endpoints').textContent()).includes('/approve')) throw new Error('Offline API docs failed');
  await browser.close();
  if (errors.length) throw new Error(errors.join('\n'));
  console.log(JSON.stringify({ passed: true, checks: ['approval', 'report', 'evidence', 'trace', 'download', 'document CRUD', 'memory CRUD', 'evaluations', 'mobile navigation', 'offline API docs', 'no page errors'] }));
})().catch(error => { console.error(error); process.exit(1); });
