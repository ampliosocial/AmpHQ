'use client';

import React, { useState } from 'react';
import { loginAction } from '@/actions/auth';
import { Logo } from '@/components/ui/Logo';
import DotField from '@/components/auth/DotField';
import SignInLoader from '@/components/auth/SignInLoader';
import { SFIcon, sfEnvelope, sfLock, sfEye, sfEyeSlash } from '@/components/icons';

// Feelz Bot palette: light page, white panel, blue heading and button
const PAGE = '#f1f2f4';
const TEXT = '#25272b';
const BLUE = '#2467b8';

export default function LoginPage() {
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<{ username?: string; password?: string }>({});

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErrorMessage(null);

    const errors: { username?: string; password?: string } = {};
    if (!username.trim()) {
      errors.username = 'Enter your username.';
    }
    if (!password) {
      errors.password = 'Enter your password.';
    }

    // Errors stay under their field until the user types in it.
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    setFieldErrors({});
    setLoading(true);
    try {
      const formData = new FormData(e.currentTarget);
      const res = await loginAction(formData);

      if (res?.error) {
        setErrorMessage(res.error);
        setLoading(false);
      }
    } catch {
      // Client-side navigation / redirect
    }
  }

  const fieldError = (key: 'username' | 'password', message = fieldErrors[key]) =>
    message ? (
      <p
        id={`${key}-error`}
        role="alert"
        className="amp-login-error mt-2"
        style={{ fontSize: 12.5, lineHeight: '16px', color: '#f87171' }}
      >
        {message}
      </p>
    ) : null;

  const inputClass =
    'amp-login-input w-full h-12 pl-11 pr-4 rounded-[8px] text-[14px] transition-colors focus:outline-none';

  return (
    <div
      className="relative h-screen w-screen overflow-hidden flex items-center justify-center px-5"
      style={{ background: PAGE, color: TEXT, fontFamily: 'var(--font-family)', colorScheme: 'light' }}
    >
      <DotField rgb="36, 103, 184" />

      {/* Soft centre glow behind the panel */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{ background: 'radial-gradient(60% 55% at 50% 50%, rgba(241,242,244,0.97) 0%, rgba(241,242,244,0.7) 55%, rgba(241,242,244,0) 100%)' }}
        aria-hidden
      />

      <div className="relative z-10 w-full max-w-[400px]">
        {/* Brand: sits above the panel without pushing it off centre */}
        <div className="absolute bottom-full inset-x-0 mb-7 flex items-center justify-center gap-2.5 select-none">
          <Logo size={26} fill={BLUE} />
          <div className="leading-tight">
            <div style={{ fontSize: 15, fontWeight: 700, letterSpacing: '-0.01em', color: BLUE }}>AmpHQ</div>
            <div style={{ fontSize: 11, opacity: 0.55 }}>A product of Feelz Films</div>
          </div>
        </div>

        {/* Panel */}
        <div
          className="rounded-[14px] p-7 sm:p-8"
          style={{ background: '#ffffff', border: 'none', boxShadow: '0 14px 36px -10px rgba(27,31,36,0.18), 0 2px 8px rgba(27,31,36,0.06), 0 0 0 1px rgba(27,31,36,0.04)' }}
        >
          <h1 style={{ fontSize: 32, fontWeight: 600, letterSpacing: '-1.1px', lineHeight: 1.1, color: BLUE }}>Welcome back.</h1>
          <p className="mt-1" style={{ fontSize: 14, opacity: 0.65 }}>
            Sign in to your workspace.
          </p>

          <form onSubmit={handleSubmit} method="POST" action="#" noValidate className="mt-7 flex flex-col gap-4" autoComplete="on">
            <div className="relative">
              <label htmlFor="username" className="block mb-2" style={{ fontSize: 13, fontWeight: 500, opacity: 0.7 }}>
                Username
              </label>
              <div className="relative">
                <SFIcon icon={sfEnvelope} className="w-3.5 h-3.5 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none opacity-50" />
                <input
                  id="username"
                  name="username"
                  type="text"
                  value={username}
                  onChange={(e) => {
                    setUsername(e.target.value);
                    setErrorMessage(null);
                    if (fieldErrors.username) setFieldErrors((prev) => ({ ...prev, username: undefined }));
                  }}
                  // "username" asks the browser for this site's saved logins (and passkeys), not form history or contact emails.
                  autoComplete="username webauthn"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  placeholder="Enter your username"
                  className={inputClass}
                  data-invalid={!!fieldErrors.username}
                  aria-invalid={!!fieldErrors.username}
                  aria-describedby={fieldErrors.username ? 'username-error' : undefined}
                />
              </div>
              {fieldError('username')}
            </div>

            <div className="relative">
              <label htmlFor="password" className="block mb-2" style={{ fontSize: 13, fontWeight: 500, opacity: 0.7 }}>
                Password
              </label>
              <div className="relative flex items-center">
                <SFIcon icon={sfLock} className="w-3.5 h-3.5 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none opacity-50" />
                <input
                  id="password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    setErrorMessage(null);
                    if (fieldErrors.password) setFieldErrors((prev) => ({ ...prev, password: undefined }));
                  }}
                  autoComplete="current-password"
                  placeholder="••••••••••"
                  className={`${inputClass} pr-11`}
                  data-invalid={!!fieldErrors.password || !!errorMessage}
                  aria-invalid={!!fieldErrors.password || !!errorMessage}
                  aria-describedby={fieldErrors.password || errorMessage ? 'password-error' : undefined}
                />
                <button
                  type="button"
                  tabIndex={-1}
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-3.5 p-1 cursor-pointer opacity-55 hover:opacity-100 transition-opacity"
                  title={showPassword ? 'Hide password' : 'Show password'}
                >
                  <SFIcon icon={showPassword ? sfEyeSlash : sfEye} className="w-3.5 h-3.5" />
                </button>
              </div>
              {fieldError('password', fieldErrors.password || errorMessage || undefined)}
            </div>

            <button
              type="submit"
              disabled={loading}
              className="amp-login-btn w-full h-12 mt-3 rounded-[8px] flex items-center justify-center cursor-pointer disabled:opacity-60"
              style={{ color: '#ffffff', fontSize: 14, fontWeight: 600 }}
            >
              Sign in
            </button>
          </form>
        </div>
      </div>

      {loading && <SignInLoader />}
    </div>
  );
}
