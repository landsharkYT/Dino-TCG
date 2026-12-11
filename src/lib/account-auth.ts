import { randomUUID } from "node:crypto";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "@better-auth/drizzle-adapter";
import {
  APIError,
  createAuthMiddleware,
  getSessionFromCtx,
} from "better-auth/api";
import { username, twoFactor } from "better-auth/plugins";
import { nextCookies } from "better-auth/next-js";
import { z } from "zod";
import * as tables from "@/db/deferred-account-schema";

export const accessSchema = z.object({
  id: z.uuid(),
  isDesigner: z.boolean(),
  isOwner: z.boolean(),
  suspended: z.boolean(),
  twoFactorEnabled: z.boolean(),
  emailVerified: z.boolean(),
});
export const canDesign = (user: z.infer<typeof accessSchema>) =>
  !user.suspended &&
  user.emailVerified &&
  user.twoFactorEnabled &&
  user.isDesigner;
export const canAdminister = (user: z.infer<typeof accessSchema>) =>
  !user.suspended &&
  user.emailVerified &&
  user.twoFactorEnabled &&
  user.isOwner;
export type AccountMail = { to: string; subject: string; text: string };
type AuthSetup = {
  database: Parameters<typeof drizzleAdapter>[0];
  secret: string;
  url: string;
  registrationOpen: boolean;
  sendMail: (mail: AccountMail) => Promise<void>;
};

export function createAccountAuth(setup: AuthSetup) {
  const url = new URL(setup.url);
  const basePath = `${url.pathname.replace(/\/$/, "")}/api/auth`;
  return betterAuth({
    appName: "DinoTCG",
    secret: setup.secret,
    baseURL: url.origin,
    basePath,
    database: drizzleAdapter(setup.database, {
      provider: "pg",
      transaction: true,
      schema: {
        user: tables.users,
        session: tables.authSessions,
        account: tables.authAccounts,
        verification: tables.authVerifications,
        twoFactor: tables.authTwoFactors,
        rateLimit: tables.authRateLimits,
      },
    }),
    advanced: {
      cookiePrefix: "dinotcg",
      defaultCookieAttributes: { path: url.pathname.replace(/\/$/, "") || "/" },
      database: { generateId: () => randomUUID() },
    },
    trustedOrigins: [url.origin],
    rateLimit: {
      enabled: true,
      storage: "database",
      window: 60,
      max: 30,
      customRules: {
        "/sign-up/email": { window: 60, max: 3 },
        "/request-password-reset": { window: 60, max: 3 },
      },
    },
    session: {
      expiresIn: 60 * 60 * 24 * 30,
      disableSessionRefresh: true,
      freshAge: 300,
      cookieCache: { enabled: false },
    },
    emailAndPassword: {
      enabled: true,
      disableSignUp: !setup.registrationOpen,
      minPasswordLength: 15,
      maxPasswordLength: 128,
      revokeSessionsOnPasswordReset: true,
      sendResetPassword: async ({ user, url }) =>
        setup.sendMail({
          to: user.email,
          subject: "Reset your DinoTCG password",
          text: `Use this link to choose a new password.\n\n${url}\n\nIf you did not request this, you can ignore this email.`,
        }),
    },
    emailVerification: {
      sendOnSignUp: true,
      autoSignInAfterVerification: false,
      sendVerificationEmail: async ({ user, url }) =>
        setup.sendMail({
          to: user.email,
          subject: "Verify your DinoTCG email",
          text: `Verify your email address to save decks to your account.\n\n${url}\n\nIf you did not create this account, you can ignore this email.`,
        }),
    },
    user: {
      additionalFields: {
        isDesigner: { type: "boolean", defaultValue: false, input: false },
        isOwner: { type: "boolean", defaultValue: false, input: false },
        suspended: { type: "boolean", defaultValue: false, input: false },
      },
      changeEmail: {
        enabled: true,
        sendChangeEmailConfirmation: async ({ user, newEmail, url }) =>
          setup.sendMail({
            to: user.email,
            subject: "Confirm your DinoTCG email change",
            text: `Confirm the change to ${newEmail}.\n\n${url}\n\nIf you did not request this change, do not confirm it.`,
          }),
      },
      deleteUser: { enabled: true },
    },
    hooks: {
      before: createAuthMiddleware(async (ctx) => {
        if (ctx.path === "/sign-up/email") {
          const parsed = z
            .object({
              username: z.string().regex(/^[a-zA-Z0-9_]{3,30}$/),
              name: z.string().trim().min(1).max(40),
            })
            .safeParse(ctx.body);
          if (!parsed.success)
            throw new APIError("BAD_REQUEST", {
              message:
                "Unable to create this account. Try logging in or resetting your password.",
            });
          ctx.body.name = parsed.data.name;
          const owners = await ctx.context.adapter.count({
            model: "user",
            where: [
              { field: "isOwner", value: true },
              { field: "suspended", value: false },
              { field: "emailVerified", value: true },
              { field: "twoFactorEnabled", value: true },
            ],
          });
          if (!owners)
            throw new APIError("FORBIDDEN", {
              code: "SIGNUP_DISABLED",
              message:
                "Unable to create this account. Try logging in or resetting your password.",
            });
        }
        if (ctx.path === "/update-user") {
          const parsed = z
            .object({ name: z.string().trim().min(1).max(40) })
            .strict()
            .safeParse(ctx.body);
          if (!parsed.success)
            throw new APIError("BAD_REQUEST", {
              message: "Use 1–40 characters.",
            });
          ctx.body.name = parsed.data.name;
        }
        if (
          ["/change-email", "/change-password", "/delete-user"].includes(
            ctx.path,
          )
        ) {
          const session = await getSessionFromCtx(ctx);
          if (
            !session ||
            Date.now() - new Date(session.session.createdAt).getTime() > 300000
          ) {
            throw new APIError("FORBIDDEN", {
              code: "SESSION_NOT_FRESH",
              message: "Confirm your password to continue.",
            });
          }
          if (
            ctx.path === "/delete-user" &&
            accessSchema.parse(session.user).isOwner
          ) {
            const owners = await ctx.context.adapter.count({
              model: "user",
              where: [
                { field: "isOwner", value: true },
                { field: "suspended", value: false },
              ],
            });
            if (owners <= 1)
              throw new APIError("FORBIDDEN", {
                code: "LAST_OWNER",
                message:
                  "Assign another owner before deleting this account or removing its owner access.",
              });
          }
        }
        if (ctx.path === "/two-factor/disable") {
          const session = await getSessionFromCtx(ctx);
          if (session) {
            const user = accessSchema.parse(session.user);
            if (user.isDesigner || user.isOwner)
              throw new APIError("FORBIDDEN", {
                message:
                  "Remove owner and designer access before disabling two-factor authentication.",
              });
          }
        }
      }),
    },
    databaseHooks: {
      session: {
        create: {
          before: async (session, ctx) => {
            const user = await ctx?.context.internalAdapter.findUserById(
              session.userId,
            );
            if (!user || accessSchema.parse(user).suspended)
              throw new APIError("FORBIDDEN", {
                code: "ACCOUNT_SUSPENDED",
                message: "This account is suspended.",
              });
            return { data: session };
          },
        },
      },
    },
    plugins: [
      username({
        minUsernameLength: 3,
        maxUsernameLength: 30,
        usernameValidator: (value) => /^[a-zA-Z0-9_]+$/.test(value),
      }),
      twoFactor({ issuer: "DinoTCG" }),
      nextCookies(),
    ],
    logger: { disabled: true },
  });
}
