'use client';

import React, { useState } from 'react';
import { loginAction } from '@/actions/auth';
import { Logo } from '@/components/ui/Logo';
import DotField from '@/components/auth/DotField';
import SignInLoader from '@/components/auth/SignInLoader';
import { SFIcon, sfEnvelope, sfLock, sfEye, sfEyeSlash } from '@/components/icons';

const CREAM = '#fffaf5';
const CHARCOAL = '#323231';

export default function LoginPage() {
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<{ username?: string; password?: string }>({});
  const [fadingOut, setFadingOut] = useState<{ username?: boolean; password?: boolean }>({});

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErrorMessage(null);

    const errors: { username?: string; password?: string } = {};
    if (!username.trim()) {
      errors.username = 'Please fill in this field.';
    }
    if (!password) {
      errors.password = 'Please fill in this field.';
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      setFadingOut({});

      // Start fade out after 1 second, then remove completely after transition
      setTimeout(() => {
        setFadingOut({ username: !!errors.username, password: !!errors.password });
        setTimeout(() => {
          setFieldErrors({});
          setFadingOut({});
        }, 300);
      }, 1000);
      return;
    }

    setFieldErrors({});
    setFadingOut({});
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

  const fieldError = (key: 'username' | 'password') =>
    fieldErrors[key] ? (
      <div
        className={`absolute left-4 top-full mt-1.5 z-30 ${fadingOut[key] ? 'animate-tooltip-out pointer-events-none' : 'animate-tooltip-in'}`}
      >
        <div
          className="flex items-center gap-2 px-3 py-1.5 rounded-lg"
          style={{ background: CREAM, color: CHARCOAL, boxShadow: '0 8px 24px rgba(0,0,0,0.35)' }}
        >
          <span className="w-4 h-4 rounded-full bg-amber-500 text-white text-[10px] font-bold flex items-center justify-center">!</span>
          <span className="text-xs font-semibold whitespace-nowrap">{fieldErrors[key]}</span>
        </div>
      </div>
    ) : null;

  const inputClass =
    'amp-login-input w-full h-12 pl-11 pr-4 rounded-2xl text-[14px] transition-colors focus:outline-none';

  return (
    <div
      className="relative h-screen w-screen overflow-hidden flex items-center justify-center px-5"
      style={{ background: CHARCOAL, color: CREAM, fontFamily: 'var(--font-amplio), var(--font-family)', colorScheme: 'dark' }}
    >
      <DotField />

      {/* Soft centre glow behind the panel */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{ background: 'radial-gradient(60% 55% at 50% 50%, rgba(50,50,49,0.95) 0%, rgba(50,50,49,0.6) 55%, rgba(50,50,49,0) 100%)' }}
        aria-hidden
      />

      <div className="relative z-10 w-full max-w-[400px]">
        {/* Brand */}
        <div className="flex items-center justify-center gap-2.5 mb-7 select-none">
          <Logo size={26} fill={CREAM} />
          <div className="leading-tight">
            <div style={{ fontSize: 15, fontWeight: 600, letterSpacing: '-0.01em' }}>AmpHQ</div>
            <div style={{ fontSize: 11, opacity: 0.55 }}>A product of Feelz Films</div>
          </div>
        </div>

        {/* Panel */}
        <div
          className="rounded-[28px] p-7 sm:p-8"
          style={{
            background: 'linear-gradient(180deg, rgba(255,250,245,0.07) 0%, rgba(255,250,245,0.03) 100%)',
            border: '1px solid rgba(255,250,245,0.10)',
            boxShadow: '0 30px 80px -20px rgba(0,0,0,0.55)',
          }}
        >
          <h1 style={{ fontSize: 32, fontWeight: 500, letterSpacing: '-1.1px', lineHeight: 1.1 }}>Welcome back.</h1>
          <p className="mt-2" style={{ fontSize: 14, opacity: 0.65 }}>
            Sign in to your workspace.
          </p>

          {errorMessage && (
            <div
              className="mt-5 px-3.5 py-2.5 rounded-xl text-[13px] animate-in fade-in duration-150"
              style={{ background: 'rgba(244,63,94,0.12)', border: '1px solid rgba(244,63,94,0.35)', color: '#fecdd3' }}
            >
              {errorMessage}
            </div>
          )}

          <form onSubmit={handleSubmit} method="POST" action="#" noValidate className="mt-6 space-y-4" autoComplete="on">
            <div className="relative">
              <label htmlFor="username" className="block mb-1.5" style={{ fontSize: 12, fontWeight: 600, letterSpacing: '0.06em', textTransform: 'uppercase', opacity: 0.7 }}>
                Username or email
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
                    if (fieldErrors.username) setFieldErrors((prev) => ({ ...prev, username: undefined }));
                  }}
                  autoComplete="username webauthn"
                  placeholder="you@company.com"
                  className={inputClass}
                  data-invalid={!!fieldErrors.username}
                />
              </div>
              {fieldError('username')}
            </div>

            <div className="relative">
              <label htmlFor="password" className="block mb-1.5" style={{ fontSize: 12, fontWeight: 600, letterSpacing: '0.06em', textTransform: 'uppercase', opacity: 0.7 }}>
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
                    if (fieldErrors.password) setFieldErrors((prev) => ({ ...prev, password: undefined }));
                  }}
                  autoComplete="current-password"
                  placeholder="••••••••••"
                  className={`${inputClass} pr-11`}
                  data-invalid={!!fieldErrors.password}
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
              {fieldError('password')}
            </div>

            <label className="flex items-center gap-2 pt-1 cursor-pointer select-none w-fit">
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
                className="w-3.5 h-3.5 rounded accent-[#fffaf5]"
              />
              <span style={{ fontSize: 13, opacity: 0.7 }}>Remember me</span>
            </label>

            <button
              type="submit"
              disabled={loading}
              className="amp-login-btn w-full h-12 mt-2 rounded-full flex items-center justify-center gap-2.5 cursor-pointer disabled:opacity-60"
              style={{ background: CREAM, color: CHARCOAL, fontSize: 12.5, fontWeight: 700, letterSpacing: '0.1em', textTransform: 'uppercase' }}
            >
              <span className="w-1.5 h-1.5 rounded-full" style={{ background: CHARCOAL }} aria-hidden />
              Sign in
            </button>
          </form>
        </div>

        <p className="mt-6 text-center select-none" style={{ fontSize: 11.5, opacity: 0.4 }}>
          Amplio Social · Internal workspace
        </p>
      </div>

      {/* Faded wordmark along the bottom, as in the Amplio Social site footer */}
      <div className="amp-wordmark" aria-hidden>AMPLIO SOCIAL</div>

      {loading && <SignInLoader />}
    </div>
  );
}
