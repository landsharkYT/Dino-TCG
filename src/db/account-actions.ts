"use server";
import { accountsAvailable } from "@/lib/account-capabilities";
import { isAPIError } from "better-auth/api";
import { headers } from "next/headers";
import { z } from "zod";
import { requireAccount, getAuth } from "@/lib/deferred-account-session";
import { withBasePath } from "@/lib/base-path";
export async function changeAccountEmail(input: unknown) {
  if (!accountsAvailable()) return { error: { code: "FEATURE_DEFERRED", message: "Coming soon" } };
  await requireAccount();
  const data = z
    .object({ email: z.email(), password: z.string().max(128) })
    .parse(input);
  try {
    await getAuth().api.verifyPassword({
      headers: await headers(),
      body: { password: data.password },
    });
    await getAuth().api.changeEmail({
      headers: await headers(),
      body: { newEmail: data.email, callbackURL: withBasePath("/account") },
    });
    return { error: null };
  } catch (error) {
    return {
      error: {
        code:
          isAPIError(error) && error.body?.code === "SESSION_NOT_FRESH"
            ? "SESSION_NOT_FRESH"
            : "INVALID_PASSWORD",
      },
    };
  }
}
