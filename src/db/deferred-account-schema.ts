import { boolean, bigint, check, integer, jsonb, pgTable, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import type { AccountDeckEntry } from "@/lib/account-decks";
export * from "./schema";
const createdAt = (name = "created_at") => timestamp(name, { withTimezone: true }).notNull().defaultNow();
const updatedAt = () => timestamp("updated_at", { withTimezone: true }).notNull().defaultNow();
export const users = pgTable(
  "users",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    username: text("username").notNull().unique(),
    name: text("name").notNull().default(""),
    email: text("email").unique(),
    emailVerified: boolean("email_verified").notNull().default(false),
    image: text("image"),
    displayUsername: text("display_username"),
    isDesigner: boolean("is_designer").notNull().default(false),
    isOwner: boolean("is_owner").notNull().default(false),
    suspended: boolean("suspended").notNull().default(false),
    twoFactorEnabled: boolean("two_factor_enabled").notNull().default(false),
    updatedAt: updatedAt(),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("users_username_idx").on(t.username), uniqueIndex("users_username_lower_idx").on(sql`lower(${t.username})`), uniqueIndex("users_email_lower_idx").on(sql`lower(${t.email})`)],
);

export const authSessions = pgTable("auth_sessions", {
  id: uuid("id").primaryKey(), token: text("token").notNull().unique(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: createdAt(), updatedAt: updatedAt(), ipAddress: text("ip_address"), userAgent: text("user_agent"),
});
export const authAccounts = pgTable("auth_accounts", {
  id: uuid("id").primaryKey(), userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  accountId: text("account_id").notNull(), providerId: text("provider_id").notNull(), password: text("password"),
  accessToken: text("access_token"), refreshToken: text("refresh_token"), idToken: text("id_token"), scope: text("scope"),
  accessTokenExpiresAt: timestamp("access_token_expires_at", { withTimezone: true }), refreshTokenExpiresAt: timestamp("refresh_token_expires_at", { withTimezone: true }),
  createdAt: createdAt(), updatedAt: updatedAt(),
}, t => [uniqueIndex("auth_account_provider_identity").on(t.providerId, t.accountId)]);
export const authVerifications = pgTable("auth_verifications", {
  id: uuid("id").primaryKey(), identifier: text("identifier").notNull(), value: text("value").notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(), createdAt: createdAt(), updatedAt: updatedAt(),
});
export const authTwoFactors = pgTable("auth_two_factors", {
  id: uuid("id").primaryKey(), userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  secret: text("secret").notNull(), backupCodes: text("backup_codes").notNull(), verified: boolean("verified").notNull().default(true),
  failedVerificationCount: integer("failed_verification_count").notNull().default(0), lockedUntil: timestamp("locked_until", { withTimezone: true }),
});
export const authRateLimits = pgTable("auth_rate_limits", {
  id: uuid("id").primaryKey(), key: text("key").notNull().unique(), count: integer("count").notNull(), lastRequest: bigint("last_request", { mode: "number" }).notNull(),
});
export const accountDecks = pgTable("account_decks", {
  id: uuid("id").primaryKey().defaultRandom(), userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  name: text("name").notNull(), entries: jsonb("entries").$type<AccountDeckEntry[]>().notNull(),
  revision: integer("revision").notNull().default(1), sourceId: text("source_id"), createdAt: createdAt(), updatedAt: updatedAt(),
}, t => [check("account_deck_name_length", sql`length(${t.name}) between 1 and 40`)]);
export const accountDeletionEvents = pgTable("account_deletion_events", {
  userId: uuid("user_id").primaryKey(), deletedAt: createdAt("deleted_at"),
});
