import { useEffect } from 'react';

const MIN_MS = 900;
const MAX_MS = 2400;
const FADE_MS = 280;

export default function MoonBootSplash() {
  useEffect(() => {
    const root = document.documentElement;
    const boot = document.getElementById('moon-boot');
    if (!root.classList.contains('moon-booting')) {
      boot?.setAttribute('aria-hidden', 'true');
      return undefined;
    }
    boot?.removeAttribute('aria-hidden');

    const started = Date.now();
    let finished = false;
    let fadeTimer = 0;
    let hideTimer = 0;

    const hide = () => {
      root.classList.remove('moon-booting');
      if (boot) {
        boot.classList.remove('moon-boot--out');
        boot.setAttribute('aria-hidden', 'true');
      }
    };

    const finish = () => {
      if (finished) return;
      finished = true;
      const wait = Math.max(0, MIN_MS - (Date.now() - started));
      fadeTimer = window.setTimeout(() => {
        boot?.classList.add('moon-boot--out');
        hideTimer = window.setTimeout(hide, FADE_MS);
      }, wait);
    };

    if (document.readyState === 'complete') finish();
    else window.addEventListener('load', finish, { once: true });
    const cap = window.setTimeout(finish, MAX_MS);

    return () => {
      window.clearTimeout(cap);
      window.clearTimeout(fadeTimer);
      window.clearTimeout(hideTimer);
      window.removeEventListener('load', finish);
    };
  }, []);

  return null;
}
