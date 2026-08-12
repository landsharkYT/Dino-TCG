import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { LoginForm } from "@/components/auth/login-form";
import { verifySession } from "@/lib/auth";
import { cookies } from "next/headers";

export const metadata: Metadata = { title: "Designer Login" };

export default async function LoginPage() {
  const store = await cookies();
  if (verifySession(store.get("dinotcg_session")?.value)) redirect("/editor");
  return <LoginForm />;
}