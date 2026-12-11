import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
let input = "";
for await (const chunk of process.stdin) input += chunk;
const context = JSON.parse(input);
assert.equal(context.version, 1);
assert.equal(context.stage, "candidate");
assert.equal(context.candidate, true);
assert.ok(context.tools?.CHROME_BIN);
const base = context.baseURL.replace(/\/$/, "");
const profile = await mkdtemp(path.join(tmpdir(), "dino-share-candidate-"));
const chrome = spawn(
  context.tools.CHROME_BIN,
  [
    "--headless=new",
    "--no-sandbox",
    "--disable-dev-shm-usage",
    "--remote-debugging-port=0",
    "--remote-debugging-address=127.0.0.1",
    `--user-data-dir=${profile}`,
    "about:blank",
  ],
  { stdio: "ignore" },
);
let socket,
  nextId = 0;
const pending = new Map();
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
async function until(work) {
  const deadline = Date.now() + 20000;
  for (;;) {
    try {
      const value = await work();
      if (value) return value;
    } catch (error) {
      if (Date.now() > deadline) throw error;
    }
    if (Date.now() > deadline) throw new Error("Sharing candidate timed out.");
    await pause(100);
  }
}
function send(method, params = {}) {
  const id = ++nextId;
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      pending.delete(id);
      reject(new Error("Browser command timed out."));
    }, 20000);
    pending.set(id, {
      resolve: (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      reject: (error) => {
        clearTimeout(timer);
        reject(error);
      },
    });
    socket.send(JSON.stringify({ id, method, params }));
  });
}
async function evaluate(expression) {
  const value = await send("Runtime.evaluate", {
    expression,
    returnByValue: true,
    awaitPromise: true,
  });
  if (value.exceptionDetails)
    throw new Error("Sharing page evaluation failed.");
  return value.result?.value;
}
const results = [];
try {
  const port = await until(
    async () =>
      (await readFile(path.join(profile, "DevToolsActivePort"), "utf8")).split(
        "\n",
      )[0],
  );
  const pages = await (
    await fetch(`http://127.0.0.1:${port}/json/list`)
  ).json();
  socket = new WebSocket(
    pages.find((page) => page.type === "page").webSocketDebuggerUrl,
  );
  await new Promise((resolve, reject) => {
    socket.addEventListener("open", resolve, { once: true });
    socket.addEventListener("error", reject, { once: true });
  });
  socket.addEventListener("message", (event) => {
    const reply = JSON.parse(event.data);
    const item = pending.get(reply.id);
    if (!item) return;
    pending.delete(reply.id);
    if (reply.error) item.reject(new Error(reply.error.message));
    else item.resolve(reply.result);
  });
  await send("Page.enable");
  await send("Runtime.enable");
  const deck = {
    version: 2,
    name: "Sharing acceptance fixture",
    entries: [
      {
        cardId: "00000000-0000-4000-8000-000000000001",
        slug: "sharing-acceptance-fixture",
        name: "Unavailable acceptance fixture",
        qty: 3,
      },
    ],
  };
  const code = "v2." + Buffer.from(JSON.stringify(deck)).toString("base64url");
  const link = base + "/builder#deck=" + code;
  await send("Page.navigate", { url: link });
  await until(() =>
    evaluate(
      `Boolean(document.querySelector('section[aria-label="Shared deck"]')?.textContent.includes('Sharing acceptance fixture'))`,
    ),
  );
  assert.ok(
    await evaluate(
      `document.querySelector('section[aria-label="Shared deck"]').textContent.includes('3 × Unavailable acceptance fixture') && document.querySelector('section[aria-label="Shared deck"]').textContent.includes('Unavailable')`,
    ),
  );
  results.push(
    "Versioned snapshot preview retains unavailable selection and quantity under configured route prefix.",
  );
  await evaluate(
    `Object.defineProperty(navigator.clipboard,'writeText',{configurable:true,value:()=>Promise.reject(new DOMException('Denied','NotAllowedError'))});[...document.querySelectorAll('section[aria-label="Shared deck"] button')].find(button=>button.textContent==='Copy share link').click();true`,
  );
  await until(() =>
    evaluate(
      `Boolean(document.querySelector('section[aria-label="Shared deck"] input[readonly]'))`,
    ),
  );
  assert.equal(
    await evaluate(
      `document.querySelector('section[aria-label="Shared deck"] input[readonly]').value`,
    ),
    link,
  );
  results.push("Clipboard rejection exposes selectable full share link.");
  await send("Page.navigate", { url: base + "/builder#deck=v2.!" });
  await until(() =>
    evaluate(
      `Boolean(document.querySelector('[role="alert"]')?.textContent.includes('This share link is invalid or incomplete.'))`,
    ),
  );
  results.push("Malformed link shows explicit error.");
  await send("Page.navigate", {
    url: base + "/builder?d=sharing-acceptance-fixture:2",
  });
  await until(() =>
    evaluate(
      `Boolean(document.querySelector('section[aria-label="Shared deck"]')?.textContent.includes('2 × sharing-acceptance-fixture'))`,
    ),
  );
  results.push("Legacy link opens without saving a deck.");
  await writeFile(
    path.join(context.output, "result.json"),
    JSON.stringify(
      { checkId: context.checkId, results, serverWrites: false },
      null,
      2,
    ) + "\n",
    { mode: 0o600 },
  );
  console.log(
    "PASS read-only sharing candidate checks. Authenticated save and mail acceptance use separate isolated/operator checks.",
  );
} catch (error) {
  process.exitCode = 1;
  await writeFile(
    path.join(context.output, "failure.json"),
    JSON.stringify({
      checkId: context.checkId,
      message:
        error instanceof Error ? error.message : "Sharing candidate failed.",
    }) + "\n",
    { mode: 0o600 },
  );
  console.error("Sharing candidate check failed.");
} finally {
  for (const item of pending.values())
    item.reject(new Error("Browser closed."));
  socket?.close();
  if (chrome.exitCode === null) {
    chrome.kill("SIGTERM");
    await new Promise((resolve) => chrome.once("exit", resolve));
  }
  await rm(profile, { recursive: true, force: true });
}
