// Browser integration test (Playwright, real Chromium).
// Run: node docs/svatebni-fotograf-cechy/tracking/umami-events.e2e.cjs
// Serves a fixture page that mirrors the live inquiry form (same field names) and checks the
// events the module sends to a fake `window.umami`. Nothing is sent anywhere.
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { chromium, devices } = require('playwright');

const moduleSrc = fs.readFileSync(path.join(__dirname, 'umami-events.mjs'), 'utf8');

const page = umamiPresent => `<!doctype html><html lang="cs"><head><meta charset="utf-8">
<script>${umamiPresent ? 'window.__events=[];window.umami={track:(n,d)=>window.__events.push([n,d])};' : 'window.__events=null;'}</script>
<script type="module">
  import { initUmamiEvents, getAttribution } from '/umami-events.mjs';
  window.__cleanup = initUmamiEvents();
  initUmamiEvents(); // second call must be a no-op
  window.__attr = getAttribution();
  window.__ready = true;
</script></head><body>
<div data-placement="lepici-lista"><a id="tel" href="tel:+420774955650">774 955 650</a></div>
<a id="mail" href="mailto:pavel@example.cz">e-mail</a>
<a id="other" href="#nic">jiný odkaz</a>
<section id="poptavka" data-placement="Fotograf na svatbu">
  <form onsubmit="event.preventDefault(); window.__submitted=true;">
    <div aria-hidden="true" style="position:absolute;left:-9999px"><input name="honeypot" tabindex="-1"></div>
    <input name="name" required><input name="email" type="email" required>
    <input name="weddingDate" type="date"><input name="weddingVenue">
    <select name="packageInterest"><option value="">ještě nevím</option></select>
    <textarea name="message"></textarea>
    <input type="checkbox" name="consentToTheProcessingPersonalData" required>
    <button id="send" type="submit">Ověřit dostupnost termínu →</button>
  </form>
</section></body></html>`;

const server = http.createServer((req, res) => {
  if (req.url.startsWith('/umami-events.mjs')) {
    res.writeHead(200, { 'content-type': 'text/javascript' });
    return res.end(moduleSrc);
  }
  res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
  res.end(page(!req.url.includes('noumami')));
});

(async () => {
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const browser = await chromium.launch();
  let failures = 0;
  const check = async (name, fn) => {
    try {
      await fn();
      console.log(`ok - ${name}`);
    } catch (e) {
      failures++;
      console.log(`not ok - ${name}\n  ${e.message.split('\n').join('\n  ')}`);
    }
  };
  try {
    const ctx = await browser.newContext({ ...devices['iPhone 13'] });
    const p = await ctx.newPage();
    const pageErrors = [];
    p.on('pageerror', e => pageErrors.push(e.message));
    await p.goto(`${base}/fotograf-na-svatbu?gad_source=1&gclid=TEST`, { waitUntil: 'load' });
    await p.waitForFunction(() => window.__ready === true);
    const events = () => p.evaluate(() => window.__events);

    await check('first-touch attribution from Google Ads landing', async () => {
      assert.deepEqual(await p.evaluate(() => window.__attr), { landing: '/fotograf-na-svatbu', source: 'google-ads' });
    });

    await check('tel: click sends phone-click with placement (listener registered once)', async () => {
      await p.evaluate(() => document.getElementById('tel').addEventListener('click', e => e.preventDefault()));
      await p.click('#tel');
      assert.deepEqual(await events(), [['phone-click', { placement: 'lepici-lista', target: 'phone' }]]);
    });

    await check('mailto: click sends email-click; other links send nothing', async () => {
      await p.evaluate(() => {
        for (const id of ['mail', 'other']) document.getElementById(id).addEventListener('click', e => e.preventDefault());
      });
      await p.click('#mail');
      await p.click('#other');
      const ev = await events();
      assert.equal(ev.length, 2);
      assert.deepEqual(ev[1], ['email-click', { placement: '/fotograf-na-svatbu', target: 'email' }]);
    });

    await check('honeypot focus does not count as form-start', async () => {
      await p.evaluate(() => document.querySelector('[name=honeypot]').focus());
      assert.equal((await events()).filter(e => e[0] === 'form-start').length, 0);
    });

    await check('form-start fires once per page view', async () => {
      await p.click('[name=name]');
      await p.click('[name=email]');
      await p.click('[name=weddingVenue]');
      const starts = (await events()).filter(e => e[0] === 'form-start');
      assert.deepEqual(starts, [['form-start', { placement: 'Fotograf na svatbu' }]]);
    });

    await check('empty submit sends one form-error with all invalid fields, no values', async () => {
      await p.click('#send');
      await p.waitForTimeout(100);
      const errs = (await events()).filter(e => e[0] === 'form-error');
      assert.deepEqual(errs, [['form-error', { placement: 'Fotograf na svatbu', fields: 'consentToTheProcessingPersonalData,email,name' }]]);
      assert.equal(await p.evaluate(() => window.__submitted || false), false);
    });

    await check('partially filled submit reports only remaining invalid fields', async () => {
      await p.fill('[name=name]', 'Tereza Testovací');
      await p.fill('[name=email]', 'test@example.cz');
      await p.click('#send');
      await p.waitForTimeout(100);
      const errs = (await events()).filter(e => e[0] === 'form-error');
      assert.deepEqual(errs.at(-1), ['form-error', { placement: 'Fotograf na svatbu', fields: 'consentToTheProcessingPersonalData' }]);
      const json = JSON.stringify(await events());
      assert.ok(!json.includes('Tereza') && !json.includes('test@example.cz'), 'no personal data in events');
    });

    await check('cleanup removes listeners', async () => {
      const before = (await events()).length;
      await p.evaluate(() => window.__cleanup());
      await p.click('#tel');
      assert.equal((await events()).length, before);
    });

    await check('no page errors', async () => assert.deepEqual(pageErrors, []));

    const p2 = await ctx.newPage();
    const errors2 = [];
    p2.on('pageerror', e => errors2.push(e.message));
    await p2.goto(`${base}/cenik?noumami=1`, { waitUntil: 'load' });
    await p2.waitForFunction(() => window.__ready === true);
    await check('without Umami (blocked script) clicks and form work, no errors', async () => {
      await p2.evaluate(() => document.getElementById('tel').addEventListener('click', e => e.preventDefault()));
      await p2.click('#tel');
      await p2.click('[name=name]');
      await p2.click('#send');
      await p2.waitForTimeout(100);
      assert.deepEqual(errors2, []);
    });
  } finally {
    await browser.close();
    server.close();
  }
  console.log(failures ? `\n${failures} failed` : '\nall passed');
  process.exit(failures ? 1 : 0);
})();
