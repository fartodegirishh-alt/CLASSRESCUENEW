import { useState } from 'react';
import { AlertCircle, Eye, EyeOff, Loader2, Lock } from 'lucide-react';
import { COLLEGE_INFO } from '../data/initialData';
import {
  isJsonResponse,
  localLogin,
  localSetupAdmin,
} from '../lib/localAuthStore';
import { AdminUser } from '../types/timetable';

interface LoginPageProps {
  mode: 'env_passcode' | 'setup_required' | 'login';
  backendAvailable: boolean;
  onBackendUnavailable: () => void;
  onAuthenticated: (token: string, admin: AdminUser) => void;
  initialError?: string | null;
}

export function LoginPage({
  mode,
  backendAvailable,
  onBackendUnavailable,
  onAuthenticated,
  initialError,
}: LoginPageProps) {
  const isSetup = mode === 'setup_required';
  const isEnvPasscode = mode === 'env_passcode';

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(initialError ?? null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const trimmedEmail = email.trim();
    const trimmedName = name.trim();

    if (isSetup) {
      if (trimmedName.length < 2) {
        setError('Please enter your full name.');
        return;
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
        setError('Please enter a valid college email address.');
        return;
      }
      if (password.length < 6) {
        setError('Password must be at least 6 characters long.');
        return;
      }
      if (password !== confirmPassword) {
        setError('Passwords do not match.');
        return;
      }
    } else {
      if (!trimmedEmail || !password) {
        setError('Please enter both your email and password.');
        return;
      }
    }

    setIsSubmitting(true);

    const runLocalFallback = async () => {
      const result = isSetup
        ? await localSetupAdmin({ name: trimmedName, email: trimmedEmail, password })
        : await localLogin({ email: trimmedEmail, password });

      if (!result.ok) {
        setError(result.error);
        setIsSubmitting(false);
        return;
      }
      onBackendUnavailable();
      onAuthenticated(result.token, result.admin);
    };

    if (!backendAvailable) {
      await runLocalFallback();
      return;
    }

    try {
      const endpoint = isSetup ? '/api/auth/setup' : '/api/auth/login';
      const body = isSetup
        ? { name: trimmedName, email: trimmedEmail, password }
        : {
            ...(isEnvPasscode && trimmedName ? { name: trimmedName } : {}),
            email: trimmedEmail,
            password,
          };

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(body),
      });

      if (!isJsonResponse(res) || res.status === 404 || res.status === 405) {
        await runLocalFallback();
        return;
      }

      const data = (await res.json().catch(() => ({}))) as {
        token?: string;
        admin?: AdminUser;
        error?: string;
      };

      if (!res.ok || !data.token || !data.admin) {
        setError(data.error || 'Could not sign in. Please check your details and try again.');
        setIsSubmitting(false);
        return;
      }

      onAuthenticated(data.token, data.admin);
    } catch {
      await runLocalFallback();
    }
  };

  return (
    <div className="grid min-h-screen bg-[#F8FAFC] lg:grid-cols-2">
      <div className="hidden flex-col justify-between bg-[#0B1220] p-12 text-slate-200 lg:flex">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#2563EB] text-white">
            <svg
              width="22"
              height="22"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <rect x="3" y="4" width="18" height="16" rx="2" />
              <path d="M3 10h18" />
              <path d="m9 15 2 2 4-4" />
            </svg>
          </div>
          <div>
            <div className="text-lg font-semibold tracking-tight text-white">
              {COLLEGE_INFO.appName}
            </div>
            <div className="text-xs text-slate-400">{COLLEGE_INFO.tagline}</div>
          </div>
        </div>

        <div className="max-w-md space-y-4">
          <h1 className="text-3xl font-semibold leading-tight tracking-tight text-white">
            Department timetable control, protected for coordinators.
          </h1>
          <p className="text-sm leading-relaxed text-slate-400">
            Sign in to view today&apos;s schedule, resolve faculty or lab disruptions without clashes, and send updated notices to students.
          </p>
        </div>

        <div className="border-t border-slate-800 pt-6 text-xs text-slate-400">
          <div className="font-medium text-slate-200">{COLLEGE_INFO.college}</div>
          <div className="mt-1">
            {COLLEGE_INFO.department} · {COLLEGE_INFO.date}
          </div>
        </div>
      </div>

      <div className="flex items-center justify-center px-6 py-12 sm:px-10">
        <div className="w-full max-w-md">
          <div className="mb-8 flex items-center gap-3 lg:hidden">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#2563EB] text-white">
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <rect x="3" y="4" width="18" height="16" rx="2" />
                <path d="M3 10h18" />
                <path d="m9 15 2 2 4-4" />
              </svg>
            </div>
            <div>
              <div className="text-base font-semibold text-slate-900">
                {COLLEGE_INFO.appName}
              </div>
              <div className="text-xs text-slate-500">{COLLEGE_INFO.college}</div>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-7 sm:p-8">
            <div className="mb-6">
              <div className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-slate-100 text-slate-700">
                <Lock className="h-5 w-5" />
              </div>
              <h2 className="mt-4 text-2xl font-semibold tracking-tight text-slate-900">
                {isSetup ? 'Set up admin account' : 'Sign in to ClassRescue'}
              </h2>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-500">
                {isSetup
                  ? 'First-time setup: create the administrator login for this workspace. Your name will appear in the top bar.'
                  : 'Enter your admin credentials to access the timetable main menu.'}
              </p>
            </div>

            {error && (
              <div
                role="alert"
                className="mb-5 flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-red-800"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              {(isSetup || isEnvPasscode) && (
                <div>
                  <label
                    htmlFor="admin-name"
                    className="mb-1.5 block text-sm font-medium text-slate-700"
                  >
                    Admin full name{isEnvPasscode ? ' (optional)' : ''}
                  </label>
                  <input
                    id="admin-name"
                    type="text"
                    autoComplete="name"
                    required={isSetup}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Enter your full name"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/15"
                  />
                </div>
              )}

              <div>
                <label
                  htmlFor="admin-email"
                  className="mb-1.5 block text-sm font-medium text-slate-700"
                >
                  Email address
                </label>
                <input
                  id="admin-email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@college.edu.in"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/15"
                />
              </div>

              <div>
                <label
                  htmlFor="admin-password"
                  className="mb-1.5 block text-sm font-medium text-slate-700"
                >
                  {isSetup ? 'Create password' : 'Password'}
                </label>
                <div className="relative">
                  <input
                    id="admin-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete={isSetup ? 'new-password' : 'current-password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={isSetup ? 'At least 6 characters' : 'Enter your password'}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 pr-11 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/15"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>

              {isSetup && (
                <div>
                  <label
                    htmlFor="admin-confirm-password"
                    className="mb-1.5 block text-sm font-medium text-slate-700"
                  >
                    Confirm password
                  </label>
                  <input
                    id="admin-confirm-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter your password"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/15"
                  />
                </div>
              )}

              <button
                type="submit"
                disabled={isSubmitting}
                className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#2563EB] px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#1D4ED8] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    {isSetup ? 'Creating account…' : 'Signing in…'}
                  </>
                ) : isSetup ? (
                  'Create Account & Open Menu'
                ) : (
                  'Sign In'
                )}
              </button>
            </form>

            {isSetup && (
              <p className="mt-5 text-xs leading-relaxed text-slate-500">
                {backendAvailable
                  ? 'Your password is hashed on the server before storage and this setup form locks automatically once claimed.'
                  : 'Static hosting detected (no backend server). Your password is hashed locally in this browser with PBKDF2 so accounts and leave requests work immediately on Netlify.'}
              </p>
            )}
            {!isSetup && !backendAvailable && (
              <p className="mt-5 text-xs leading-relaxed text-slate-500">
                Running in browser-local mode because this static host has no Express backend. Use the account you created in this browser.
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
