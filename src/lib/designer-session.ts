import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";
const SESSION_DAYS = 30;
const sessionPayload = z.object({ userId: z.uuid(), exp: z.number().finite() });
export function signSession(userId: string, secret: string): string {
  const payload = Buffer.from(
    JSON.stringify({ userId, exp: Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000 }),
  ).toString("base64url");
  const sig = createHmac("sha256", secret).update(payload).digest("base64url");
  return `${payload}.${sig}`;
}

export function verifySession(token: string | undefined, secret: string): string | null {
  if (!token) return null;
  const [payload, sig] = token.split(".");
  if (!payload || !sig || token.split(".").length !== 2) return null;
  const expected = createHmac("sha256", secret).update(payload).digest("base64url");
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    const data = sessionPayload.safeParse(JSON.parse(Buffer.from(payload, "base64url").toString()));
    if (!data.success || data.data.exp < Date.now()) return null;
    return data.data.userId;
  } catch {
    return null;
  }
}

