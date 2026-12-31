import {useEffect} from 'react';

const BUILD = process.env.NEXT_PUBLIC_MOON_BUILD;
const DRAFT_KEY = 'moon-chat-draft';

function saveChatDraft() {
  const input = document.querySelector('input[aria-label="訊息"]');
  const value = input && 'value' in input ? String(input.value || '') : '';
  if (!value) return;
  try { sessionStorage.setItem(DRAFT_KEY, value); } catch {}
}

function reloadFor(version) {
  const key = 'moon-reload-' + version;
  try {
    const tries = Number(sessionStorage.getItem(key) || 0);
    if (tries >= 2) return;
    sessionStorage.setItem(key, String(tries + 1));
  } catch {}
  saveChatDraft();
  location.reload();
}

export default function MoonAppUpdate() {
  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    let stopped = false;
    let pending = '';
    let hadController = !!(navigator.serviceWorker && navigator.serviceWorker.controller);

    async function check() {
      if (stopped || document.hidden) return;
      try {
        const reg = await navigator.serviceWorker?.getRegistration();
        await reg?.update();
      } catch {}
      try {
        const res = await fetch('/api/eros/version', {cache: 'no-store'});
        if (!res.ok) return;
        const {version} = await res.json();
        if (version && BUILD && version !== BUILD) {
          pending = version;
          reloadFor(version);
        }
      } catch {}
    }

    function onVisible() {
      if (document.hidden) return;
      if (pending) reloadFor(pending);
      else check();
    }

    function onPageShow(event) {
      if (event.persisted) check();
    }

    function onControllerChange() {
      if (!hadController) {
        hadController = true;
        return;
      }
      check();
    }

    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/moon-sw.js', {updateViaCache: 'none'}).catch(() => {});
      navigator.serviceWorker.addEventListener('controllerchange', onControllerChange);
    }

    check();
    const timer = setInterval(check, 60000);
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('focus', onVisible);
    window.addEventListener('pageshow', onPageShow);

    return () => {
      stopped = true;
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('focus', onVisible);
      window.removeEventListener('pageshow', onPageShow);
      navigator.serviceWorker?.removeEventListener('controllerchange', onControllerChange);
    };
  }, []);

  return null;
}
