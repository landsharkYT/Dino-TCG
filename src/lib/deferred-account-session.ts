import "server-only";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { Resend } from "resend";
import { db } from "@/db/client";
import {
  accessSchema,
  canDesign,
  canAdminister,
  createAccountAuth,
  type AccountMail,
} from "./account-auth";

import { requireAccountFeatures } from "./account-capabilities";

let instance: ReturnType<typeof createAccountAuth> | undefined;
export function getAuth() {
  requireAccountFeatures();
  if (!instance) {
    const secret = process.env.AUTH_SECRET;
    const url = process.env.ACCOUNT_APP_URL;
    if (!secret || !url)
      throw new Error("Account authentication is not configured.");
    const ready = Boolean(
      process.env.RESEND_API_KEY && process.env.ACCOUNT_EMAIL_FROM,
    );
    instance = createAccountAuth({
      database: db,
      secret,
      url,
      registrationOpen:
        ready && process.env.ACCOUNT_REGISTRATION_OPEN === "true",
      sendMail: async (mail: AccountMail) => {
        const from = process.env.ACCOUNT_EMAIL_FROM;
        if (!ready || !from)
          throw new Error("We could not send the email. Try again.");
        const result = await new Resend(process.env.RESEND_API_KEY).emails.send(
          { from, ...mail },
        );
        if (result.error)
          throw new Error("We could not send the email. Try again.");
      },
    });
  }
  return instance;
}
export async function currentAccount() {
  requireAccountFeatures();
  if (!process.env.ACCOUNT_APP_URL || !process.env.AUTH_SECRET) return null;
  const result = await getAuth().api.getSession({
    headers: await headers(),
    query: { disableCookieCache: true },
  });
  if (!result || accessSchema.parse(result.user).suspended) return null;
  return result;
}
export async function requireAccount() {
  const account = await currentAccount();
  if (!account) redirect("/auth/login");
  return account;
}
export async function requireDesigner(): Promise<string> {
  const account = await requireAccount();
  if (!canDesign(accessSchema.parse(account.user))) redirect("/account");
  return account.user.id;
}
export async function requireOwner() {
  const account = await requireAccount();
  if (!canAdminister(accessSchema.parse(account.user))) redirect("/account");
  return account;
}
