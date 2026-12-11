"use client";

import { createContext, useCallback, useContext, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type ReactNode, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { BASE_PATH } from '@/lib/base-path';
import { protectEditorHistory } from '@/lib/editor-navigation';
import { shouldProtectEditor, unsavedEditorMessage, type EditorLeaveState } from '@/lib/unsaved-card';

const clean: EditorLeaveState = { dirty: false, uploading: false, note: false, saving: false };
type Registration = { owner: symbol; state: EditorLeaveState };
type PendingLeave = { run: () => void; logout: boolean; message: string };
type Guard = {
  update: (owner: symbol, state: EditorLeaveState) => void;
  clear: (owner: symbol) => void;
  blocked: () => boolean;
  request: (leave: () => void, logout?: boolean) => void;
};
const GuardContext = createContext<Guard | null>(null);

function useGuard() {
  const guard = useContext(GuardContext);
  if (!guard) throw new Error('Editor navigation requires its provider.');
  return guard;
}

export function EditorNavigationProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const registration = useRef<Registration | null>(null);
  const [pending, setPending] = useState<PendingLeave | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const stay = useRef<HTMLButtonElement>(null);
  const titleId = useId();const messageId = useId();
  const update = useCallback((owner: symbol, state: EditorLeaveState) => {
    registration.current = { owner, state };
    if (!state.saving) setNotice(null);
  }, []);
  const clear = useCallback((owner: symbol) => {
    if (registration.current?.owner === owner) registration.current = null;
  }, []);
  const blocked = useCallback(() => shouldProtectEditor(registration.current?.state ?? clean), []);
  const request = useCallback((run: () => void, logout = false) => {
    const state = registration.current?.state ?? clean;
    if (state.saving) { setNotice('Saving your card. Please wait before leaving.');return; }
    if (!shouldProtectEditor(state)) { run();return; }
    setPending({ run, logout, message: unsavedEditorMessage(state) });
  }, []);
  const guard = useMemo(() => ({ update, clear, blocked, request }), [update, clear, blocked, request]);

  useEffect(() => protectEditorHistory(blocked, request), [blocked, request]);
  useEffect(() => {
    const click = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || !blocked()) return;
      const link = event.target instanceof Element ? event.target.closest('a[href]') : null;
      if (!(link instanceof HTMLAnchorElement) || link.hasAttribute('download') || (link.target && link.target !== '_self')) return;
      const url = new URL(link.href);
      if (url.origin !== location.origin || !['http:', 'https:'].includes(url.protocol) || (url.pathname === location.pathname && url.search === location.search)) return;
      if (BASE_PATH && url.pathname !== BASE_PATH && !url.pathname.startsWith(BASE_PATH + '/')) return;
      const pathname = BASE_PATH ? url.pathname.slice(BASE_PATH.length) || '/' : url.pathname;
      event.preventDefault();event.stopImmediatePropagation();
      request(() => router.push(pathname + url.search + url.hash));
    };
    document.addEventListener('click', click, true);
    return () => document.removeEventListener('click', click, true);
  }, [blocked, request, router]);
  useEffect(() => {
    const node = dialog.current;
    if (pending && node && !node.open) { node.showModal();stay.current?.focus(); }
    else if (!pending && node?.open) node.close();
  }, [pending]);
  const cancel = () => { dialog.current?.close();setPending(null); };
  const leave = () => { const action = pending?.run;dialog.current?.close();setPending(null);action?.(); };

  return <GuardContext.Provider value={guard}>
    {children}
    {notice && <p role="status" className="fixed bottom-4 left-1/2 z-50 w-max max-w-[calc(100vw-2rem)] -translate-x-1/2 rounded-md border border-line bg-panel px-4 py-3 text-sm text-ink shadow-xl">{notice}</p>}
    <dialog ref={dialog} aria-labelledby={titleId} aria-describedby={messageId} onCancel={(event) => { event.preventDefault();cancel(); }} onClick={(event) => { const rect = event.currentTarget.getBoundingClientRect();if (event.target === event.currentTarget && (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom)) cancel(); }} className="fixed inset-0 m-auto w-[calc(100%_-_2rem)] max-w-md rounded-xl border border-line bg-panel p-5 text-ink shadow-xl backdrop:bg-black/60">
      <h2 id={titleId} className="text-center text-base font-semibold">{pending?.logout ? 'Log out without saving?' : 'Leave without saving?'}</h2>
      <p id={messageId} className="mt-2 text-center text-sm text-mute">{pending?.message}</p>
      <div className="mt-5 flex flex-wrap justify-center gap-2">
        <button ref={stay} type="button" onClick={cancel} className="rounded-md border border-line px-4 py-1.5 text-sm hover:bg-panel-hi">Stay in editor</button>
        <button type="button" onClick={leave} className="rounded-md bg-danger px-4 py-1.5 text-sm font-semibold text-white hover:opacity-90">{pending?.logout ? 'Log out without saving' : 'Leave without saving'}</button>
      </div>
    </dialog>
  </GuardContext.Provider>;
}

export function useEditorLeaveProtection(state: EditorLeaveState) {
  const guard = useGuard();
  const owner = useRef(Symbol('card editor'));
  useLayoutEffect(() => { guard.update(owner.current, state); });
  useLayoutEffect(() => { const id = owner.current;return () => guard.clear(id); }, [guard]);
  const enabled = shouldProtectEditor(state);
  useEffect(() => {
    if (!enabled) return;
    const unload = (event: BeforeUnloadEvent) => { event.preventDefault();event.returnValue = ''; };
    window.addEventListener('beforeunload', unload);
    return () => window.removeEventListener('beforeunload', unload);
  }, [enabled]);
}

export function GuardedLogoutForm({ action, children, beforeSubmit }: { action: (data: FormData) => void | Promise<void>; children: ReactNode; beforeSubmit?: () => Promise<boolean> }) {
  const guard = useGuard();
  const approved = useRef(false);
  const submit = (event: FormEvent<HTMLFormElement>) => {
    if (approved.current) { approved.current = false;return; }
    if (!guard.blocked() && !beforeSubmit) return;
    event.preventDefault();
    const form = event.currentTarget;
    guard.request(() => {
      void (async () => {
        if (beforeSubmit && !await beforeSubmit()) return;
        approved.current = true;form.requestSubmit();
      })();
    }, true);
  };
  return <form action={action} onSubmit={submit}>{children}</form>;
}
