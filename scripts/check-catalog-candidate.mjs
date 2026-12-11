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
  phase = 'catalog baseline';
  await command('Page.enable'); await command('Runtime.enable');
  await visit('/cards');
  // Parse server HTML to exercise the candidate's actual route and PostgreSQL queries.
  // Expected sets come from unfiltered displayed metadata, independently of filter SQL.
  const read = async params => {
    const url = new URL(base + '/cards');
    for (const [key, value] of params) url.searchParams.append(key, value);
    return evaluate(String.raw`(async () => {
      const response = await fetch(${JSON.stringify(url.href)});
      if (response.status !== 200) throw new Error('Catalog HTTP failure');
      const doc = new DOMParser().parseFromString(await response.text(), 'text/html');
      if (doc.querySelector('h1')?.textContent !== 'Card database') throw new Error('Wrong candidate page');
      const options = name => [...doc.querySelectorAll('input[name="'+name+'"]')].map(input => ({
        slug: input.value, name: input.parentElement.querySelector('span').textContent.trim()
      }));
      const cards = [...doc.querySelectorAll('li > a:has([data-card-text="name"])')].map(link => {
        const svg = link.querySelector('svg');
        const lines = kind => [...svg.querySelectorAll('[data-card-text="'+kind+'"] tspan')].map(t => t.textContent).join(' ');
        return {
          id: new URL(link.getAttribute('href'), location.href).pathname,
          type: [...svg.querySelectorAll('text')].map(t => t.textContent.toLowerCase()).find(t => ['dinosaur','instant','adaptation','phenomenon'].includes(t)),
          tags: (lines('traits') + ',' + lines('keywords')).split(',').map(t => t.trim().replace(/ \d+$/, '').toLowerCase()).filter(Boolean),
          tribe: svg.querySelector('[data-card-text="family"]')?.textContent.trim().toLowerCase() ?? ''
        };
      });
      const paging = doc.querySelector('[aria-label="Card pages"]')?.textContent.match(/(\d+) cards, page (\d+) of (\d+)/);
      if (!paging) throw new Error('Missing pagination');
      return {cards, total:Number(paging[1]), page:Number(paging[2]), pages:Number(paging[3]),
        features:options('feature'), tribes:options('tribe'), errors:doc.querySelector('[role="alert"]')?.textContent ?? '',
        search:doc.querySelector('input[name="q"]').value,
        selected:[...doc.querySelectorAll('input:checked')].map(i => [i.name,i.value])};
    })()`);
  };
  const pairs = values => Object.entries(values).flatMap(([key,value]) => (Array.isArray(value) ? value : [value]).map(v => [key,String(v)]));
  async function collect(values = {}) {
    const first = await read(pairs({pageSize:200, ...values, page:1}));
    const cards = [...first.cards];
    for (let page = 2; page <= first.pages; page++) {
      const next = await read(pairs({pageSize:200, ...values, page}));
      assert.equal(next.total, first.total, 'Candidate catalog changed during acceptance.');
      cards.push(...next.cards);
    }
    assert.equal(cards.length, first.total, 'Pagination omitted cards.');
    assert.equal(new Set(cards.map(c => c.id)).size, cards.length, 'Pagination repeated cards.');
    return {...first, cards};
  }
  const baseline = await collect();
  assert.ok(baseline.cards.length >= 5, 'Insufficient candidate data for acceptance.');
  const ids = cards => cards.map(card => card.id).sort();
  const has = (card, tag) => card.tags.includes(tag.name.toLowerCase());
  const assigned = baseline.features.filter(tag => baseline.cards.some(card => has(card,tag)));
  const tag = assigned.find(tag => baseline.cards.some(card => !has(card,tag)));
  assert.ok(tag, 'Need an assigned tag and nonmatching cards.');
  const second = assigned.find(other => other.slug !== tag.slug && baseline.cards.some(card => has(card,other) !== has(card,tag)));
  assert.ok(second, 'Need two differently assigned tags.');
  const tribes = baseline.tribes.filter(tribe => baseline.cards.some(card => card.tribe === tribe.name.toLowerCase())).slice(0,2);
  assert.equal(tribes.length,2,'Need two displayed tribes.');
  async function expect(label, values, predicate) {
    phase = label;
    const actual = await collect(values);
    assert.equal(actual.errors, '', label + ': unexpected query error.');
    assert.deepEqual(ids(actual.cards), ids(baseline.cards.filter(predicate)), label + ': wrong result set.');
    results.push({label, count:actual.total});
    return actual;
  }
  await expect('all types off', {typesSet:1}, () => false);
  await expect('multiple types', {typesSet:1,type:['dinosaur','instant']}, c => ['dinosaur','instant'].includes(c.type));
  await expect('include tag', {feature:tag.slug}, c => has(c,tag));
  await expect('exclude tag', {excludeFeature:tag.slug}, c => !has(c,tag));
  await expect('all tags', {feature:[tag.slug,second.slug],tagMatch:'all'}, c => has(c,tag) && has(c,second));
  await expect('any tags', {feature:[tag.slug,second.slug],tagMatch:'any'}, c => has(c,tag) || has(c,second));
  await expect('combined include exclude', {feature:tag.slug,excludeFeature:second.slug}, c => has(c,tag) && !has(c,second));
  await expect('multiple tribes', {tribe:tribes.map(t=>t.slug)}, c => tribes.some(t=>c.tribe === t.name.toLowerCase()));
  await expect('excluded tribe', {excludeTribe:tribes[0].slug}, c => c.tribe !== tribes[0].name.toLowerCase());
  const typed = await expect('typed constraints', {q:'type:dinosaur -tag:"'+tag.name+'"'}, c => c.type === 'dinosaur' && !has(c,tag));
  assert.equal(typed.search,'','Typed constraints must move into visible controls.');
  assert.ok(typed.selected.some(([name,value]) => name === 'excludeFeature' && value === tag.slug));
  await expect('removed exclusion', {typesSet:1,type:'dinosaur'}, c => c.type === 'dinosaur');
  await expect('small pages and tied costs', {excludeFeature:tag.slug,sort:'cost',dir:'asc',pageSize:17}, c => !has(c,tag));
  await expect('descending pagination', {feature:[tag.slug,second.slug],tagMatch:'any',sort:'cost',dir:'desc',pageSize:17}, c => has(c,tag) || has(c,second));
  phase = 'invalid search';
  const invalid = await read(pairs({q:'type:__invalid__'}));
  assert.ok(invalid.errors.includes('Unknown card type:'));
  assert.equal(invalid.total,0);
  assert.equal(invalid.cards.length,0);
  assert.equal(pageException, false, 'Candidate emitted a JavaScript exception.');
  phase = 'evidence';
  await writeFile(path.join(context.output, 'result.json'), JSON.stringify({checkId:context.checkId, stage:'candidate', effects:'read-only', baseline:baseline.total, results, databaseWrites:false, nativeFirefoxZoom:'pending operator acceptance'},null,2)+'\n', {mode:0o600});
  console.log('PASS: candidate catalog filter result sets and pagination. Native Firefox zoom remains a separate gate.');
} catch (error) {
  const reason = error instanceof assert.AssertionError ? error.message.split('\n')[0] : 'Candidate browser operation failed.';
  await writeFile(path.join(context.output, 'failure.json'), JSON.stringify({checkId:context.checkId,phase,message:reason})+'\n', {mode:0o600});
  process.exitCode = 1;
  console.error('FAIL: catalog candidate acceptance at '+phase+': '+reason);
} finally {
  for (const request of pending.values()) { clearTimeout(request.timer); request.reject(new Error('Browser closed.')); }
  socket?.close(); chrome.kill('SIGTERM');
  await pause(200);
  await rm(profile, {recursive:true,force:true,maxRetries:3,retryDelay:100});
}
