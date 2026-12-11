"use client";
import { useRouter } from "next/navigation";
import { logout } from "@/db/actions";
import { GuardedLogoutForm } from "@/components/editor/editor-navigation-guard";
export function DesignerLogoutButton() {
  const router = useRouter();
  return <GuardedLogoutForm action={async () => { await logout(); router.push("/auth/login"); router.refresh(); }}>
    <button type="submit" className="whitespace-nowrap text-mute hover:text-ink">Log out</button>
  </GuardedLogoutForm>;
}
