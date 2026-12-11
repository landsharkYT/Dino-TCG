"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { authClient } from "@/lib/auth-client";
import Link from "next/link";
import { inputCls, buttonCls, PasswordInput } from "./shared";

export function DeferredAccountLoginForm() {
  const router = useRouter();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <form
      className="mx-auto max-w-sm py-12"
      onSubmit={async (event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        setBusy(true);
        setError("");
        try {
          const result = await authClient.signIn.username({ username: String(data.get("username")), password: String(data.get("password")) });
          if (result.error) setError(result.error.message ?? "Invalid username or password.");
          else if (result.data && "twoFactorRedirect" in result.data && result.data.twoFactorRedirect) router.push("/auth/two-factor");
          else { router.push("/my-decks"); router.refresh(); }
        } catch {
          setError("Something went wrong. Try again.");
        } finally {
          setBusy(false);
        }
      }}
    >
      <h1 className="mb-6 text-2xl font-bold">Log in</h1>
      {error && (
        <p role="alert" className="mb-4 text-sm text-red-300">
          {error}
        </p>
      )}
      <label className="my-4 block text-sm">
        Username
        <input
          name="username"
          required
          autoComplete="username"
          className={inputCls}
        />
      </label>
      <PasswordInput label="Password" name="password" />
      <div className="mt-6 flex items-center gap-3">
        <button disabled={busy} className={buttonCls}>
          {busy ? "Logging in…" : "Log in"}
        </button>
        <Link href="/auth/register" className="rounded border border-line px-3 py-2 text-sm">Create account</Link>
      </div>
      <Link href="/auth/reset-password" className="mt-5 block text-sm underline">Forgot password?</Link>
    </form>
  );
}
