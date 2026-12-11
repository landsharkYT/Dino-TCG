"use client";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { logout } from "@/db/actions";
import { GuardedLogoutForm } from "@/components/editor/editor-navigation-guard";
import { accountDraftKey, deckDraftSchema } from "@/lib/account-decks";
import { withBasePath } from "@/lib/base-path";

type DraftGuard = { dirty: boolean; save: () => Promise<boolean> };
const DraftContext = createContext<{
  register: (draft: DraftGuard | null) => void;
  ask: (userId: string) => Promise<boolean>;
} | null>(null);
export function AccountDraftProvider({ children }: { children: ReactNode }) {
  const current = useRef<DraftGuard | null>(null);
  const [pending, setPending] = useState<{
    resolve: (leave: boolean) => void;
    save: () => Promise<boolean>;
  } | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (pending && !dialog.current?.open) dialog.current?.showModal();
  }, [pending]);
  const register = useCallback((draft: DraftGuard | null) => {
    current.current = draft;
  }, []);
  const ask = (userId: string) => {
    let guard = current.current;
    if (!guard?.dirty) {
      const raw = localStorage.getItem(accountDraftKey(userId));
      if (!raw) return Promise.resolve(true);
      guard = {
        dirty: true,
        save: async () => {
          try {
            const draft = deckDraftSchema.parse(JSON.parse(raw));
            const response = await fetch(withBasePath("/api/decks"), {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ op: "save", deck: draft }),
            });
            if (response.ok) localStorage.removeItem(accountDraftKey(userId));
            return response.ok;
          } catch {
            return false;
          }
        },
      };
    }
    const save = guard.save;
    setSaveFailed(false);
    return new Promise<boolean>((resolve) => setPending({ resolve, save }));
  };
  const resolve = (leave: boolean) => {
    pending?.resolve(leave);
    setPending(null);
  };
  return (
    <DraftContext.Provider value={{ register, ask }}>
      {children}
      {pending && (
        <dialog
          ref={dialog}
          onCancel={(event) => {
            event.preventDefault();
            resolve(false);
          }}
          role="alertdialog"
          aria-modal="true"
          aria-label="Unsaved changes"
          className="fixed inset-0 m-auto w-[calc(100%-2rem)] max-w-md rounded border border-line bg-panel p-5 text-ink backdrop:bg-black/60"
        >
          <p>
            You have unsaved deck changes. Save them before logging out, or
            discard them and log out.
          </p>
          {saveFailed && (
            <p role="alert" className="mt-3 text-sm">
              Something went wrong. Try again.
            </p>
          )}
          <div className="mt-5 flex flex-wrap gap-3">
            <button
              disabled={saving}
              className="rounded bg-primary px-3 py-2 text-primary-ink"
              onClick={async () => {
                setSaving(true);
                try {
                  if (await pending.save()) resolve(true);
                  else setSaveFailed(true);
                } finally {
                  setSaving(false);
                }
              }}
            >
              Save and log out
            </button>
            <button disabled={saving} onClick={() => resolve(true)}>
              Discard and log out
            </button>
            <button disabled={saving} onClick={() => resolve(false)} autoFocus>
              Cancel
            </button>
          </div>
        </dialog>
      )}
    </DraftContext.Provider>
  );
}
export function useAccountDraftGuard(
  dirty: boolean,
  save: () => Promise<boolean>,
) {
  const context = useContext(DraftContext);
  const register = context?.register;
  useLayoutEffect(() => {
    register?.({ dirty, save });
    return () => register?.(null);
  }, [register, dirty, save]);
  useEffect(() => {
    if (!dirty) return;
    const leave = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", leave);
    return () => window.removeEventListener("beforeunload", leave);
  }, [dirty]);
}
export function useAccountLogoutGate(userId: string) {
  const context = useContext(DraftContext);
  return () => (context ? context.ask(userId) : Promise.resolve(true));
}
export function AccountLogoutButton({ userId }: { userId: string }) {
  const context = useContext(DraftContext);
  return (
    <GuardedLogoutForm
      beforeSubmit={() =>
        context ? context.ask(userId) : Promise.resolve(true)
      }
      action={async () => {
        await logout();
        localStorage.removeItem(accountDraftKey(userId));
        location.assign(withBasePath("/auth/login"));
      }}
    >
      <button
        type="submit"
        className="whitespace-nowrap text-faint hover:text-mute"
      >
        Log out
      </button>
    </GuardedLogoutForm>
  );
}
