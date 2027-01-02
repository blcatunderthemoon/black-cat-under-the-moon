/**
 * /signup — Email + Password registration page
 */

import { useState, useEffect } from 'react';
import { useRouter } from 'next/router';
import Head from 'next/head';
import Link from 'next/link';
import { useAuth } from '../lib/auth-context.js';
import { resolvePostAuthDestination, navigateAfterAuth } from '../lib/post-auth-redirect.js';
import {
  validateDisplayName,
  sanitizeDisplayNameInput,
  DISPLAY_NAME_MAX_LENGTH,
  DISPLAY_NAME_FIELD_LABEL,
  DISPLAY_NAME_PLACEHOLDER,
} from '../lib/display-name-policy.js';
import { validateEmail, validatePassword, PASSWORD_MIN_LENGTH, PASSWORD_PLACEHOLDER } from '../lib/auth-credentials-policy.js';
import { isDuplicateSignupError } from '../lib/auth-signup-errors.js';
import AppShell from '../components/AppShell.js';
import AuthBrandHeader from '../components/AuthBrandHeader.js';
import PasswordRequirementsChecklist from '../components/PasswordRequirementsChecklist.js';
import { HeaderMailIcon } from '../components/UiIcons.js';

export default function SignupPage() {
  const { signUp, session, loading } = useAuth();
  const router = useRouter();
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [agreed, setAgreed] = useState(false);
  const [error, setError] = useState('');
  const [nameError, setNameError] = useState('');
  const [success, setSuccess] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  function updateNameError(value, { allowEmpty = false } = {}) {
    const trimmed = String(value || '').trim();
    if (!trimmed) {
      setNameError(allowEmpty ? '請填寫英文名字。' : '');
      return !allowEmpty;
    }
    const nameCheck = validateDisplayName(value);
    setNameError(nameCheck.ok ? '' : nameCheck.error);
    return nameCheck.ok;
  }

  useEffect(() => {
    if (!loading && session && router.isReady) {
      const dest = resolvePostAuthDestination(router.query.redirect);
      navigateAfterAuth(router, dest);
    }
  }, [session, loading, router.isReady, router.query.redirect, router]);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');

    if (!updateNameError(displayName, { allowEmpty: true })) {
      document.getElementById('signup-display-name')?.focus();
      return;
    }
    const nameCheck = validateDisplayName(displayName);
    const emailCheck = validateEmail(email);
    if (!emailCheck.ok) { setError(emailCheck.error); return; }
    const passwordCheck = validatePassword(password);
    if (!passwordCheck.ok) { setError(passwordCheck.error); return; }
    if (password !== confirm) { setError('兩次輸入嘅密碼唔一樣。'); return; }
    if (!agreed) { setError('請先同意使用條款同私隱政策。'); return; }

    setSubmitting(true);

    try {
      const emailFormatRes = await fetch('/api/auth/check-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: emailCheck.value }),
      });
      const emailFormatData = await emailFormatRes.json().catch(() => ({}));
      if (!emailFormatRes.ok) {
        setError(emailFormatData.error || '暫時核對唔到電郵，請稍後再試。');
        return;
      }

      const nameAvailabilityRes = await fetch('/api/auth/check-display-name', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ display_name: nameCheck.value }),
      });
      const nameAvailabilityData = await nameAvailabilityRes.json().catch(() => ({}));
      if (!nameAvailabilityRes.ok) {
        setError(nameAvailabilityData.error || '暫時核對唔到名字，請稍後再試。');
        return;
      }
      if (!nameAvailabilityData.available) {
        setError('呢個名已經有人用，試吓另一個名。');
        return;
      }

      const { data: signUpData, error: signUpError } = await signUp(
        emailCheck.value,
        passwordCheck.value,
        nameCheck.value,
      );

      if (signUpError || isDuplicateSignupError(signUpError, signUpData)) {
        if (isDuplicateSignupError(signUpError, signUpData)) {
          setSuccess(true);
          return;
        } else if (signUpError?.message?.includes('rate limit') || signUpError?.status === 429) {
          setError('暫時寄唔到電郵，請等幾分鐘再試。');
        } else if (signUpError?.message?.includes('invalid') && signUpError?.message?.includes('email')) {
          setError('電郵格式唔啱，請再輸入一次。');
        } else {
          setError('註冊失敗：' + (signUpError?.message || '請稍後再試。'));
        }
        return;
      }

      setSuccess(true);
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) return null;

  const redirect = typeof router.query.redirect === 'string' ? router.query.redirect : '';
  const redirectQuery = redirect ? `?redirect=${encodeURIComponent(redirect)}` : '';

  if (success) {
    return (
      <>
        <Head><title>驗證電郵 — Black Cat Under The Moon</title></Head>
        <AppShell centered hideHeader homeBack pageClassName="app-page--signup">
          <div className="pixel-card pixel-card--auth pixel-card--signup pixel-card--signup-success">
            <AuthBrandHeader showLoginArt tagline="睇吓你嘅電郵" />
            <p className="signup-success__icon" aria-hidden="true"><HeaderMailIcon size={40} /></p>
            <p className="signup-success__body pixel-subtitle">
              如果呢個電郵可以註冊，我哋會寄驗證信去
              <strong className="signup-success__email">{email}</strong>
              撳信入面嘅連結就可以驗證帳戶。已經有帳戶？直接登入就得。
            </p>
            <Link href={`/login${redirectQuery}`} className="pixel-btn pixel-btn--primary pixel-btn--signup">
              返去登入
            </Link>
          </div>
        </AppShell>
      </>
    );
  }

  return (
    <>
      <Head><title>註冊 — Black Cat Under The Moon</title></Head>
      <AppShell centered hideHeader homeBack pageClassName="app-page--signup">
        <div className="pixel-card pixel-card--auth pixel-card--signup">
          <AuthBrandHeader showLoginArt tagline="建立帳戶" />

          <form onSubmit={handleSubmit} className="pixel-form pixel-form--signup" noValidate>
            <label className="pixel-label pixel-label--with-meta" htmlFor="signup-display-name">
              <span>{DISPLAY_NAME_FIELD_LABEL}</span>
              <span className="pixel-char-count" aria-live="polite">
                {displayName.length}/{DISPLAY_NAME_MAX_LENGTH}
              </span>
            </label>
            <input
              id="signup-display-name"
              type="text"
              value={displayName}
              onChange={(e) => {
                const next = sanitizeDisplayNameInput(e.target.value);
                setDisplayName(next);
                updateNameError(next);
              }}
              onBlur={(e) => updateNameError(e.target.value)}
              placeholder={DISPLAY_NAME_PLACEHOLDER}
              maxLength={DISPLAY_NAME_MAX_LENGTH}
              className="pixel-input"
              disabled={submitting}
              autoComplete="given-name"
              autoCapitalize="words"
              autoCorrect="off"
              spellCheck={false}
              aria-invalid={nameError ? 'true' : 'false'}
              aria-describedby={nameError ? 'signup-display-name-error' : undefined}
            />
            {nameError ? (
              <p id="signup-display-name-error" className="pixel-error" role="alert">
                {nameError}
              </p>
            ) : null}

            <label className="pixel-label" htmlFor="signup-email">電郵</label>
            <input
              id="signup-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="your@email.com"
              autoComplete="email"
              className="pixel-input"
              disabled={submitting}
            />

            <label className="pixel-label" htmlFor="signup-password">密碼</label>
            <input
              id="signup-password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={PASSWORD_PLACEHOLDER}
              minLength={PASSWORD_MIN_LENGTH}
              autoComplete="new-password"
              className="pixel-input"
              disabled={submitting}
            />
            <PasswordRequirementsChecklist password={password} className="password-requirements--signup" />

            <label className="pixel-label" htmlFor="signup-confirm">再輸入一次密碼</label>
            <input
              id="signup-confirm"
              type="password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              placeholder="再輸入一次密碼"
              autoComplete="new-password"
              className="pixel-input"
              disabled={submitting}
            />

            <label className="pixel-check-row auth-terms">
              <input
                type="checkbox"
                checked={agreed}
                onChange={(e) => setAgreed(e.target.checked)}
                style={{ accentColor: 'var(--accent)' }}
                disabled={submitting}
              />
              <span>
                我同意{' '}
                <a href="/tos.html" target="_blank" rel="noopener" className="pixel-link">使用條款</a>
                {' '}同{' '}
                <a href="/privacy.html" target="_blank" rel="noopener" className="pixel-link">私隱政策</a>
              </span>
            </label>

            {error && <p role="alert" className="pixel-error">{error}</p>}

            <button type="submit" className="pixel-btn pixel-btn--primary pixel-btn--signup" disabled={submitting}>
              {submitting ? '註冊緊…' : '立即註冊'}
            </button>
          </form>

          <p className="pixel-footer-text">
            已經有帳戶？{' '}
            <Link href={`/login${redirectQuery}`} className="pixel-link">登入</Link>
          </p>
        </div>
      </AppShell>
    </>
  );
}
