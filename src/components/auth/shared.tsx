"use client";
import { useId, useState } from "react";
export const inputCls =
  "mt-1 block w-full rounded border border-line bg-field px-3 py-2 text-sm text-ink";
export const buttonCls =
  "rounded border border-line bg-primary px-3 py-2 text-sm font-semibold text-primary-ink disabled:opacity-50";
export function PasswordInput({
  label,
  name,
  newPassword = false,
}: {
  label: string;
  name: string;
  newPassword?: boolean;
}) {
  const [show, setShow] = useState(false);
  const id = useId();
  return (
    <div className="my-4">
      <label className="text-sm" htmlFor={id}>
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          name={name}
          type={show ? "text" : "password"}
          required
          minLength={newPassword ? 15 : undefined}
          maxLength={128}
          autoComplete={newPassword ? "new-password" : "current-password"}
          className={`${inputCls} pr-32`}
        />
        <button
          type="button"
          aria-controls={id}
          onClick={() => setShow(!show)}
          className="absolute inset-y-1 right-1 px-2 text-xs text-mute"
        >
          {show ? "Hide password" : "Show password"}
        </button>
      </div>
    </div>
  );
}
export function accountError(
  error: { code?: string; status?: number; message?: string },
  fallback = "Something went wrong. Try again.",
) {
  if (error.status === 429) return "Too many attempts. Try again later.";
  const known: Record<string, string> = {
    ACCOUNT_SUSPENDED: "This account is suspended.",
    LAST_OWNER:
      "Assign another owner before deleting this account or removing its owner access.",
    SESSION_NOT_FRESH: "Confirm your password to continue.",
    USERNAME_IS_ALREADY_TAKEN: "That username is taken.",
    USER_ALREADY_EXISTS:
      "Unable to create this account. Try logging in or resetting your password.",
    INVALID_PASSWORD: "Current password is incorrect.",
    INVALID_TWO_FACTOR_COOKIE: "That code is invalid or has expired.",
    INVALID_TWO_FACTOR_CODE: "That code is invalid or has expired.",
    INVALID_TOKEN:
      "This reset link is invalid or has expired. Request another link.",
    SIGNUP_DISABLED:
      "Unable to create this account. Try logging in or resetting your password.",
  };
  if (error.status === 401 && fallback === "Something went wrong. Try again.")
    return "Your session expired. Log in again.";
  return error.code && known[error.code] ? known[error.code] : fallback;
}
