// HTTP/browser fixture only. This is not evidence of a deployed candidate passing.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { readFile, mkdtemp, mkdir, rm } from 'node:fs/promises';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const chrome = process.env.CHROME_BIN;
assert.ok(chrome, 'Set CHROME_BIN to an installed Chrome executable.');
const html = await readFile(path.join(root, 'docs/art/card-spacing-implemented.html'), 'utf8');
const { features: definitions } = JSON.parse(await readFile(path.join(root, 'src/lib/official-feature-data.json'), 'utf8'));
const required = { oviraptor: ['bone-collector', 'scavenge'], leedsichthys: ['double-biomass', 'feeder', 'thick-hide'], gallimimus: ['haste', 'runner'] };
const escape = text => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;');
let mode = 'valid';
const requests = [];
const server = createServer((request, response) => {
  requests.push(request.method);
  if (request.url === '/dino-tcg/api/health') { response.setHeader('Content-Type', 'application/json'); response.end('{"ok":true}'); return; }
  const slug = request.url?.split('/').at(-1);
  const key = Object.hasOwn(required, slug) ? slug : 'gallimimus';
  const figure = html.match(new RegExp(`<figure data-slug="${key}"[^>]*>[\\s\\S]*?</figure>`));
  assert.ok(figure);
  const styles = html.match(/<style>[\s\S]*?<\/style>/)[0];
  const readable = figure[0].replaceAll('font-size="24"', 'font-size="22"').replace(/<text data-card-text="flavor"[^>]*>[\s\S]*?<\/text>/g, '');
  const body = mode === 'overflow' ? readable.replace(/(<tspan x=")[^"]+/g, (_, prefix) => `${prefix}800`) : readable;
  const reference = required[key].map(slug => {
    const definition = definitions.find(feature => feature.slug === slug);
    const name = slug.split('-').map(word => word[0].toUpperCase() + word.slice(1)).join(' ');
    return `<div><dt>${name}</dt><dd>${escape(mode === 'old-wording' && slug === 'haste' ? 'Outdated Haste definition.' : definition.behaviorText)}</dd></div>`;
  }).join('');
  response.setHeader('Content-Type', 'text/html; charset=utf-8');
  response.end(`<!doctype html><html><head>${styles}</head><body>${body}<section aria-labelledby="feature-reference-heading"><h2 id="feature-reference-heading">Keyword reference</h2><dl>${reference}</dl></section></body></html>`);
});
server.listen(0, '127.0.0.1'); await once(server, 'listening');
const address = server.address(); assert.ok(address && typeof address !== 'string');
const temporary = await mkdtemp(path.join(tmpdir(), 'dinotcg-release-check-'));
try {
  for (const scenario of ['valid', 'overflow', 'old-wording']) {
    mode = scenario;
    const output = path.join(temporary, scenario); await mkdir(output);
    const child = spawn(process.execPath, [path.join(root, 'scripts/check-release-candidate.mjs')], { cwd: root, stdio: ['pipe', 'pipe', 'pipe'], env: { PATH: process.env.PATH, HOME: process.env.HOME, LANG: 'C.UTF-8' } });
    let diagnostics = ''; child.stdout.on('data', chunk => { diagnostics += chunk; }); child.stderr.on('data', chunk => { diagnostics += chunk; });
    const timeout = setTimeout(() => child.kill('SIGKILL'), 60000);
    child.stdin.end(JSON.stringify({ version: 1, checkId: 'dino-spacing-rules', stage: 'candidate', candidate: true, baseURL: `http://127.0.0.1:${address.port}/dino-tcg`, workspace: root, output, tools: { CHROME_BIN: chrome } }));
    const [code] = await once(child, 'close'); clearTimeout(timeout);
    assert.equal(code, scenario === 'valid' ? 0 : 1, diagnostics);
    const evidence = JSON.parse(await readFile(path.join(output, scenario === 'valid' ? 'result.json' : 'failure.json'), 'utf8'));
    if (scenario === 'valid') assert.equal(evidence.results.length, 6);
    else assert.ok(evidence.phase.startsWith('public detail'));
    assert.doesNotMatch(JSON.stringify(evidence), /password|username|cookie/i);
    console.log(`PASS simulated ${scenario}: ${scenario === 'valid' ? 'accepted' : 'rejected'}.`);
  }
  assert.ok(requests.length > 0);
  assert.ok(requests.every(method => method === 'GET'), 'Application requests must all be read-only GETs.');
} finally {
  await new Promise(resolve => server.close(resolve));
  await rm(temporary, { recursive: true, force: true });
}
