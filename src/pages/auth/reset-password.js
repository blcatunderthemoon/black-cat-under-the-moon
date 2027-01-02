/**
 * /auth/reset-password — Set new password after email recovery link
 */

import { useEffect, useState } from 'react';
import { useRouter } from 'next/router';
import Head from 'next/head';
import Link from 'next/link';
import { getBrowserClient } from '../../lib/auth-context.js';
import { validatePassword, PASSWORD_MIN_LENGTH, PASSWORD_PLACEHOLDER } from '../../lib/auth-credentials-policy.js';
import PasswordRequirementsChecklist from '../../components/PasswordRequirementsChecklist.js';
import AppShell from '../../components/AppShell.js';
import AuthBrandHeader from '../../components/AuthBrandHeader.js';
import MoonLoading from '../../components/MoonLoading.js';
import { resolvePostAuthDestination } from '../../lib/post-auth-redirect.js';
import { UiWarningIcon } from '../../components/UiIcons.js';
import {
  establishSessionFromAuthLink,
  resolveAuthRedirectPath,
  scrubAuthSecretsFromLocation,
} from '../../lib/auth-email-link.js';

function buildRedirectQuery(redirect) {
  if (!redirect || typeof redirect !== 'string') return '';
  return `?redirect=${encodeURIComponent(redirect)}`;
}

export default function ResetPasswordPage() {
  const router = useRouter();
  const [redirect, setRedirect] = useState('');
  const redirectQuery = buildRedirectQuery(redirect);

  const [status, setStatus] = useState('loading');
  const [errorMsg, setErrorMsg] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!router.isReady) return;

    async function initRecoverySession() {
      const client = getBrowserClient();
      if (!client) {
        setErrorMsg('暫時連唔到線，請重新載入。');
        setStatus('error');
        return;
      }

      const nextRedirect = resolveAuthRedirectPath(router.query);
      setRedirect(nextRedirect);

      const result = await establishSessionFromAuthLink(client, router.query);
      scrubAuthSecretsFromLocation();
      if (!result.ok) {
        setErrorMsg(result.message || '呢條連結已經失效，請再申請一次。');
        setStatus('error');
        return;
      }

      const { data: { session } } = await client.auth.getSession();
      if (!session) {
        setErrorMsg('呢條連結已經失效，請再申請一次。');
        setStatus('error');
        return;
      }

      const clean = nextRedirect
        ? `/auth/reset-password?redirect=${encodeURIComponent(nextRedirect)}`
        : '/auth/reset-password';
      if (typeof window !== 'undefined') {
        window.history.replaceState(window.history.state, '', clean);
      }

      setStatus('ready');
    }

    initRecoverySession();
  }, [router.isReady]); // eslint-disable-line react-hooks/exhaustive-deps

  async function handleSubmit(e) {
    e.preventDefault();
    setFormError('');

    const passwordCheck = validatePassword(password);
    if (!passwordCheck.ok) {
      setFormError(passwordCheck.error);
      return;
    }
    if (password !== confirm) {
      setFormError('兩次輸入嘅密碼唔一樣。');
      return;
    }

    setSubmitting(true);
    try {
      const client = getBrowserClient();
      const { error } = await client.auth.updateUser({ password: passwordCheck.value });
      if (error) {
        setFormError(error.message || '暫時改唔到密碼，請再試一次。');
        setSubmitting(false);
        return;
      }

      try {
        const { data: { session } } = await client.auth.getSession();
        if (session?.access_token) {
          await fetch('/api/auth/clear-login-lockout', {
            method: 'POST',
            headers: { Authorization: `Bearer ${session.access_token}` },
          });
        }
      } catch {
        /* lockout clear is best-effort */
      }

      const dest = resolvePostAuthDestination(redirect);
      if (dest.endsWith('.html')) {
        window.location.href = dest;
      } else {
        router.replace(dest);
      }
    } catch {
      setFormError('連線出咗問題，請再試一次。');
      setSubmitting(false);
    }
  }

  return (
    <>
      <Head>
        <title>重設密碼 — Black Cat Under The Moon</title>
        <meta name="referrer" content="no-referrer" />
        <meta name="robots" content="noindex, nofollow" />
      </Head>
      <AppShell centered hideHeader homeBack>
        <div className="pixel-card pixel-card--auth">
          <AuthBrandHeader showLoginArt tagline={status==='error'?'重設唔到密碼':'設定新密碼'} />
          {status === 'loading' && (
            <MoonLoading />
          )}

          {status === 'error' && (
            <>
              <div style={{ fontSize: 40 }} aria-hidden="true"><UiWarningIcon size={40} /></div>
              <p className="pixel-subtitle" style={{ lineHeight: 1.8 }}>{errorMsg}</p>
              <Link
                href={`/forgot-password${redirectQuery}`}
                className="pixel-btn pixel-btn--primary"
                style={{ marginTop: 8, textDecoration: 'none' }}
              >
                重新申請連結
              </Link>
              <Link
                href={`/login${redirectQuery}`}
                className="pixel-btn pixel-btn--ghost"
                style={{ marginTop: 8, textDecoration: 'none', width: '100%' }}
              >
                返去登入
              </Link>
            </>
          )}

          {status === 'ready' && (
            <>


              <form onSubmit={handleSubmit} className="pixel-form">
                <label className="pixel-label" htmlFor="new-password">新密碼</label>
                <input id="new-password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={PASSWORD_PLACEHOLDER}
                  minLength={PASSWORD_MIN_LENGTH}
                  autoComplete="new-password"
                  className="pixel-input"
                  disabled={submitting}
                />
                <PasswordRequirementsChecklist password={password} />

                <label className="pixel-label" htmlFor="repeat-password">再輸入一次密碼</label>
                <input id="repeat-password"
                  type="password"
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value)}
                  placeholder="再輸入一次密碼"
                  autoComplete="new-password"
                  className="pixel-input"
                  disabled={submitting}
                />

                {formError && <p role="alert" className="pixel-error">{formError}</p>}

                <button type="submit" className="pixel-btn pixel-btn--primary" disabled={submitting}>
                  {submitting ? '更新緊…' : '更新密碼'}
                </button>
              </form>
            </>
          )}
        </div>
      </AppShell>
    </>
  );
}
