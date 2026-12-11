"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { authClient } from "@/lib/auth-client";
import { shareReturnPath } from "@/lib/deck-sharing";
import { withBasePath } from "@/lib/base-path";
import { accountError, inputCls, buttonCls, PasswordInput } from "./shared";

export function AccountEntry({
  mode,
  email = "",
  resetToken = "",
  ownerContact = "",
}: {
  mode: "register" | "verify" | "reset" | "twofactor";
  email?: string;
  resetToken?: string;
  ownerContact?: string;
}) {
  const router = useRouter();
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [recovery, setRecovery] = useState(false);
  const title =
    mode === "register"
      ? "Create account"
      : mode === "verify"
        ? "Verify your email"
        : mode === "reset"
          ? "Reset password"
          : "Two-factor authentication";
  return (
    <form
      className="mx-auto max-w-sm py-12"
      onSubmit={async (event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        setBusy(true);
        setMessage("");
        try {
          if (mode === "register") {
            if (data.get("password") !== data.get("confirm")) {
              setMessage("Passwords do not match.");
              return;
            }
            const result = await authClient.signUp.email({
              username: String(data.get("username")),
              name:
                String(data.get("name") || "").trim() ||
                String(data.get("username")),
              email: String(data.get("email")),
              password: String(data.get("password")),
              callbackURL: withBasePath(shareReturnPath() ?? "/account"),
            });
            if (result.error)
              setMessage(
                accountError(
                  result.error,
                  "Unable to create this account. Try logging in or resetting your password.",
                ),
              );
            else {
              router.push("/auth/verify-email");
              router.refresh();
            }
          } else if (mode === "verify") {
            const result = await authClient.sendVerificationEmail({
              email: String(data.get("email")),
              callbackURL: withBasePath(shareReturnPath() ?? "/account"),
            });
            setMessage(
              result.error
                ? accountError(
                    result.error,
                    "We could not send the email. Try again.",
                  )
                : "Verification email sent.",
            );
          } else if (mode === "reset") {
            if (resetToken) {
              if (data.get("password") !== data.get("confirm")) {
                setMessage("Passwords do not match.");
                return;
              }
              const result = await authClient.resetPassword({
                token: resetToken,
                newPassword: String(data.get("password")),
              });
              setMessage(
                result.error
                  ? "This reset link is invalid or has expired. Request another link."
                  : "Password changed. Log in with your new password.",
              );
            } else {
              await authClient.requestPasswordReset({
                email: String(data.get("email")),
                redirectTo:
                  location.origin + withBasePath("/auth/reset-password"),
              });
              setMessage(
                "If an account uses that email, a reset link will arrive shortly.",
              );
            }
          } else {
            const result = recovery
              ? await authClient.twoFactor.verifyBackupCode({
                  code: String(data.get("code")),
                })
              : await authClient.twoFactor.verifyTotp({
                  code: String(data.get("code")),
                });
            if (result.error)
              setMessage("That code is invalid or has expired.");
            else {
              router.push(shareReturnPath() ? "/my-decks" : "/account");
              router.refresh();
            }
          }
        } catch {
          setMessage("Something went wrong. Try again.");
        } finally {
          setBusy(false);
        }
      }}
    >
      <h1 className="mb-6 text-2xl font-bold">{title}</h1>
      {mode === "register" && (
        <>
          <p className="text-sm text-mute">
            Your email stays private. Verify it to save decks to your account.
          </p>
          <label className="my-4 block text-sm">
            Username
            <input
              name="username"
              required
              pattern="[a-zA-Z0-9_]{3,30}"
              minLength={3}
              maxLength={30}
              autoComplete="username"
              className={inputCls}
            />
            <span className="text-xs text-mute">
              Use 3–30 letters, numbers or underscores.
            </span>
          </label>
          <label className="my-4 block text-sm">
            Display name
            <input
              name="name"
              minLength={1}
              maxLength={40}
              className={inputCls}
            />
          </label>
        </>
      )}
      {(mode === "register" ||
        mode === "verify" ||
        (mode === "reset" && !resetToken)) && (
        <label className="my-4 block text-sm">
          Email
          <input
            type="email"
            name="email"
            defaultValue={email}
            required
            autoComplete="email"
            className={inputCls}
          />
        </label>
      )}
      {(mode === "register" || (mode === "reset" && resetToken)) && (
        <>
          <PasswordInput
            label={mode === "register" ? "Password" : "New password"}
            name="password"
            newPassword
          />
          <p className="text-xs text-mute">Use 15–128 characters.</p>
          <PasswordInput
            label={
              mode === "register" ? "Confirm password" : "Confirm new password"
            }
            name="confirm"
            newPassword
          />
        </>
      )}
      {mode === "verify" && (
        <p className="my-4 text-sm">
          Check your inbox for a verification link.
        </p>
      )}
      {mode === "twofactor" && (
        <label className="my-4 block text-sm">
          {recovery ? "Recovery code" : "Authentication code"}
          <input
            name="code"
            required
            autoComplete="one-time-code"
            inputMode={recovery ? "text" : "numeric"}
            className={inputCls}
          />
        </label>
      )}
      {message && (
        <p role="status" className="my-4 text-sm">
          {message}
        </p>
      )}
      <button disabled={busy} className={buttonCls}>
        {busy
          ? "Sending…"
          : mode === "register"
            ? "Create account"
            : mode === "verify"
              ? "Resend email"
              : mode === "reset"
                ? resetToken
                  ? "Reset password"
                  : "Send reset link"
                : "Verify"}
      </button>
      {mode === "twofactor" && (
        <button
          className="ml-4 text-sm underline"
          type="button"
          onClick={() => setRecovery(!recovery)}
        >
          {recovery ? "Use an authentication code" : "Use a recovery code"}
        </button>
      )}
      {mode === "twofactor" && (
        <p className="mt-5 text-sm text-mute">
          If you have lost your authenticator and recovery codes,{" "}
          {ownerContact ? (
            <a
              className="underline"
              href={`mailto:${encodeURIComponent(ownerContact)}`}
            >
              contact the site owner.
            </a>
          ) : (
            "contact the site owner."
          )}
        </p>
      )}
      <Link className="mt-5 block text-sm underline" href="/auth/login">
        Back to login
      </Link>
    </form>
  );
}
