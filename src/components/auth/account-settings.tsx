"use client";
import Image from "next/image";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { useState, useEffect } from "react";
import Link from "next/link";
import QRCode from "qrcode";
import { authClient } from "@/lib/auth-client";
import { withBasePath } from "@/lib/base-path";
import { buttonCls, inputCls, PasswordInput, accountError } from "./shared";
import { changeAccountEmail } from "@/db/account-actions";
import { downloadAccountFile } from "@/lib/account-files";
import { useAccountLogoutGate } from "./account-draft-provider";
import { accountDraftKey } from "@/lib/account-decks";

type User = {
  id: string;
  username: string;
  name: string;
  email: string;
  emailVerified: boolean;
  privileged: boolean;
  twoFactorEnabled: boolean;
};
type Session = {
  token: string;
  userAgent?: string | null;
  updatedAt: Date;
  id: string;
};
export function AccountSettings({
  user,
  sessionId,
}: {
  user: User;
  sessionId: string;
}) {
  const requestLeave = useAccountLogoutGate(user.id);
  const [confirmation, setConfirmation] = useState<{
    title: string;
    work: () => Promise<void>;
  } | null>(null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [sessions, setSessions] = useState<Session[]>([]);
  const [qr, setQr] = useState("");
  const [setupKey, setSetupKey] = useState("");
  const [codes, setCodes] = useState<string[]>([]);
  const [enabled, setEnabled] = useState(user.twoFactorEnabled);
  const run = async (work: () => Promise<void>) => {
    setBusy(true);
    setMessage("");
    try {
      await work();
    } catch {
      setMessage("Something went wrong. Try again.");
    } finally {
      setBusy(false);
    }
  };
  const done = (
    result: { error: { code?: string; status?: number } | null },
    text: string,
  ) => {
    if (result.error) {
      setMessage(accountError(result.error));
      return false;
    }
    setMessage(text);
    return true;
  };
  useEffect(() => {
    void authClient
      .listSessions()
      .then((result) => {
        if (result.data) setSessions(result.data);
      })
      .catch(() => setMessage("Something went wrong. Try again."));
  }, []);
  return (
    <div className="mx-auto max-w-5xl">
      <h1 className="mb-8 text-2xl font-bold">Account</h1>
      {message && (
        <p role="status" className="mb-5 border-l-2 border-line pl-3 text-sm">
          {message}{" "}
          {message === "Confirm your password to continue." && (
            <Link href="/auth/login?reauth=1" className="underline">
              Log in
            </Link>
          )}
        </p>
      )}
      {!user.emailVerified && (
        <p className="mb-5 text-sm">
          Verify your email before saving decks to your account.{" "}
          <Link className="underline" href="/auth/verify-email">
            Resend email
          </Link>
        </p>
      )}
      {user.privileged && !enabled && (
        <p className="mb-5 text-sm">
          Owners and designers must enable two-factor authentication.
        </p>
      )}
      <div className="grid gap-8 md:grid-cols-[180px_minmax(0,1fr)]">
        <nav className="flex flex-wrap gap-4 text-sm md:block md:space-y-3">
          {[
            "Profile",
            "Email",
            "Password",
            "Two-factor authentication",
            "Active sessions",
            "Export and delete",
          ].map((label, i) => (
            <a key={label} className="block underline" href={`#settings-${i}`}>
              {label}
            </a>
          ))}
        </nav>
        <div className="min-w-0 max-w-xl">
          <section id="settings-0" className="pb-7">
            <h2 className="text-lg font-semibold">Profile</h2>
            <label className="my-4 block text-sm">
              Username
              <input value={user.username} readOnly className={inputCls} />
            </label>
            <p className="text-xs text-mute">
              Your login username cannot be changed here.
            </p>
            <form
              onSubmit={(event) => {
                event.preventDefault();
                const data = new FormData(event.currentTarget);
                void run(async () => {
                  done(
                    await authClient.updateUser({
                      name: String(data.get("name")),
                    }),
                    "Display name saved.",
                  );
                });
              }}
            >
              <label className="my-4 block text-sm">
                Display name
                <input
                  name="name"
                  defaultValue={user.name}
                  minLength={1}
                  maxLength={40}
                  required
                  className={inputCls}
                />
              </label>
              <button disabled={busy} className={buttonCls}>
                Save display name
              </button>
            </form>
          </section>
          <section id="settings-1" className="border-t border-line py-7">
            <h2 className="text-lg font-semibold">Email</h2>
            <p className="my-3 text-sm">
              {user.email} · {user.emailVerified ? "Verified" : "Not verified"}
            </p>
            <form
              onSubmit={(event) => {
                event.preventDefault();
                const data = new FormData(event.currentTarget);
                void run(async () => {
                  done(
                    await changeAccountEmail({
                      email: String(data.get("email")),
                      password: String(data.get("password")),
                    }),
                    "Check your inbox for a verification link.",
                  );
                });
              }}
            >
              <label className="my-4 block text-sm">
                New email
                <input
                  name="email"
                  type="email"
                  required
                  className={inputCls}
                />
              </label>
              <PasswordInput label="Current password" name="password" />
              <button disabled={busy} className={buttonCls}>
                Change email
              </button>
            </form>
          </section>
          <section id="settings-2" className="border-t border-line py-7">
            <h2 className="text-lg font-semibold">Password</h2>
            <form
              onSubmit={(event) => {
                event.preventDefault();
                const data = new FormData(event.currentTarget);
                void run(async () => {
                  if (data.get("new") !== data.get("confirm")) {
                    setMessage("Passwords do not match.");
                    return;
                  }
                  done(
                    await authClient.changePassword({
                      currentPassword: String(data.get("current")),
                      newPassword: String(data.get("new")),
                      revokeOtherSessions: true,
                    }),
                    "Password changed.",
                  );
                });
              }}
            >
              <PasswordInput label="Current password" name="current" />
              <PasswordInput label="New password" name="new" newPassword />
              <PasswordInput
                label="Confirm new password"
                name="confirm"
                newPassword
              />
              <button disabled={busy} className={buttonCls}>
                Change password
              </button>
            </form>
          </section>
          <section id="settings-3" className="border-t border-line py-7">
            <h2 className="text-lg font-semibold">Two-factor authentication</h2>
            <p className="my-3 text-sm">
              {enabled ? "Enabled" : "Not enabled"}
            </p>
            <form
              onSubmit={(event) => {
                event.preventDefault();
                const data = new FormData(event.currentTarget);
                const password = String(data.get("password"));
                const action =
                  event.nativeEvent instanceof SubmitEvent
                    ? event.nativeEvent.submitter?.getAttribute("value")
                    : "setup";
                if (action === "disable") {
                  setConfirmation({
                    title: "Disable two-factor authentication?",
                    work: async () => {
                      if (
                        done(
                          await authClient.twoFactor.disable({ password }),
                          "Not enabled",
                        )
                      )
                        setEnabled(false);
                    },
                  });
                  return;
                }
                if (action === "replace") {
                  setConfirmation({
                    title:
                      "Replace your recovery codes? Your previous codes will stop working.",
                    work: async () => {
                      const result =
                        await authClient.twoFactor.generateBackupCodes({
                          password,
                        });
                      if (result.error) setMessage(accountError(result.error));
                      else if (result.data) setCodes(result.data.backupCodes);
                    },
                  });
                  return;
                }
                void run(async () => {
                  const result = await authClient.twoFactor.enable({
                    password,
                    method: "totp",
                  });
                  if (result.error) setMessage(accountError(result.error));
                  else if (result.data?.method === "totp") {
                    setSetupKey(result.data.totpURI);
                    setCodes(result.data.backupCodes);
                    setQr(await QRCode.toDataURL(result.data.totpURI));
                  }
                });
              }}
            >
              <PasswordInput label="Current password" name="password" />
              <div className="flex flex-wrap gap-3">
                <button
                  disabled={busy}
                  className={buttonCls}
                  name="action"
                  value={enabled ? "replace" : "setup"}
                >
                  {enabled ? "Replace recovery codes" : "Set up"}
                </button>
                {enabled && !user.privileged && (
                  <button
                    className="text-sm underline"
                    name="action"
                    value="disable"
                  >
                    Disable
                  </button>
                )}
              </div>
            </form>
            {qr && (
              <div className="mt-5">
                <p className="text-sm">
                  Scan this code with your authenticator app, then enter its
                  six-digit code.
                </p>
                <Image
                  src={qr}
                  width={192}
                  height={192}
                  unoptimized
                  alt="Two-factor authentication"
                />
                <details className="my-3 text-sm">
                  <summary>Enter setup key manually</summary>
                  <code className="break-all">
                    {new URL(setupKey).searchParams.get("secret")}
                  </code>
                </details>
                <form
                  onSubmit={(event) => {
                    event.preventDefault();
                    const code = String(
                      new FormData(event.currentTarget).get("code"),
                    );
                    void run(async () => {
                      if (
                        done(
                          await authClient.twoFactor.verifyTotp({ code }),
                          "Enabled",
                        )
                      ) {
                        setEnabled(true);
                        setQr("");
                        setSetupKey("");
                      }
                    });
                  }}
                >
                  <label className="text-sm">
                    Authentication code
                    <input
                      name="code"
                      required
                      autoComplete="one-time-code"
                      className={inputCls}
                    />
                  </label>
                  <button className={`${buttonCls} mt-3`}>
                    Enable two-factor authentication
                  </button>
                </form>
              </div>
            )}
            {codes.length > 0 && (
              <div className="mt-5">
                <h3 className="font-semibold">Save your recovery codes</h3>
                <p className="my-2 text-sm">
                  Each code can be used once if you lose access to your
                  authenticator app.
                </p>
                <pre className="my-3 whitespace-pre-wrap">
                  {codes.join("\n")}
                </pre>
                <button
                  className={buttonCls}
                  onClick={() =>
                    downloadAccountFile(
                      "dinotcg-recovery-codes.json",
                      JSON.stringify(codes),
                    )
                  }
                >
                  Download recovery codes
                </button>
                <button
                  className="mt-3 block text-sm underline"
                  onClick={() => setCodes([])}
                >
                  I have saved my recovery codes
                </button>
              </div>
            )}
          </section>
          <section id="settings-4" className="border-t border-line py-7">
            <h2 className="text-lg font-semibold">Active sessions</h2>
            {sessions.map((session) => (
              <div
                key={session.id}
                className="flex items-center justify-between gap-3 border-b border-line py-3 text-sm"
              >
                <span className="min-w-0 break-words">
                  {session.id === sessionId
                    ? "This device"
                    : session.userAgent || "Unknown device"}
                  <span className="block text-xs text-mute">
                    {new Date(session.updatedAt).toLocaleString()}
                  </span>
                </span>
                <button
                  className="shrink-0 underline"
                  onClick={() =>
                    void run(async () => {
                      const current = session.id === sessionId;
                      if (current && !(await requestLeave())) return;
                      if (
                        done(
                          await authClient.revokeSession({
                            token: session.token,
                          }),
                          "Session logged out.",
                        )
                      ) {
                        setSessions(sessions.filter((s) => s.id !== session.id));
                        if (current) {
                          localStorage.removeItem(accountDraftKey(user.id));
                          location.assign(withBasePath("/auth/login"));
                        }
                      }
                    })
                  }
                >
                  Log out session
                </button>
              </div>
            ))}
            <button
              className={`${buttonCls} mt-4`}
              onClick={() => {
                setConfirmation({
                  title: "Log out all devices, including this one?",
                  work: async () => {
                    if (!(await requestLeave())) return;
                    if (
                      !done(await authClient.revokeSessions(), "Session logged out.")
                    ) return;
                    localStorage.removeItem(accountDraftKey(user.id));
                    location.assign(withBasePath("/auth/login"));
                  },
                });
              }}
            >
              Log out everywhere
            </button>
          </section>
          <section id="settings-5" className="border-t border-line py-7">
            <h2 className="text-lg font-semibold">Export and delete</h2>
            <button
              className={`${buttonCls} mt-4`}
              onClick={() =>
                void run(async () => {
                  const response = await fetch(withBasePath("/api/decks"));
                  if (!response.ok) throw new Error();
                  downloadAccountFile(
                    "dinotcg-decks.json",
                    JSON.stringify(await response.json()),
                  );
                })
              }
            >
              Export my decks
            </button>
            <details className="mt-5">
              <summary className="cursor-pointer text-sm text-red-300">
                Delete account
              </summary>
              <p className="mt-3 text-sm">
                This deletes your account and all decks saved to it. Shared deck
                links remain usable.
              </p>
              <p className="mt-2 text-xs text-mute">
                Deleted data may remain in retained backups until those backups
                expire.
              </p>
              <form
                onSubmit={(event) => {
                  event.preventDefault();
                  const password = String(
                    new FormData(event.currentTarget).get("password"),
                  );
                  setConfirmation({
                    title: "Delete your account?",
                    work: async () => {
                      if (
                        done(
                          await authClient.deleteUser({ password }),
                          "Account deleted.",
                        )
                      ) {
                        localStorage.removeItem(accountDraftKey(user.id));
                        location.assign(withBasePath("/auth/login"));
                      }
                    },
                  });
                }}
              >
                <PasswordInput label="Current password" name="password" />
                <button
                  disabled={busy}
                  className="rounded border border-danger px-3 py-2 text-sm text-red-300"
                >
                  Delete account
                </button>
              </form>
            </details>
          </section>
        </div>
      </div>
      <ConfirmDialog
        open={Boolean(confirmation)}
        title={confirmation?.title ?? "Account"}
        message={null}
        confirmLabel={
          confirmation?.title.startsWith("Delete")
            ? "Delete account"
            : confirmation?.title.startsWith("Log out")
              ? "Log out everywhere"
              : confirmation?.title.startsWith("Replace")
                ? "Replace recovery codes"
                : "Disable"
        }
        onCancel={() => setConfirmation(null)}
        onConfirm={() => {
          const work = confirmation?.work;
          setConfirmation(null);
          if (work) void run(work);
        }}
      />
    </div>
  );
}
