'use client';

import React, { useState } from 'react';
import { loginAction } from '@/actions/auth';
import { APP_CONFIG } from '@/lib/constants';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faLock, faUser, faCircleExclamation, faEye, faEyeSlash } from '@fortawesome/free-solid-svg-icons';

export default function LoginPage() {
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErrorMessage(null);
    setLoading(true);
    try {
      const formData = new FormData(e.currentTarget);
      const res = await loginAction(formData);

      if (res?.error) {
        setErrorMessage(res.error);
        setLoading(false);
      }
    } catch {
      // In case of client-side navigation or redirect
    }
  }

  return (
    <div className="min-h-screen bg-[var(--bg-app)] flex flex-col justify-center items-center px-4 py-12 selection:bg-[var(--color-primary)] selection:text-white">
      <div className="w-full max-w-sm">
        {/* Clean Header */}
        <div className="text-center mb-8">
          <h1 className="text-2xl font-extrabold text-[var(--text-primary)] tracking-tight">{APP_CONFIG.name}</h1>
          <p className="text-[var(--text-secondary)] text-xs mt-1">Sign in to your workspace</p>
        </div>

        {/* Login Card */}
        <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-[var(--radius-xl)] p-6 shadow-[var(--shadow-xl)]">
          {errorMessage && (
            <div className="mb-4 p-3 rounded-[var(--radius-lg)] bg-[var(--bg-app)] border border-[var(--border-subtle)] text-[var(--text-primary)] text-xs flex items-start gap-2">
              <FontAwesomeIcon icon={faCircleExclamation} className="w-3.5 h-3.5 flex-none mt-0.5 text-rose-500" />
              <span>{errorMessage}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} method="POST" action="#" className="space-y-4" autoComplete="on">
            <div>
              <label className="block text-xs font-semibold text-[var(--text-primary)] mb-1.5" htmlFor="username">
                Username or Email
              </label>
              <div className="relative">
                <FontAwesomeIcon
                  icon={faUser}
                  className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                />
                <input
                  id="username"
                  name="username"
                  type="text"
                  required
                  autoComplete="username webauthn"
                  placeholder="Username or email"
                  className="w-full pl-9 pr-3 py-2 bg-[var(--bg-app)] border border-[var(--border-subtle)] rounded-[var(--radius-md)] text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--border-focus)] focus:ring-1 focus:ring-[var(--border-focus)] transition-all"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[var(--text-primary)] mb-1.5" htmlFor="password">
                Password
              </label>
              <div className="relative flex items-center">
                <FontAwesomeIcon
                  icon={faLock}
                  className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                />
                <input
                  id="password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  placeholder="Password"
                  className="w-full pl-9 pr-9 py-2 bg-[var(--bg-app)] border border-[var(--border-subtle)] rounded-[var(--radius-md)] text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--border-focus)] focus:ring-1 focus:ring-[var(--border-focus)] transition-all"
                />
                <button
                  type="button"
                  tabIndex={-1}
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-3 p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
                  title={showPassword ? 'Hide password' : 'Show password'}
                >
                  <FontAwesomeIcon icon={showPassword ? faEyeSlash : faEye} className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full mt-2 flex items-center justify-center gap-2 py-2.5 px-4 bg-[var(--btn-primary-bg)] hover:bg-[var(--btn-primary-hover)] disabled:opacity-60 text-[var(--btn-primary-text)] text-xs font-bold rounded-[var(--radius-md)] transition-all cursor-pointer shadow-sm"
            >
              {loading && (
                <div
                  className="w-3.5 h-3.5 rounded-full border-2 border-white/20 border-t-white animate-spin flex-shrink-0"
                  style={{
                    borderColor: 'rgba(255, 255, 255, 0.25)',
                    borderTopColor: '#ffffff',
                  }}
                />
              )}
              <span>{loading ? 'Signing in...' : 'Sign in'}</span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
