// Read-only candidate acceptance. Uses the reviewed Chrome executable through CDP.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { readFile, writeFile, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

let input = '';
for await (const chunk of process.stdin) input += chunk;
const context = JSON.parse(input);
input = '';
assert.equal(context.version, 1);
assert.equal(context.stage, 'candidate');
assert.equal(context.candidate, true);
assert.ok(typeof context.baseURL === 'string');
assert.ok(typeof context.tools?.CHROME_BIN === 'string');
assert.ok(typeof context.workspace === 'string' && typeof context.output === 'string');
assert.ok(!Object.hasOwn(context, 'password'), 'This check requires no credentials.');
const base = context.baseURL.replace(/\/$/, '');
assert.ok(['http:', 'https:'].includes(new URL(base).protocol));

const registry = JSON.parse(await readFile(path.join(context.workspace, 'src/lib/official-feature-data.json'), 'utf8'));
const official = new Map(registry.features.map(feature => [feature.slug, feature]));

const profile = await mkdtemp(path.join(tmpdir(), 'dinotcg-release-browser-'));
const chrome = spawn(context.tools.CHROME_BIN, ['--headless=new', '--no-sandbox', '--disable-dev-shm-usage', '--remote-debugging-port=0', '--remote-debugging-address=127.0.0.1', `--user-data-dir=${profile}`, 'about:blank'], { stdio: 'ignore' });
let chromeError;
chrome.on('error', error => { chromeError = error; });
let socket;
let phase = 'browser startup';
const results = [];
const pending = new Map();
let nextId = 0;
const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
try {
  let port;
  const deadline = Date.now() + 15000;
  while (!port && Date.now() < deadline) {
    if (chromeError) throw new Error('Cannot start reviewed Chrome executable.');
    if (chrome.exitCode != null) throw new Error('Reviewed Chrome exited before startup.');
    try { port = Number((await readFile(path.join(profile, 'DevToolsActivePort'), 'utf8')).split('\n')[0]); } catch { /* Chrome creates this file during startup. */ }
    if (!port) await pause(100);
  }
  assert.ok(port, 'Browser startup timed out.');
  const targetResponse = await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' });
  assert.equal(targetResponse.status, 200);
  const target = await targetResponse.json();
  socket = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    socket.addEventListener('open', resolve, { once: true });
    socket.addEventListener('error', () => reject(new Error('Browser connection failed.')), { once: true });
  });
  let pageException = false;
  socket.addEventListener('message', event => {
    const message = JSON.parse(event.data);
    if (message.method === 'Runtime.exceptionThrown') pageException = true;
    const request = pending.get(message.id);
    if (!request) return;
    pending.delete(message.id); clearTimeout(request.timer);
    if (message.error) request.reject(new Error('Browser protocol request failed.'));
    else request.resolve(message.result);
  });
  const command = (method, params = {}) => new Promise((resolve, reject) => {
    const id = ++nextId;
    const timer = setTimeout(() => { pending.delete(id); reject(new Error('Browser operation timed out.')); }, 30000);
    pending.set(id, { resolve, reject, timer });
    socket.send(JSON.stringify({ id, method, params }));
  });
  const evaluate = async expression => {
    const result = await command('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    assert.ok(!result.exceptionDetails, 'Candidate browser evaluation failed.');
    return result.result.value;
  };
  const visit = async (route, expectedName) => {
    const url = base + route;
    const response = await fetch(url, { redirect: 'manual', signal: AbortSignal.timeout(30000) });
    assert.equal(response.status, 200, `Candidate GET ${route} must return 200.`);
    await command('Page.navigate', { url });
    const deadline = Date.now() + 25000;
    while (Date.now() < deadline) {
      const ready = await evaluate(`location.href === ${JSON.stringify(url)} && document.readyState === 'complete' && Boolean(document.querySelector('[data-card-text="name"]'))`);
      if (ready) {
        if (!expectedName || await evaluate(`document.querySelector('[data-card-text="name"]').textContent === ${JSON.stringify(expectedName)}`)) {
          await evaluate('document.fonts.ready.then(() => true)'); return;
        }
      }
      await pause(100);
    }
    throw new Error(`Candidate card content did not load for ${route}.`);
  };
  await command('Page.enable'); await command('Runtime.enable');
  phase = 'health';
  const health = await fetch(base + '/api/health', { signal: AbortSignal.timeout(30000) });
  assert.equal(health.status, 200, 'Candidate health must pass.');
  for (const [slug, name] of [['oviraptor', 'Oviraptor'], ['leedsichthys', 'Leedsichthys'], ['gallimimus', 'Gallimimus']]) {
    phase = `public detail ${slug}`;
    await command('Emulation.setDeviceMetricsOverride', { width: 1280, height: 1000, deviceScaleFactor: 1, mobile: false });
    await visit('/cards/' + slug, name);
    const definitions = await evaluate(`Array.from(document.querySelectorAll('[aria-labelledby="feature-reference-heading"] dl>div')).map(row=>({name:row.querySelector('dt').textContent.trim(),text:row.querySelector('dd').textContent}))`);
    assert.ok(definitions.length > 0, `${slug}: keyword reference missing.`);
    for (const definition of definitions) {
      const key = definition.name.replace(/ \d+$/, '').toLowerCase().replaceAll(' ', '-');
      const expected = official.get(key);
      if (expected) assert.equal(definition.text, expected.behaviorText, `${slug}: ${key} differs from frozen official wording.`);
    }
    for (const width of [1280, 390]) {
      await command('Emulation.setDeviceMetricsOverride', { width, height: 1000, deviceScaleFactor: 1, mobile: false });
      const geometry = await evaluate(`(() => {
        const svg = document.querySelector('svg:has([data-card-text="name"])');
        const texts = [...svg.querySelectorAll('[data-card-text]')].map(t=>{const b=t.getBBox();return{kind:t.dataset.cardText,size:Number(t.getAttribute('font-size')),x:b.x,y:b.y,width:b.width,height:b.height}});
        return {texts};
      })()`);
      for (const text of geometry.texts) {
        if (['traits', 'keywords', 'rules', 'flavor'].includes(text.kind)) assert.ok(text.size >= 22, `${slug}: body text below the minimum readable size.`);
        assert.ok(text.x >= 40 && text.x + text.width <= 710, `${slug}: horizontal text overflow.`);
        if (['rules', 'flavor'].includes(text.kind)) assert.ok(text.y + text.height <= 916, `${slug}: vertical text overflow.`);
      }
      results.push({ slug, width, textCount: geometry.texts.length });
    }
  }
  phase = 'catalog and builder';
  await visit('/cards'); await visit('/builder');
  assert.equal(pageException, false, 'Candidate emitted a JavaScript exception.');
  phase = 'evidence';
  await writeFile(path.join(context.output, 'result.json'), JSON.stringify({ checkId: context.checkId, stage: 'candidate', effects: 'read-only', officialDefinitions: official.size, results, catalog: true, builder: true, databaseWrites: false }, null, 2) + '\n', { mode: 0o600 });
  console.log('PASS: actual candidate readable text, bounds, exact keyword references, catalog and builder. Read-only.');
} catch (error) {
  const reason = error instanceof assert.AssertionError ? error.message.split('\n')[0] : 'Candidate browser operation failed.';
  await writeFile(path.join(context.output, 'failure.json'), JSON.stringify({ checkId: context.checkId, phase, message: reason }) + '\n', { mode: 0o600 });
  process.exitCode = 1;
  console.error(`FAIL: candidate acceptance at ${phase}: ${reason}`);
} finally {
  for (const request of pending.values()) { clearTimeout(request.timer); request.reject(new Error('Browser closed.')); }
  socket?.close(); chrome.kill('SIGTERM');
  await pause(200);
  await rm(profile, { recursive: true, force: true, maxRetries: 3, retryDelay: 100 });
}
