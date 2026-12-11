import assert from "node:assert/strict";

try {
  let input = "";
  for await (const chunk of process.stdin) input += chunk;
  const context = JSON.parse(input);
  assert.equal(context.version, 1);
  assert.equal(context.stage, "candidate");
  assert.equal(context.candidate, true);
  const base = new URL(context.baseURL);
  assert.ok(["http:", "https:"].includes(base.protocol));
  const root = base.href.endsWith("/") ? base.href : `${base.href}/`;
  const pages = ["", "builder", "citations"];
  for (const path of pages) {
    const response = await fetch(new URL(path, root), { signal: AbortSignal.timeout(30000) });
    assert.equal(response.status, 200, `Page failed: ${path || "home"}`);
    const html = await response.text();
    assert.match(response.headers.get("content-type") ?? "", /text\/html/i, `Expected HTML: ${path || "home"}`);
    assert.match(html, /<html(?:\s|>)/i, `Missing HTML document: ${path || "home"}`);
    assert.match(html, /<body(?:\s|>)/i, `Missing page body: ${path || "home"}`);
  }
  process.stdout.write(JSON.stringify({ ok: true, check: "public-pages-smoke", pages: 3 }));
} catch {
  process.stderr.write("Public-page candidate check failed. Inspect candidate public pages.\n");
  process.exitCode = 1;
}
