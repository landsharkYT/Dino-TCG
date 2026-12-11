"use client";
import { createAuthClient } from "better-auth/react";
import {
  usernameClient,
  twoFactorClient,
  inferAdditionalFields,
} from "better-auth/client/plugins";
import { withBasePath } from "./base-path";
import type { createAccountAuth } from "./account-auth";
export const authClient = createAuthClient({
  basePath: withBasePath("/api/auth"),
  plugins: [
    usernameClient(),
    twoFactorClient(),
    inferAdditionalFields<ReturnType<typeof createAccountAuth>>(),
  ],
});
