import {useEffect, useRef, useState} from 'react';
import {validateEmail} from '../lib/auth-credentials-policy';
import s from '../styles/Eros.module.css';

export default function MoonNotifySheet({defaultEmail = '', open = false, onOpenChange}) {
  const input = useRef(null);
  const [email, setEmail] = useState(defaultEmail);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (open) input.current?.focus();
  }, [open]);

  async function submit(event) {
    event.preventDefault();
    const checked = validateEmail(email);
    if (!checked.ok) {
      setError(checked.error);
      input.current?.focus();
      return;
    }
    setBusy(true);
    setError('');
    try {
      const res = await fetch('/api/eros/notify-next', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({email: checked.value}),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || '暫時未能記下，請稍後再試。');
        return;
      }
      setDone(true);
      onOpenChange?.(false);
    } catch {
      setError('暫時未能記下，請稍後再試。');
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return <p className={s.notifyInlineDone} role="status">收到。下一期開放前會用呢個電郵通知你。</p>;
  }

  return (
    <div className={open ? `${s.notifyInline} ${s.notifyInlineOpen}` : s.notifyInline}>
      <button
        type="button"
        className={s.notifyNext}
        aria-expanded={open}
        aria-controls="notify-next-panel"
        onClick={() => {
          const next = !open;
          onOpenChange?.(next);
          setError('');
          if (next) setEmail(defaultEmail);
        }}
      >
        下一期開放前通知我
      </button>
      {open && (
        <form id="notify-next-panel" className={s.notifyInlineForm} onSubmit={submit} noValidate>
          <p>留下電郵。下期開放報名時先會通知你，唔會用嚟配對。</p>
          <label htmlFor="notify-next-email">電郵</label>
          <input
            id="notify-next-email"
            ref={input}
            type="email"
            name="email"
            autoComplete="email"
            inputMode="email"
            value={email}
            onChange={event => setEmail(event.target.value)}
            placeholder="you@example.com"
            disabled={busy}
          />
          {error && <p className={s.notifySheetError} role="alert">{error}</p>}
          <button type="submit" className={s.notifySheetSubmit} disabled={busy}>
            {busy ? '記下中…' : '通知我'}
          </button>
          <p className={s.notifySheetNote}>
            詳見 <a href="/privacy.html">私隱政策</a>。
          </p>
        </form>
      )}
    </div>
  );
}
