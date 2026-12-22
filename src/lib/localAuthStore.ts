import {
  AdminUser,
  AuthStatusResponse,
  LeaveRequest,
  LeaveResolutionSummaryItem,
  UserRole,
} from '../types/timetable';
import { FACULTY_NAMES } from '../data/initialData';

const ACCOUNTS_KEY = 'classrescue_local_accounts_v1';
const LEAVES_KEY = 'classrescue_local_leaves_v1';

interface StoredLocalAccount {
  name: string;
  email: string;
  role: UserRole;
  facultyName?: string;
  passwordSalt: string;
  passwordHash: string;
  hashAlgo: 'pbkdf2' | 'sha256-fallback';
  createdAt: string;
}

const KNOWN_FACULTY = new Set<string>(FACULTY_NAMES);

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function hexToBytes(hex: string): Uint8Array {
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < bytes.length; i++) {
    bytes[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return bytes;
}

function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

function randomHex(byteCount: number): string {
  const arr = new Uint8Array(byteCount);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(arr);
  } else {
    for (let i = 0; i < byteCount; i++) {
      arr[i] = Math.floor(Math.random() * 256);
    }
  }
  return bytesToHex(arr);
}

async function hashPassword(
  password: string,
  saltHex: string,
  preferredAlgo?: 'pbkdf2' | 'sha256-fallback'
): Promise<{ hash: string; algo: 'pbkdf2' | 'sha256-fallback' }> {
  const enc = new TextEncoder();
  const canUseSubtle = typeof crypto !== 'undefined' && Boolean(crypto.subtle);

  if (canUseSubtle && preferredAlgo !== 'sha256-fallback') {
    try {
      const saltBytes = hexToBytes(saltHex);
      const saltBuffer = saltBytes.buffer.slice(
        saltBytes.byteOffset,
        saltBytes.byteOffset + saltBytes.byteLength
      ) as ArrayBuffer;
      const keyMaterial = await crypto.subtle.importKey(
        'raw',
        enc.encode(password),
        'PBKDF2',
        false,
        ['deriveBits']
      );
      const bits = await crypto.subtle.deriveBits(
        {
          name: 'PBKDF2',
          salt: saltBuffer,
          iterations: 100000,
          hash: 'SHA-256',
        },
        keyMaterial,
        256
      );
      return { hash: bytesToHex(new Uint8Array(bits)), algo: 'pbkdf2' };
    } catch {
      // Fall through to SHA-256 salted hash if PBKDF2 fails in browser context
    }
  }

  if (canUseSubtle) {
    const digest = await crypto.subtle.digest('SHA-256', enc.encode(`${saltHex}:${password}`));
    return { hash: bytesToHex(new Uint8Array(digest)), algo: 'sha256-fallback' };
  }

  // Last-resort deterministic hash when SubtleCrypto is completely unavailable
  let h1 = 0xdeadbeef ^ saltHex.length;
  let h2 = 0x41c6ce57 ^ password.length;
  const combined = `${saltHex}:${password}`;
  for (let i = 0; i < combined.length; i++) {
    const ch = combined.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return {
    hash: `${(h1 >>> 0).toString(16).padStart(8, '0')}${(h2 >>> 0).toString(16).padStart(8, '0')}`,
    algo: 'sha256-fallback',
  };
}

function readAccounts(): StoredLocalAccount[] {
  try {
    const raw = localStorage.getItem(ACCOUNTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as StoredLocalAccount[]) : [];
  } catch {
    return [];
  }
}

function writeAccounts(accounts: StoredLocalAccount[]): void {
  localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(accounts));
}

function readLeaves(): LeaveRequest[] {
  try {
    const raw = localStorage.getItem(LEAVES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as LeaveRequest[]) : [];
  } catch {
    return [];
  }
}

function writeLeaves(leaves: LeaveRequest[]): void {
  localStorage.setItem(LEAVES_KEY, JSON.stringify(leaves));
}

function toPublicUser(account: StoredLocalAccount): AdminUser {
  return {
    name: account.name,
    email: account.email,
    role: account.role,
    ...(account.facultyName ? { facultyName: account.facultyName } : {}),
  };
}

