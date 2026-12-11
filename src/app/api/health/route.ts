import { NextResponse } from "next/server";
import { db } from "@/db/client";
import { cards, users } from "@/db/schema";

export const dynamic = "force-dynamic";

export async function GET() {
  const missing = ["DATABASE_URL", "AUTH_SECRET"].filter((name) => !process.env[name]?.trim());
  if (missing.length) {
    return NextResponse.json({ ok: false, error: "Required configuration is missing", missing }, { status: 503 });
  }
  try {
    await Promise.all([
      db.select().from(cards).limit(0),
      db.select().from(users).limit(0),
    ]);
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false, error: "Database unavailable or schema incomplete" }, { status: 503 });
  }
}
