/**
 * /forgot-password — Request password reset email
 */

import { useState } from 'react';
import { useRouter } from 'next/router';
import Head from 'next/head';
import Link from 'next/link';
import { useAuth } from '../lib/auth-context.js';
import { validateEmail } from '../lib/auth-credentials-policy.js';
import AppShell from '../components/AppShell.js';
import AuthBrandHeader from '../components/AuthBrandHeader.js';
import { HeaderMailIcon } from '../components/UiIcons.js';

function buildRedirectQuery(redirect) {
  if (!redirect || typeof redirect !== 'string') return '';
  return `?redirect=${encodeURIComponent(redirect)}`;
}

export default function ForgotPasswordPage() {
  const { resetPassword } = useAuth();
  const router = useRouter();
  const redirect = typeof router.query.redirect === 'string' ? router.query.redirect : '';
  const redirectQuery = buildRedirectQuery(redirect);

  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');

    const emailCheck = validateEmail(email);
    if (!emailCheck.ok) {
      setError(emailCheck.error);
      return;
    }

    setSubmitting(true);
    const { error: resetError } = await resetPassword(emailCheck.value, redirect || undefined);
    setSubmitting(false);

    if (resetError) {
      if (resetError.message?.includes('rate limit') || resetError.status === 429) {
        setError('暫時寄唔到電郵，請等幾分鐘再試。');
      } else if (resetError.message?.includes('invalid') && resetError.message?.includes('email')) {
        setError('電郵格式唔啱，請再輸入一次。');
      } else {
        setError('暫時寄唔到重設連結，請稍後再試。');
      }
      return;
    }

    setSuccess(true);
  }

  if (success) {
    return (
      <>
        <Head><title>重設密碼 — Black Cat Under The Moon</title></Head>
        <AppShell centered hideHeader homeBack>
          <div className="pixel-card pixel-card--auth">
            <AuthBrandHeader showLoginArt tagline="睇吓你嘅電郵" />
            <div style={{ fontSize: 40 }} aria-hidden="true"><HeaderMailIcon size={40} /></div>
            <p className="pixel-subtitle" style={{ lineHeight: 1.8 }}>
              如果你用呢個電郵註冊過，我哋會寄重設連結去<br />
              <strong style={{ color: '#efbad0' }}>{email}</strong><br />
              撳信入面嘅連結重設密碼。收唔到？試吓睇埋垃圾郵件。
            </p>
            <Link
              href={`/login${redirectQuery}`}
              className="pixel-btn pixel-btn--primary"
              style={{ textDecoration: 'none' }}
            >
              返去登入
            </Link>
          </div>
        </AppShell>
      </>
    );
  }

  return (
    <>
      <Head><title>唔記得密碼 — Black Cat Under The Moon</title></Head>
      <AppShell centered hideHeader homeBack>
        <div className="pixel-card pixel-card--auth">
          <AuthBrandHeader showLoginArt tagline="唔記得密碼？" />
          <p className="pixel-subtitle">輸入註冊時用嘅電郵，我哋會寄重設密碼連結畀你。</p>

          <form onSubmit={handleSubmit} className="pixel-form">
            <label className="pixel-label" htmlFor="recovery-email">電郵</label>
            <input id="recovery-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              autoComplete="email"
              className="pixel-input"
              disabled={submitting}
            />

            {error && <p role="alert" className="pixel-error">{error}</p>}

            <button type="submit" className="pixel-btn pixel-btn--primary" disabled={submitting}>
              {submitting ? '寄緊…' : '寄出重設連結'}
            </button>
          </form>

          <p className="pixel-footer-text">
            <Link href={`/login${redirectQuery}`} className="pixel-link">返去登入</Link>
          </p>
        </div>
      </AppShell>
    </>
  );
}