function formatHourRangeLabel(fromHour: number, untilHour: number): string {
  const fmt = (h: number) => (h === 13 ? '1' : String(h));
  return `${fmt(fromHour)}–${fmt(untilHour)}`;
}

/**
 * Returns true when a fetch response is a real JSON API response from the Express backend.
 * Netlify SPA redirects return HTTP 200 text/html for missing /api/* routes, so checking
 * res.ok alone is NOT sufficient.
 */
export function isJsonResponse(res: Response): boolean {
  const contentType = res.headers.get('content-type') || '';
  return contentType.toLowerCase().includes('application/json');
}

export async function detectBackendAndAuthStatus(): Promise<{
  backendAvailable: boolean;
  geminiConfigured: boolean;
  authStatus: AuthStatusResponse;
}> {
  try {
    const [healthRes, authRes] = await Promise.all([
      fetch('/api/health', { headers: { Accept: 'application/json' } }),
      fetch('/api/auth/status', { headers: { Accept: 'application/json' } }),
    ]);

    if (
      !isJsonResponse(authRes) ||
      authRes.status === 404 ||
      authRes.status === 405
    ) {
      return {
        backendAvailable: false,
        geminiConfigured: false,
        authStatus: getLocalAuthStatus(),
      };
    }

    const authData = (await authRes.json()) as Partial<AuthStatusResponse>;
    if (!authData || !authData.mode) {
      return {
        backendAvailable: false,
        geminiConfigured: false,
        authStatus: getLocalAuthStatus(),
      };
    }

    let geminiConfigured = false;
    if (isJsonResponse(healthRes) && healthRes.ok) {
      const healthData = (await healthRes.json().catch(() => ({}))) as {
        geminiConfigured?: boolean;
      };
      geminiConfigured = Boolean(healthData.geminiConfigured);
    }

    return {
      backendAvailable: true,
      geminiConfigured,
      authStatus: {
        mode: authData.mode,
        session: authData.session ?? null,
      },
    };
  } catch {
    return {
      backendAvailable: false,
      geminiConfigured: false,
      authStatus: getLocalAuthStatus(),
    };
  }
}

export function getLocalAuthStatus(): AuthStatusResponse {
  const accounts = readAccounts();
  return {
    mode: accounts.length === 0 ? 'setup_required' : 'login',
    session: null,
  };
}

export async function localSetupAdmin(payload: {
  name: string;
  email: string;
  password: string;
}): Promise<{ ok: true; token: string; admin: AdminUser } | { ok: false; error: string }> {
  const accounts = readAccounts();
  if (accounts.length > 0) {
    return {
      ok: false,
      error: 'An admin account already exists in this browser. Please sign in instead.',
    };
  }

  const name = payload.name.trim();
  const email = payload.email.trim().toLowerCase();
  if (name.length < 2) {
    return { ok: false, error: 'Please enter your full name.' };
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { ok: false, error: 'Please enter a valid email address.' };
  }
  if (payload.password.length < 6) {
    return { ok: false, error: 'Password must be at least 6 characters long.' };
  }

  const salt = randomHex(16);
  const { hash, algo } = await hashPassword(payload.password, salt);
  const account: StoredLocalAccount = {
    name,
    email,
    role: 'admin',
    passwordSalt: salt,
    passwordHash: hash,
    hashAlgo: algo,
    createdAt: new Date().toISOString(),
  };

  writeAccounts([account]);
  return {
    ok: true,
    token: `local-${randomHex(24)}`,
    admin: toPublicUser(account),
  };
}

export async function localLogin(payload: {
  email: string;
  password: string;
}): Promise<{ ok: true; token: string; admin: AdminUser } | { ok: false; error: string }> {
  const email = payload.email.trim().toLowerCase();
  const accounts = readAccounts();
  const account = accounts.find((a) => a.email === email);

  if (!account) {
    return {
      ok: false,
      error: 'No account found with that email in this browser. Check the email or reset local setup.',
    };
  }

  const { hash } = await hashPassword(payload.password, account.passwordSalt, account.hashAlgo);
  if (!safeEqual(hash, account.passwordHash)) {
    return { ok: false, error: 'Invalid email or password.' };
  }

  return {
    ok: true,
    token: `local-${randomHex(24)}`,
    admin: toPublicUser(account),
  };
}

