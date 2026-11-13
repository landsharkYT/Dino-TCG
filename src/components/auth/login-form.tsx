"use client";

import { useId, useState } from "react";
import { useRouter } from "next/navigation";

import { login } from "@/db/actions";

const inputCls =
  "w-full rounded-md border border-line bg-field px-2.5 py-2 text-sm text-ink placeholder-faint focus:border-line-strong focus:outline-none";

export function LoginForm() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const passwordId = useId();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setBusy(true);
    setError(null);
    const result = await login(username, password);
    setBusy(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    router.push("/editor");
    router.refresh();
  };

  return (
    <div className="mx-auto max-w-sm py-24">
      <h1 className="mb-6 text-center text-2xl font-bold tracking-tight">Designer login</h1>
      <div className="space-y-3 rounded-xl border border-line bg-panel p-6">
        {error && <p className="text-sm text-red-400">{error}</p>}
        <label className="flex flex-col gap-1 text-xs font-medium text-mute">
          Username
          <input className={inputCls} value={username} onChange={(e) => setUsername(e.target.value)} autoFocus />
        </label>
        <div className="flex flex-col gap-1 text-xs font-medium text-mute">
          <label htmlFor={passwordId}>Password</label>
          <div className="relative">
            <input
              id={passwordId}
              className={`${inputCls} pr-16`}
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              autoCapitalize="none"
              spellCheck={false}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && submit()}
            />
            <button
              type="button"
              aria-label={showPassword ? "Hide password" : "Show password"}
              aria-controls={passwordId}
              onClick={() => setShowPassword((visible) => !visible)}
              className="absolute inset-y-1 right-1 rounded px-2 text-xs font-medium text-mute hover:bg-panel-hi hover:text-ink"
            >
              {showPassword ? "Hide" : "Show"}
            </button>
          </div>
        </div>
        <button
          onClick={submit}
          disabled={busy || !username || !password}
          className="w-full rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-ink hover:bg-white disabled:opacity-50"
        >
          {busy ? "Logging in…" : "Log in"}
        </button>
      </div>
    </div>
  );
}
