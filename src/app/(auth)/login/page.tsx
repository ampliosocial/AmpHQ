'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { loginAction } from '@/actions/auth';
import { Logo } from '@/components/ui/Logo';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faLock,
  faEnvelope,
  faCircleExclamation,
  faEye,
  faEyeSlash,
  faArrowRight,
} from '@fortawesome/free-solid-svg-icons';

export default function LoginPage() {
  const router = useRouter();
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<{ username?: string; password?: string }>({});
  const [fadingOut, setFadingOut] = useState<{ username?: boolean; password?: boolean }>({});

  // Prefetch dashboard so client navigation is immediate
  useEffect(() => {
    router.prefetch('/dashboard');
    router.prefetch('/pipeline/sets');
  }, [router]);

  // 3D Parallax Tilt for Showcase Logo across the whole window
  const [tilt, setTilt] = useState({ rotateX: 0, rotateY: 0, translateX: 0, translateY: 0, isHovering: false });

  useEffect(() => {
    const handleWindowMouseMove = (e: MouseEvent) => {
      const width = window.innerWidth;
      const height = window.innerHeight;
      if (!width || !height) return;

      const xPct = (e.clientX / width) * 2 - 1;  // -1 (far left) to 1 (far right)
      const yPct = (e.clientY / height) * 2 - 1; // -1 (far top) to 1 (far bottom)

      const rotateY = xPct * 7;
      const rotateX = -yPct * 7;
      const translateX = xPct * 10;
      const translateY = yPct * 10;

      setTilt({ rotateX, rotateY, translateX, translateY, isHovering: true });
    };

    const handleWindowMouseLeave = () => {
      setTilt({ rotateX: 0, rotateY: 0, translateX: 0, translateY: 0, isHovering: false });
    };

    window.addEventListener('mousemove', handleWindowMouseMove);
    document.addEventListener('mouseleave', handleWindowMouseLeave);

    return () => {
      window.removeEventListener('mousemove', handleWindowMouseMove);
      document.removeEventListener('mouseleave', handleWindowMouseLeave);
    };
  }, []);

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

      // Start fade out after 1 second (1000ms), then remove completely after transition
      setTimeout(() => {
        setFadingOut({ username: !!errors.username, password: !!errors.password });
        setTimeout(() => {
          setFieldErrors({});
          setFadingOut({});
        }, 300); // 300ms fade transition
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

  return (
    <div className="h-screen w-screen bg-[var(--bg-surface)] overflow-hidden flex flex-col lg:flex-row selection:bg-[var(--color-primary)] selection:text-white">
      {/* Left Side: Login Form Area (50% width - Centered in column) */}
      <div className="w-full lg:w-1/2 h-full p-6 sm:p-10 md:p-12 lg:p-14 flex flex-col justify-center items-center overflow-y-auto">
        <div className="max-w-sm w-full flex flex-col gap-8 my-auto">
          {/* Center Content / Form */}
          <div>
            <div className="mb-7">
              <h1
                className="text-2xl sm:text-3xl font-extrabold tracking-tight"
                style={{ color: 'var(--text-primary)' }}
              >
                Log in to your account
              </h1>
              <p
                className="text-xs sm:text-sm mt-1.5"
                style={{ color: 'var(--text-secondary)' }}
              >
                Please enter your credentials
              </p>
            </div>

            {/* Error Alert */}
            {errorMessage && (
              <div className="mb-5 p-3 rounded-[var(--radius-md)] bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 text-xs flex items-start gap-2 animate-in fade-in duration-150">
                <FontAwesomeIcon icon={faCircleExclamation} className="w-3.5 h-3.5 flex-none mt-0.5 text-rose-600" />
                <span className="font-medium">{errorMessage}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} method="POST" action="#" noValidate className="space-y-4" autoComplete="on">
              {/* Username / Email Field */}
              <div className="relative">
                <label
                  className="block text-xs font-bold mb-1.5"
                  htmlFor="username"
                  style={{ color: 'var(--text-primary)' }}
                >
                  Username or Email
                </label>
                <div className="relative">
                  <FontAwesomeIcon
                    icon={faEnvelope}
                    className="w-3.5 h-3.5 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                    style={{ color: 'var(--text-muted)' }}
                  />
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
                    placeholder="Enter your Username or Email"
                    className={`w-full pl-10 pr-3.5 py-2.5 bg-[var(--bg-subtle)] border ${fieldErrors.username ? 'border-amber-500/80 focus:border-amber-500' : 'border-[var(--border-subtle)] focus:border-[var(--color-primary)] focus:ring-1 focus:ring-[var(--color-primary)]'
                      } rounded-[var(--radius-md)] text-xs transition-all focus:outline-none placeholder:text-[var(--text-muted)] placeholder:select-none`}
                    style={{ color: 'var(--text-primary)' }}
                  />
                </div>

                {/* Custom Tooltip Validation Message */}
                {fieldErrors.username && (
                  <div
                    className={`absolute left-6 top-full mt-1 z-30 flex flex-col items-start ${fadingOut.username ? 'animate-tooltip-out pointer-events-none' : 'animate-tooltip-in'
                      }`}
                  >
                    <div className="w-2.5 h-2.5 bg-white dark:bg-[#1a1c23] border-t border-l border-neutral-200 dark:border-neutral-700 rotate-45 translate-y-1.5 ml-3" />
                    <div className="flex items-center gap-2 px-3 py-2 bg-white dark:bg-[#1a1c23] border border-neutral-200 dark:border-neutral-700 rounded-lg shadow-xl shadow-black/10 select-text">
                      <div className="w-5 h-5 rounded-md bg-amber-500 flex items-center justify-center text-white text-[11px] font-black flex-shrink-0 select-none">
                        !
                      </div>
                      <span className="text-xs font-semibold text-neutral-800 dark:text-neutral-100 whitespace-nowrap select-text cursor-text">
                        {fieldErrors.username}
                      </span>
                    </div>
                  </div>
                )}
              </div>

              {/* Password Field */}
              <div className="relative">
                <label
                  className="block text-xs font-bold mb-1.5"
                  htmlFor="password"
                  style={{ color: 'var(--text-primary)' }}
                >
                  Password
                </label>
                <div className="relative flex items-center">
                  <FontAwesomeIcon
                    icon={faLock}
                    className="w-3.5 h-3.5 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                    style={{ color: 'var(--text-muted)' }}
                  />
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
                    placeholder="••••••••••••"
                    className={`w-full pl-10 pr-10 py-2.5 bg-[var(--bg-subtle)] border ${fieldErrors.password ? 'border-amber-500/80 focus:border-amber-500' : 'border-[var(--border-subtle)] focus:border-[var(--color-primary)] focus:ring-1 focus:ring-[var(--color-primary)]'
                      } rounded-[var(--radius-md)] text-xs transition-all focus:outline-none placeholder:text-[var(--text-muted)] placeholder:select-none`}
                    style={{ color: 'var(--text-primary)' }}
                  />
                  <button
                    type="button"
                    tabIndex={-1}
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute right-3 p-1 transition-colors cursor-pointer"
                    style={{ color: 'var(--text-muted)' }}
                    title={showPassword ? 'Hide password' : 'Show password'}
                  >
                    <FontAwesomeIcon icon={showPassword ? faEyeSlash : faEye} className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Custom Tooltip Validation Message */}
                {fieldErrors.password && (
                  <div
                    className={`absolute left-6 top-full mt-1 z-30 flex flex-col items-start ${fadingOut.password ? 'animate-tooltip-out pointer-events-none' : 'animate-tooltip-in'
                      }`}
                  >
                    <div className="w-2.5 h-2.5 bg-white dark:bg-[#1a1c23] border-t border-l border-neutral-200 dark:border-neutral-700 rotate-45 translate-y-1.5 ml-3" />
                    <div className="flex items-center gap-2 px-3 py-2 bg-white dark:bg-[#1a1c23] border border-neutral-200 dark:border-neutral-700 rounded-lg shadow-xl shadow-black/10 select-text">
                      <div className="w-5 h-5 rounded-md bg-amber-500 flex items-center justify-center text-white text-[11px] font-black flex-shrink-0 select-none">
                        !
                      </div>
                      <span className="text-xs font-semibold text-neutral-800 dark:text-neutral-100 whitespace-nowrap select-text cursor-text">
                        {fieldErrors.password}
                      </span>
                    </div>
                  </div>
                )}
              </div>

              {/* Remember Option */}
              <div className="flex items-center justify-between pt-1">
                <label className="flex items-center gap-2 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="custom-checkbox"
                  />
                  <span
                    className="text-xs font-medium"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    Remember
                  </span>
                </label>
              </div>

              {/* Submit Button */}
              <button
                type="submit"
                disabled={loading}
                className="w-full mt-2 flex items-center justify-center gap-2 py-3 px-4 bg-[var(--color-primary)] hover:bg-[var(--color-primary-hover)] disabled:opacity-60 text-white text-xs font-bold rounded-[var(--radius-md)] transition-all cursor-pointer shadow-sm active:scale-[0.99]"
              >
                {loading ? (
                  <div
                    className="w-3.5 h-3.5 rounded-full border-2 border-white/20 border-t-white animate-spin flex-shrink-0"
                  />
                ) : (
                  <>
                    <span>Log in</span>
                    <FontAwesomeIcon icon={faArrowRight} className="w-3 h-3" />
                  </>
                )}
              </button>
            </form>
          </div>
        </div>
      </div>

      {/* Right Side: Showcase Gradient Card (50% width - Top hover to bottom primary) */}
      <div className="hidden lg:flex w-full lg:w-1/2 h-full p-4 lg:p-6 flex-col">
        <div
          className="w-full h-full rounded-[24px] relative overflow-hidden flex items-center justify-center cursor-default select-none"
          style={{
            background: 'linear-gradient(180deg, var(--color-primary-hover) 0%, var(--color-primary) 100%)',
            perspective: '1000px',
          }}
        >
          <div
            className="flex items-center justify-center pointer-events-none"
            style={{
              transform: `perspective(1200px) rotateX(${tilt.rotateX}deg) rotateY(${tilt.rotateY}deg) translate3d(${tilt.translateX}px, ${tilt.translateY}px, 15px)`,
              transition: tilt.isHovering ? 'transform 0.2s cubic-bezier(0.16, 1, 0.3, 1)' : 'transform 0.7s cubic-bezier(0.25, 1, 0.5, 1)',
              transformStyle: 'preserve-3d',
              filter: `drop-shadow(${ -tilt.rotateY * 0.6 }px ${ tilt.rotateX * 0.6 + 6 }px 18px rgba(0, 0, 0, 0.16))`,
            }}
          >
            <Logo size={360} fill="#ffffff" className="max-w-[75vw] max-h-[75vh]" />
          </div>
        </div>
      </div>
    </div>
  );
}

