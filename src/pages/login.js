/**
 * /login — Email + Password login page
 */

import { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/router';
import Head from 'next/head';
import Link from 'next/link';
import { useAuth } from '../lib/auth-context.js';
import { loadRememberLogin, saveRememberLogin } from '../lib/remember-account.js';
import { resolvePostAuthDestination, navigateAfterAuth } from '../lib/post-auth-redirect.js';
import { validateEmail } from '../lib/auth-credentials-policy.js';
import AppShell from '../components/AppShell.js';
import AuthBrandHeader from '../components/AuthBrandHeader.js';
import MoonLoading from '../components/MoonLoading.js';

export default function LoginPage() {
  const { signIn, session, loading } = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [error, setError] = useState('');
  const [phase, setPhase] = useState('');
  const submitting = !!phase;
  const pending = useRef(false);

  useEffect(() => {
    const saved = loadRememberLogin();
    if (saved.remember) {
      setRememberMe(true);
      setEmail(saved.email);
    }
  }, []);

  useEffect(() => {
    if (!loading && session && router.isReady && !pending.current) {
      const dest = resolvePostAuthDestination(router.query.redirect);
      navigateAfterAuth(router, dest);
    }
  }, [session, loading, router.isReady, router.query.redirect, router, submitting]);

  async function handleSubmit(e) {
    e.preventDefault();
    if (pending.current) return;
    setError('');
    const emailCheck = validateEmail(email);
    if (!emailCheck.ok) {
      setError(emailCheck.error);
      return;
    }
    if (!password) {
      setError('請填寫密碼。');
      return;
    }
    pending.current = true;
    setShowPassword(false);
    setPhase('登入中');
    const dest = resolvePostAuthDestination(router.query.redirect);
    if (dest === '/' || dest.startsWith('/?')) router.prefetch('/').catch(() => {});
    try {
      const { data, error: failure } = await signIn(emailCheck.value, password);
      if (failure || !data?.session?.access_token) {
        setError(failure?.message || '登入失敗，請再試。');
      } else {
        saveRememberLogin(rememberMe, email);
        setPhase('登入成功');
        navigateAfterAuth(router, dest);
        return;
      }
    } catch {
      setError('連線出現問題，請再試。');
    }
    pending.current = false;
    setPhase('');
  }

  if (loading) {
    return (
      <>
        <Head><title>登入 — Black Cat Under The Moon</title></Head>
        <AppShell centered hideHeader homeBack>
          <MoonLoading variant="hero" />
        </AppShell>
      </>
    );
  }

  const redirect = typeof router.query.redirect === 'string' ? router.query.redirect : '';
  const redirectQuery = redirect ? `?redirect=${encodeURIComponent(redirect)}` : '';

  return (
    <>
      <Head><title>登入 — Black Cat Under The Moon</title></Head>
      <AppShell centered hideHeader homeBack>
        <div className="pixel-card pixel-card--auth pixel-card--login">
          <AuthBrandHeader tagline="歡迎回來" />

          <form onSubmit={handleSubmit} className="pixel-form pixel-form--login">
            <label className="pixel-label">Email</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              autoComplete="email"
              className="pixel-input"
              disabled={submitting}
            />

            <label className="pixel-label" htmlFor="login-password">密碼</label>
            <div className="pixel-auth-password-wrap">
              <div className="login-password-field">
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="輸入密碼"
                  autoComplete="current-password"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  className="pixel-input ph-no-capture"
                  disabled={submitting}
                />
                <button
                  type="button"
                  aria-label={showPassword ? '隱藏密碼' : '顯示密碼'}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => setShowPassword((visible) => !visible)}
                  disabled={submitting}
                >
                  <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
                    <path d="M2 12Q12 -3 22 12Q12 27 2 12Z" />
                    <circle cx="12" cy="12" r="3" />
                    {showPassword && <path d="M3 3L21 21" />}
                  </svg>
                </button>
              </div>
              <div className="pixel-auth-password-footer">
                <label className="pixel-check-row pixel-check-row--inline">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    style={{ accentColor: 'var(--accent)' }}
                    disabled={submitting}
                  />
                  <span>記住帳號</span>
                </label>
                <Link href={`/forgot-password${redirectQuery}`} className="pixel-link pixel-link--subtle">
                  忘記密碼？
                </Link>
              </div>
            </div>

            {error && <p className="pixel-error">{error}</p>}

            <button type="submit" className="pixel-btn pixel-btn--primary login-submit" disabled={submitting} aria-busy={submitting}>
              <span role="status" aria-live="polite">{phase || '登入'}</span>
            </button>
          </form>

          <p className="pixel-footer-text">
            還沒有帳號？{' '}
            <Link href={`/signup${redirectQuery}`} className="pixel-link">立即註冊</Link>
          </p>
        </div>
      </AppShell>
    </>
  );
}
