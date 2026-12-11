type LeaveRequest = (leave: () => void) => void;

function sameEditorDocument(url: string) {
  const target = new URL(url, location.href);
  return target.origin === location.origin && target.pathname === location.pathname && target.search === location.search;
}

function traversal(event: Event) {
  if (!('navigationType' in event) || event.navigationType !== 'traverse' || !('destination' in event)) return null;
  const destination = event.destination;
  if (!destination || typeof destination !== 'object' || !('sameDocument' in destination) || destination.sameDocument !== true || !('key' in destination) || typeof destination.key !== 'string' || !('url' in destination) || typeof destination.url !== 'string') return null;
  return { key: destination.key, url: destination.url };
}

export function protectEditorHistory(blocked: () => boolean, request: LeaveRequest) {
  const navigation = 'navigation' in window ? window.navigation : null;
  if (navigation instanceof EventTarget && 'traverseTo' in navigation && typeof navigation.traverseTo === 'function') {
    const traverseTo = navigation.traverseTo.bind(navigation);
    let permitted: string | null = null;
    const navigate = (event: Event) => {
      const target = traversal(event);
      if (!target || !event.cancelable || sameEditorDocument(target.url)) return;
      if (permitted === target.key) { permitted = null; return; }
      if (!blocked()) return;
      event.preventDefault();
      request(() => {
        permitted = target.key;
        const result: unknown = traverseTo(target.key);
        if (result && typeof result === 'object' && 'finished' in result && result.finished instanceof Promise) void result.finished.catch(() => { permitted = null; });
      });
    };
    navigation.addEventListener('navigate', navigate);
    return () => navigation.removeEventListener('navigate', navigate);
  }
  return protectIndexedHistory(blocked, request);
}

const indexKey = '__dinoEditorHistory';
function historyIndex(state: unknown): number | null {
  if (!state || typeof state !== 'object' || !(indexKey in state)) return null;
  const index = state[indexKey];
  return typeof index === 'number' && Number.isSafeInteger(index) ? index : null;
}
function indexedState(state: unknown, index: number) {
  return { ...(state && typeof state === 'object' ? state : {}), [indexKey]: index };
}

function protectIndexedHistory(blocked: () => boolean, request: LeaveRequest) {
  const originalPush = history.pushState;
  const originalReplace = history.replaceState;
  let current = historyIndex(history.state) ?? 0;
  let currentUrl = location.href;
  let permitted: number | null = null;
  let restore: (() => void) | null = null;
  originalReplace.call(history, indexedState(history.state, current), '');
  const push: History['pushState'] = function (state: unknown, unused: string, url?: string | URL | null) {
    originalPush.call(history, indexedState(state, current + 1), unused, url);
    current++; currentUrl = location.href;
  };
  const replace: History['replaceState'] = function (state: unknown, unused: string, url?: string | URL | null) {
    originalReplace.call(history, indexedState(state, current), unused, url);
    currentUrl = location.href;
  };
  history.pushState = push;history.replaceState = replace;
  const pop = (event: PopStateEvent) => {
    const target = historyIndex(event.state);
    if (restore) { event.stopImmediatePropagation();const done = restore;restore = null;done();return; }
    if (target === null) return;
    if (permitted === target) { permitted = null;current = target;currentUrl = location.href;return; }
    const previous = new URL(currentUrl);
    const next = new URL(location.href);
    if (!blocked() || target === current || (previous.pathname === next.pathname && previous.search === next.search)) { current = target;currentUrl = location.href;return; }
    event.stopImmediatePropagation();
    const delta = target - current;
    restore = () => request(() => { permitted = target;history.go(delta); });
    history.go(-delta);
  };
  window.addEventListener('popstate', pop, true);
  return () => {
    window.removeEventListener('popstate', pop, true);
    if (history.pushState === push) history.pushState = originalPush;
    if (history.replaceState === replace) history.replaceState = originalReplace;
  };
}
