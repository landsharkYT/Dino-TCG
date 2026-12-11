import "server-only";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { db } from "@/db/client";
import { users } from "@/db/schema";
import { signSession as signDesignerSession, verifySession as verifyDesignerSession } from "./designer-session";

import { hashPassword, verifyPassword } from "./password";

export { hashPassword, verifyPassword };

const SESSION_COOKIE = "dinotcg_session";
const SESSION_DAYS = 30;

function sessionSecret(): string {
  const secret = process.env.AUTH_SECRET;
  if (!secret) throw new Error("AUTH_SECRET is not set");
  return secret;
}

export function signSession(userId: string) { return signDesignerSession(userId, sessionSecret()); }
export function verifySession(token: string | undefined) { return token ? verifyDesignerSession(token, sessionSecret()) : null; }
export async function currentDesigner() {
  const store = await cookies();
  const id = verifySession(store.get(SESSION_COOKIE)?.value);
  if (!id) return null;
  const [user] = await db.select({ id: users.id, username: users.username }).from(users).where(eq(users.id, id)).limit(1);
  return user ?? null;
}

/** Returns the current designer's userId or redirects to the login page. */
export async function requireDesigner(): Promise<string> {
  const user = await currentDesigner();
  if (!user) redirect("/auth/login");
  return user.id;
}

export async function setSessionCookie(userId: string) {
  const store = await cookies();
  store.set(SESSION_COOKIE, signSession(userId), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_DAYS * 24 * 60 * 60,
  });
}

export async function clearSessionCookie() {
  const store = await cookies();
  store.delete(SESSION_COOKIE);
}