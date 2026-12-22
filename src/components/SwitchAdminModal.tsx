import { useState } from 'react';
import { AlertCircle, Eye, EyeOff, Loader2, X } from 'lucide-react';
import { FACULTY_NAMES } from '../data/initialData';
import {
  isJsonResponse,
  localCreateAccount,
  localLogin,
} from '../lib/localAuthStore';
import { AdminUser, UserRole } from '../types/timetable';

interface SwitchAdminModalProps {
  currentAdmin: AdminUser;
  authToken: string | null;
  backendAvailable: boolean;
  onClose: () => void;
  onSwitched: (token: string, admin: AdminUser) => void;
  onAccountCreated?: (admin: AdminUser) => void;
}

export function SwitchAdminModal({
  currentAdmin,
  authToken,
  backendAvailable,
  onClose,
  onSwitched,
  onAccountCreated,
}: SwitchAdminModalProps) {
  const isAdmin = currentAdmin.role === 'admin';
  const [tab, setTab] = useState<'signin' | 'add'>('signin');
  const [role, setRole] = useState<UserRole>('faculty');
  const [facultyName, setFacultyName] = useState(FACULTY_NAMES[0]);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [switchNow, setSwitchNow] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const trimmedEmail = email.trim();
    const trimmedName = name.trim();

    if (tab === 'add' && trimmedName.length < 2) {
      setError('Please enter the full name.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError('Please enter a valid email address.');
      return;
    }
    if (password.length < (tab === 'add' ? 6 : 1)) {
      setError(
        tab === 'add'
          ? 'Password must be at least 6 characters.'
          : 'Please enter the password.'
      );
      return;
    }

    setIsSubmitting(true);

    const runLocalAction = async () => {
      if (tab === 'add') {
        const result = await localCreateAccount({
          name: trimmedName,
          email: trimmedEmail,
          password,
          role,
          facultyName: role !== 'admin' ? facultyName : undefined,
          switchNow,
        });
        if (!result.ok) {
          setError(result.error);
          setIsSubmitting(false);
          return;
        }
        if (!switchNow) {
          onAccountCreated?.(result.admin);
          onClose();
          return;
        }
        onSwitched(result.token!, result.admin);
        onClose();
        return;
      }

      const result = await localLogin({ email: trimmedEmail, password });
      if (!result.ok) {
        setError(result.error);
        setIsSubmitting(false);
        return;
      }
      onSwitched(result.token, result.admin);
      onClose();
    };

    if (!backendAvailable) {
      await runLocalAction();
      return;
    }

    try {
      const endpoint = tab === 'add' ? '/api/auth/admins' : '/api/auth/login';
      const body =
        tab === 'add'
          ? {
              name: trimmedName,
              email: trimmedEmail,
              password,
              role,
              ...(role !== 'admin' ? { facultyName } : {}),
              switchNow,
            }
          : { email: trimmedEmail, password };

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
        },
        body: JSON.stringify(body),
      });

      if (!isJsonResponse(res) || res.status === 404 || res.status === 405) {
        await runLocalAction();
        return;
      }

      const data = (await res.json().catch(() => ({}))) as {
        token?: string;
        admin?: AdminUser;
        error?: string;
      };

      if (!res.ok || !data.admin) {
        setError(data.error || 'Could not complete request.');
        setIsSubmitting(false);
        return;
      }

      if (tab === 'add' && !switchNow) {
        onAccountCreated?.(data.admin);
        onClose();
        return;
      }

      if (!data.token) {
        setError('Could not start session. Please try again.');
        setIsSubmitting(false);
        return;
      }

      onSwitched(data.token, data.admin);
      onClose();
    } catch {
      await runLocalAction();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="switch-admin-title"
    >
      <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white shadow-xl">
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 px-6 py-4">
          <div>
            <h2 id="switch-admin-title" className="text-base font-semibold text-slate-900">
              {isAdmin ? 'Switch profile or add account' : 'Switch account'}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Currently signed in as {currentAdmin.name} ({currentAdmin.role})
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {isAdmin && (
          <div className="px-6 pt-4">
            <div className="grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => {
                  setTab('signin');
                  setError(null);
                }}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                  tab === 'signin'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Sign in existing
              </button>
              <button
                type="button"
                onClick={() => {
                  setTab('add');
                  setError(null);
                }}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                  tab === 'add'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Add Admin / Faculty
              </button>
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4 p-6" noValidate>
          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-red-800"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
              <span>{error}</span>
            </div>
          )}

          {tab === 'add' && isAdmin && (
            <>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700">
                  Account role
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(['admin', 'faculty', 'teacher'] as UserRole[]).map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setRole(r)}
                      className={`rounded-lg border px-2 py-2 text-xs font-semibold capitalize transition-colors ${
                        role === r
                          ? 'border-[#2563EB] bg-blue-50 text-[#2563EB]'
                          : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      {r}
                    </button>
                  ))}
                </div>
              </div>

              {role !== 'admin' && (
                <div>
                  <label
                    htmlFor="switch-faculty-link"
                    className="mb-1.5 block text-xs font-medium text-slate-700"
                  >
                    Linked timetable faculty member
                  </label>
                  <select
                    id="switch-faculty-link"
                    value={facultyName}
                    onChange={(e) => setFacultyName(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/15"
                  >
                    {FACULTY_NAMES.map((f) => (
                      <option key={f} value={f}>
                        {f} Sir
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label
                  htmlFor="switch-admin-name"
                  className="mb-1.5 block text-xs font-medium text-slate-700"
                >
                  Full name
                </label>
                <input
                  id="switch-admin-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Enter full name"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/15"
                />
              </div>
            </>
          )}

          <div>
            <label
              htmlFor="switch-admin-email"
              className="mb-1.5 block text-xs font-medium text-slate-700"
            >
              Email address
            </label>
            <input
              id="switch-admin-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@college.edu.in"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/15"
            />
          </div>

          <div>
            <label
              htmlFor="switch-admin-password"
              className="mb-1.5 block text-xs font-medium text-slate-700"
            >
              {tab === 'add' ? 'Create password' : 'Password'}
            </label>
            <div className="relative">
              <input
                id="switch-admin-password"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={tab === 'add' ? 'At least 6 characters' : 'Enter password'}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 pr-10 text-sm text-slate-900 focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/15"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            </div>
          </div>

          {tab === 'add' && isAdmin && (
            <label className="flex items-center gap-2 text-xs text-slate-600">
              <input
                type="checkbox"
                checked={switchNow}
                onChange={(e) => setSwitchNow(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-[#2563EB] focus:ring-[#2563EB]"
              />
              Switch into this new profile immediately after creating it
            </label>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex items-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2 text-sm font-semibold text-white hover:bg-[#1D4ED8] disabled:opacity-60"
            >
              {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
              {tab === 'add'
                ? switchNow
                  ? 'Create & Switch'
                  : 'Create Account'
                : 'Sign In & Switch'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
