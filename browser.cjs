// Isolated end-to-end release test against the checked-out app only.
'use strict';
const { chromium } = require('playwright');
const { createServer } = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const assert = require('node:assert/strict');
const types = {
  js: 'text/javascript',
  css: 'text/css',
  html: 'text/html',
  webmanifest: 'application/manifest+json',
  svg: 'image/svg+xml',
};
const server = createServer((req, res) => {
  const name = req.url.split('?')[0].replace(/^\/wattspan\//, '') || 'index.html';
  const type = types[name.split('.').at(-1)];
  if (!type || !/^[a-z]+\.[a-z]+$/.test(name) || !fs.existsSync(name)) return res.writeHead(404).end();
  res.writeHead(200, { 'Content-Type': type + '; charset=utf-8', 'Cache-Control': 'no-cache' });
  res.end(fs.readFileSync(name));
});
const errors = [];
const build = path.resolve('build');
const endText = async (page) => page.locator('#until').textContent();
function attach(p) {
  p.setDefaultTimeout(6000);
  p.on('pageerror', (e) => errors.push(e.message));
}
async function layout(p, width, height) {
  await p.setViewportSize({ width, height });
  assert.ok(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
    'Horizontal scroll at ' + width,
  );
  const clipped = await p
    .locator('h1,h2,button,.label,.deviceName,.pill,.goalTag,.panel')
    .evaluateAll((nodes) =>
      nodes
        .filter((n) => n.clientWidth > 0 && n.scrollWidth > n.clientWidth + 2)
        .map((n) => n.id || n.innerText.slice(0, 35)),
    );
  assert.deepEqual(clipped, [], 'Clipped controls at ' + width + ': ' + clipped.join(', '));
}
async function suite() {
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const url = 'http://127.0.0.1:' + server.address().port + '/wattspan/';
  const browser = await chromium.launch();
  try {
    const ctx = await browser.newContext({
      viewport: { width: 1366, height: 960 },
      acceptDownloads: true,
    });
    let p = await ctx.newPage();
    attach(p);
    await p.goto(url);
    const el = (id) => p.locator('#' + id),
      click = (id) => el(id).click(),
      fill = (id, val) => el(id).fill(String(val));
    const fan = () => p.getByLabel('Schedule for Fan');
    await p.getByText('Offline ready', { exact: true }).waitFor({ state: 'attached' });
    await p.evaluate(() => navigator.serviceWorker.ready);
    assert.equal(await endText(p), '10:00 PM');
    assert.equal(await p.locator('.pin[aria-pressed=true]').count(), 2);
    await p.screenshot({ path: path.join(build, 'desktop.png'), fullPage: true });
    await click('baseline');
    await fan().focus();
    await p.keyboard.press('ArrowDown');
    await p.waitForFunction(() => document.getElementById('until').textContent === '12:00 AM');
    assert.match(await el('comparison').innerText(), /\+120 min/);
    await click('undo');
    assert.equal(await endText(p), '10:00 PM');
    await click('optimize');
    assert.equal(await endText(p), '12:00 AM');
    const table = await el('comparison').innerText();
    assert.match(table, /Wi-Fi router\s+4h\s+6h/);
    assert.match(table, /Fan\s+4h\s+3h/);
    await layout(p, 360, 800);
    await p.screenshot({ path: path.join(build, 'phone.png'), fullPage: true });
    for (const w of [320, 390, 640, 856, 980, 1280]) await layout(p, w, 860);
    await p.evaluate(() => {
      document.body.style.zoom = '200%';
    });
    await layout(p, 1280, 920);
    await p.evaluate(() => document.body.style.removeProperty('zoom'));
    console.log('PASS keyboard, 200% zoom, responsive layout, baseline, optimiser and undo');
    await click('editBudget');
    await el('method').selectOption('capacity');
    await fill('reserve', 101);
    assert.match(await el('formError').textContent(), /Reserve/);
    await fill('reserve', 20);
    await p.getByRole('button', { name: 'Apply budget' }).click();
    assert.equal(await el('wh').textContent(), '240 Wh');
    await click('reset');
    await fan().selectOption('timed');
    await click('newSlot');
    await fill('a1', 45);
    await el('form').locator('[type=submit]').click();
    assert.match(await el('formError').textContent(), /overlap/);
    await fill('a1', 60);
    await fill('b1', 1441);
    assert.equal(await el('b1').evaluate((e) => e.validity.rangeOverflow), true);
    await fill('b1', 120);
    await el('form').locator('[type=submit]').click();
    assert.equal(await endText(p), '2:00 AM');
    await click('reset');
    await p.getByLabel('Edit Fan', { exact: true }).click();
    await el('rating').selectOption('range');
    await fill('low', 20);
    await el('form').locator('[type=submit]').click();
    assert.match(await el('range').innerText(), /4h – 6h/);
    assert.equal(await endText(p), '10:48 PM');
    await click('reset');
    await click('add');
    await fill('deviceName', 'Reading light');
    await el('form').locator('[type=submit]').click();
    await p.getByLabel('Edit Reading light').click();
    await click('delete');
    assert.equal(await p.locator('.device').count(), 3);
    await click('undo');
    assert.equal(await p.locator('.device').count(), 4);
    await click('reset');
    await click('editBudget');
    await fill('usable', 100);
    await el('form').locator('[type=submit]').click();
    await click('optimize');
    assert.match(await el('advice').textContent(), /20 Wh more/);
    await click('reset');
    await fill('target', '01:00');
    await el('target').blur();
    await fan().selectOption('half');
    await p.getByLabel('Edit Fan', { exact: true }).click();
    await fill('deviceName', 'Ceiling fan');
    await el('form').locator('[type=submit]').click();
    console.log('PASS direct and derived energy, intervals, ranges, device management and shortfall');
    await ctx.setOffline(true);
    const saved = p;
    p = await ctx.newPage();
    attach(p);
    await saved.close();
    await p.goto(url);
    await p.getByLabel('Edit Ceiling fan', { exact: true }).waitFor();
    assert.equal(await el('target').inputValue(), '01:00');
    assert.equal(await endText(p), '12:00 AM');
    await click('reset');
    await p.reload();
    assert.equal(await endText(p), '10:00 PM');
    for (const width of [360, 1366]) {
      await layout(p, width, 890);
      for (const [mode, t] of [
        ['on', '10:00 PM'],
        ['half', '12:00 AM'],
        ['off', '6:00 AM'],
      ]) {
        await fan().selectOption(mode);
        assert.equal(await endText(p), t);
      }
    }
    await fan().selectOption('half');
    await click('export');
    const [file] = await Promise.all([p.waitForEvent('download'), click('download')]);
    const out = path.join(build, 'test-plan.html');
    await file.saveAs(out);
    const printPage = await ctx.newPage();
    await printPage.goto(pathToFileURL(out).href);
    assert.match(await printPage.locator('body').innerText(), /12:00 AM/);
    assert.match(await printPage.locator('body').innerText(), /First 30 min/);
    const pdf = await printPage.pdf({ format: 'A4', path: path.join(build, 'test-plan.pdf') });
    assert.equal((pdf.toString('latin1').match(/\/Type\s*\/Page\b/g) || []).length, 1);
    await click('clear');
    await click('confirm');
    await p.reload();
    assert.equal(await endText(p), '10:00 PM');
    await p.goto(pathToFileURL(path.join(build, 'WattSpan.html')).href);
    assert.equal(await endText(p), '10:00 PM');
    await click('optimize');
    assert.equal(await endText(p), '12:00 AM');
    console.log(
      'PASS offline reopen, three schedules at two sizes, one-page PDF, HTML export, reset and standalone app',
    );
    const limited = await browser.newContext();
    await limited.addInitScript(() => {
      Object.defineProperty(window, 'localStorage', {
        get() {
          throw Error('Storage denied');
        },
      });
    });
    const q = await limited.newPage();
    attach(q);
    await q.goto(url);
    assert.ok(await q.locator('#storageWarning').isVisible());
    await q.locator('#optimize').click();
    assert.equal(await endText(q), '12:00 AM');
    assert.deepEqual(errors, []);
    console.log('PASS blocked storage and no page errors');
  } finally {
    await browser.close();
  }
}
suite()
  .catch((e) => {
    console.error(e);
    console.error(errors);
    process.exitCode = 1;
  })
  .finally(() => server.close());
