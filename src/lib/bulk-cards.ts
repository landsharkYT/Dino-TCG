import { z } from "zod";
import { cardStatusSchema } from "./schemas";

const selectionSchema = z.array(z.object({ id: z.uuid(), revision: z.string().regex(/^[a-f0-9]{32}$/) }).strict())
  .min(1).max(2000).refine(rows => new Set(rows.map(row => row.id)).size === rows.length, "Select each card once.");
const common = { requestId: z.uuid(), selection: selectionSchema };
export const bulkCardsSchema = z.discriminatedUnion("operation", [
  z.object({ ...common, operation: z.literal("duplicate") }).strict(),
  z.object({ ...common, operation: z.literal("delete") }).strict(),
  z.object({ ...common, operation: z.literal("status"), target: cardStatusSchema }).strict(),
]);
export type BulkCardsInput = z.infer<typeof bulkCardsSchema>;
export type BulkCardsSuccess = { ok: true; operation: BulkCardsInput["operation"]; affected: number; skipped: number; selectedIds: string[] };
export type BulkCardsResult = BulkCardsSuccess | { ok: false; code: "stale" | "invalid" | "failed" | "uncertain"; error: string };
