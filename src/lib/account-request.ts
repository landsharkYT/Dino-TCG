export function validAccountOrigin(request: Request): boolean {
  const configured = process.env.ACCOUNT_APP_URL;
  return Boolean(
    configured && request.headers.get("origin") === new URL(configured).origin,
  );
}
export async function limitedAccountJson(request: Request): Promise<unknown> {
  if (!request.body) throw new Error("missing_body");
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    for (;;) {
      const chunk = await reader.read();
      if (chunk.done) break;
      size += chunk.value.byteLength;
      if (size > 8 * 1024 * 1024) {
        await reader.cancel();
        throw new Error("body_too_large");
      }
      chunks.push(chunk.value);
    }
  } finally {
    reader.releaseLock();
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return JSON.parse(new TextDecoder().decode(bytes));
}

export function canonicalAccountRequest(
  request: Request,
  appURL: string,
): Request {
  const configured = new URL(appURL);
  const incoming = new URL(request.url);
  const prefix = configured.pathname.replace(/\/$/, "");
  if (prefix && !incoming.pathname.startsWith(prefix + "/"))
    incoming.pathname = prefix + incoming.pathname;
  incoming.protocol = configured.protocol;
  incoming.host = configured.host;
  incoming.port = configured.port;
  return new Request(incoming, request);
}