export async function localCreateAccount(payload: {
  name: string;
  email: string;
  password: string;
  role: UserRole;
  facultyName?: string;
  switchNow: boolean;
}): Promise<
  | { ok: true; token?: string; admin: AdminUser }
  | { ok: false; error: string }
> {
  const name = payload.name.trim();
  const email = payload.email.trim().toLowerCase();
  if (name.length < 2) {
    return { ok: false, error: 'Please enter the full name.' };
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { ok: false, error: 'Please enter a valid email address.' };
  }
  if (payload.password.length < 6) {
    return { ok: false, error: 'Password must be at least 6 characters.' };
  }

  const accounts = readAccounts();
  if (accounts.some((a) => a.email === email)) {
    return { ok: false, error: 'An account with this email already exists.' };
  }

  const validFaculty =
    payload.role !== 'admin' && payload.facultyName && KNOWN_FACULTY.has(payload.facultyName)
      ? payload.facultyName
      : undefined;

  const salt = randomHex(16);
  const { hash, algo } = await hashPassword(payload.password, salt);
  const account: StoredLocalAccount = {
    name,
    email,
    role: payload.role,
    ...(validFaculty ? { facultyName: validFaculty } : {}),
    passwordSalt: salt,
    passwordHash: hash,
    hashAlgo: algo,
    createdAt: new Date().toISOString(),
  };

  writeAccounts([...accounts, account]);
  return {
    ok: true,
    ...(payload.switchNow ? { token: `local-${randomHex(24)}` } : {}),
    admin: toPublicUser(account),
  };
}

export function localGetLeaveRequests(user: AdminUser): LeaveRequest[] {
  const leaves = readLeaves();
  if (user.role === 'admin') return leaves;
  return leaves.filter((r) => r.submittedByEmail === user.email.toLowerCase());
}

export function localSubmitLeaveRequest(
  user: AdminUser,
  payload: {
    facultyName: string;
    date: string;
    fromHour: number;
    untilHour: number;
    reason: string;
  }
): { ok: true; request: LeaveRequest } | { ok: false; error: string } {
  if (!KNOWN_FACULTY.has(payload.facultyName)) {
    return { ok: false, error: 'Please select a valid faculty member.' };
  }
  if (payload.untilHour <= payload.fromHour) {
    return { ok: false, error: 'End time must be after start time.' };
  }
  if (payload.reason.trim().length < 3) {
    return { ok: false, error: 'Please enter a short reason for your absence.' };
  }

  const request: LeaveRequest = {
    id: `lr-${Date.now()}-${randomHex(4)}`,
    submittedByName: user.name,
    submittedByEmail: user.email.toLowerCase(),
    submittedByRole: user.role,
    facultyName: payload.facultyName,
    date: payload.date,
    fromHour: payload.fromHour,
    untilHour: payload.untilHour,
    timeLabel: formatHourRangeLabel(payload.fromHour, payload.untilHour),
    reason: payload.reason.trim(),
    status: 'pending',
    createdAt: new Date().toISOString(),
  };

  const leaves = readLeaves();
  writeLeaves([request, ...leaves]);
  return { ok: true, request };
}

export function localDecideLeaveRequest(
  user: AdminUser,
  requestId: string,
  payload: {
    decision: 'approved' | 'rejected';
    adminNote: string;
    isCrucialDay: boolean;
    resolutionSummary: LeaveResolutionSummaryItem[];
  }
): { ok: true; request: LeaveRequest } | { ok: false; error: string } {
  const leaves = readLeaves();
  const idx = leaves.findIndex((r) => r.id === requestId);
  if (idx === -1) {
    return { ok: false, error: 'Leave request not found.' };
  }

  const updated: LeaveRequest = {
    ...leaves[idx],
    status: payload.decision,
    decidedAt: new Date().toISOString(),
    decidedBy: user.name,
    adminNote: payload.adminNote.trim(),
    isCrucialDay: payload.isCrucialDay,
    resolutionSummary: payload.resolutionSummary,
  };

  leaves[idx] = updated;
  writeLeaves(leaves);
  return { ok: true, request: updated };
}
