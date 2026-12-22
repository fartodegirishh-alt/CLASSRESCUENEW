import crypto from 'crypto';
import express, { Request } from 'express';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

const KNOWN_FACULTY = ['Patil', 'Joshi', 'Deshmukh', 'Kulkarni'];
const KNOWN_ROOMS = ['301', '302', '303'];
const KNOWN_LABS = ['Lab 1', 'Lab 2'];

type UserRole = 'admin' | 'faculty' | 'teacher';

interface ClaimedAdminRecord {
  name: string;
  email: string;
  role: UserRole;
  facultyName?: string;
  salt: string;
  passwordHash: string;
}

interface AdminSession {
  name: string;
  email: string;
  role: UserRole;
  facultyName?: string;
  expiresAt: number;
}

interface ServerLeaveRequest {
  id: string;
  submittedByName: string;
  submittedByEmail: string;
  submittedByRole: UserRole;
  facultyName: string;
  date: string;
  fromHour: number;
  untilHour: number;
  timeLabel: string;
  reason: string;
  status: 'pending' | 'approved' | 'rejected';
  createdAt: string;
  decidedAt?: string;
  decidedBy?: string;
  adminNote?: string;
  isCrucialDay?: boolean;
  resolutionSummary?: Array<{
    className: string;
    subject: string;
    timeLabel: string;
    substituteFaculty?: string;
    room: string;
    reason: string;
    hasSubstitute: boolean;
  }>;
}

const SESSION_TTL_MS = 24 * 60 * 60 * 1000;
const adminUsers = new Map<string, ClaimedAdminRecord>();
const sessions = new Map<string, AdminSession>();
const leaveRequests: ServerLeaveRequest[] = [];

function getConfiguredPasscode(): string {
  return (process.env.ADMIN_PASSCODE ?? '').trim();
}

function hashPassword(password: string, salt?: string): { salt: string; hash: string } {
  const actualSalt = salt ?? crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, actualSalt, 64).toString('hex');
  return { salt: actualSalt, hash };
}

function timingSafeCompareStrings(a: string, b: string): boolean {
  const digestA = crypto.createHash('sha256').update(a).digest();
  const digestB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(digestA, digestB);
}

function verifyClaimedPassword(password: string, record: ClaimedAdminRecord): boolean {
  const derived = crypto.scryptSync(password, record.salt, 64);
  const stored = Buffer.from(record.passwordHash, 'hex');
  if (derived.length !== stored.length) return false;
  return crypto.timingSafeEqual(derived, stored);
}

function extractBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  const token = header.slice('Bearer '.length).trim();
  return token || null;
}

function getValidSession(req: Request): AdminSession | null {
  const token = extractBearerToken(req);
  if (!token) return null;
  const session = sessions.get(token);
  if (!session) return null;
  if (Date.now() > session.expiresAt) {
    sessions.delete(token);
    return null;
  }
  return session;
}

function toPublicUser(user: { name: string; email: string; role: UserRole; facultyName?: string }) {
  return {
    name: user.name,
    email: user.email,
    role: user.role,
    ...(user.facultyName ? { facultyName: user.facultyName } : {}),
  };
}

function createSession(
  name: string,
  email: string,
  role: UserRole,
  facultyName?: string
): { token: string; admin: { name: string; email: string; role: UserRole; facultyName?: string } } {
  const now = Date.now();
  for (const [key, value] of sessions) {
    if (now > value.expiresAt) {
      sessions.delete(key);
    }
  }
  const token = crypto.randomBytes(32).toString('hex');
  sessions.set(token, { name, email, role, facultyName, expiresAt: now + SESSION_TTL_MS });
  return { token, admin: toPublicUser({ name, email, role, facultyName }) };
}

function deriveNameFromEmail(email: string): string {
  const local = email.split('@')[0] ?? 'Admin';
  const cleaned = local.replace(/[._-]+/g, ' ').trim();
  if (!cleaned) return 'Admin';
  return cleaned
    .split(/\s+/)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

function formatLeaveLabel(fromHour: number, untilHour: number): string {
  const endLabel = untilHour === 13 ? '1' : String(untilHour);
  return `${fromHour}–${endLabel}`;
}

interface TimetablePayloadEntry {
  slotId?: string;
  start?: number;
  end?: number;
  timeLabel?: string;
  className?: string;
  subject?: string;
  faculty?: string;
  room?: string;
  isLab?: boolean;
}

const DISRUPTION_SCHEMA = {
  type: 'object',
  properties: {
    status: {
      type: 'string',
      enum: ['parsed', 'clarification_needed'],
      description:
        'Use "parsed" only when a known resource (faculty, classroom, or lab) is clearly identified. Otherwise use "clarification_needed".',
    },
    clarificationQuestion: {
      type: 'string',
      description:
        'Required when status is "clarification_needed". Short question asking the user to specify the missing resource or time window.',
    },
    resource: {
      type: 'string',
      description:
        'Exact canonical resource name: one of Patil, Joshi, Deshmukh, Kulkarni, 301, 302, 303, Lab 1, Lab 2. Empty string if clarification_needed.',
    },
    resourceType: {
      type: 'string',
      enum: ['faculty', 'classroom', 'laboratory'],
      description: 'Type of unavailable resource.',
    },
    unavailableFrom: {
      type: 'string',
      description: 'Start hour in 24-hour string format: "10", "11", or "12".',
    },
    unavailableUntil: {
      type: 'string',
      description: 'End hour in 24-hour string format: "11", "12", or "13" (1 PM = "13").',
    },
    affectedClasses: {
      type: 'array',
      items: { type: 'string' },
      description:
        'List of student class names from the current timetable impacted during the unavailable window, e.g. ["SY-B"].',
    },
    summary: {
      type: 'string',
      description: 'Short factual summary of the identified disruption.',
    },
  },
  required: [
    'status',
    'clarificationQuestion',
    'resource',
    'resourceType',
    'unavailableFrom',
    'unavailableUntil',
    'affectedClasses',
    'summary',
  ],
};

function sanitizeTimetable(input: unknown): TimetablePayloadEntry[] {
  if (!Array.isArray(input)) return [];
  return input.slice(0, 50).map((raw) => {
    const item = typeof raw === 'object' && raw !== null ? (raw as Record<string, unknown>) : {};
    return {
      slotId: typeof item.slotId === 'string' ? item.slotId.slice(0, 16) : '',
      start: typeof item.start === 'number' ? item.start : 10,
      end: typeof item.end === 'number' ? item.end : 11,
      timeLabel: typeof item.timeLabel === 'string' ? item.timeLabel.slice(0, 16) : '',
      className: typeof item.className === 'string' ? item.className.slice(0, 24) : '',
      subject: typeof item.subject === 'string' ? item.subject.slice(0, 48) : '',
      faculty: typeof item.faculty === 'string' ? item.faculty.slice(0, 32) : '',
      room: typeof item.room === 'string' ? item.room.slice(0, 24) : '',
      isLab: Boolean(item.isLab),
    };
  });
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '100kb' }));

  app.get('/api/health', (_req, res) => {
    const hasKey = Boolean(
      process.env.GEMINI_API_KEY?.trim() &&
        process.env.GEMINI_API_KEY.trim() !== 'MY_GEMINI_API_KEY'
    );
    res.json({
      ok: true,
      geminiConfigured: hasKey,
      model: 'gemini-helium',
    });
  });

  app.get('/api/auth/status', (req, res) => {
    const session = getValidSession(req);
    const hasEnvPasscode = getConfiguredPasscode().length > 0;
    const mode = hasEnvPasscode
      ? 'env_passcode'
      : adminUsers.size > 0
        ? 'login'
        : 'setup_required';

    res.json({
      mode,
      session: session ? toPublicUser(session) : null,
    });
  });

  app.get('/api/auth/accounts', (req, res) => {
    const session = getValidSession(req);
    if (!session || session.role !== 'admin') {
      res.status(403).json({ error: 'Admin access required.' });
      return;
    }
    const list = Array.from(adminUsers.values()).map((u) => toPublicUser(u));
    res.json({ accounts: list });
  });

  app.post('/api/auth/setup', (req, res) => {
    if (getConfiguredPasscode().length > 0 || adminUsers.size > 0) {
      res.status(403).json({
        error: 'Admin setup is already locked. Please sign in with your existing credentials.',
      });
      return;
    }

    const rawName = req.body?.name;
    const rawEmail = req.body?.email;
    const rawPassword = req.body?.password;

    const name = typeof rawName === 'string' ? rawName.trim().slice(0, 80) : '';
    const email = typeof rawEmail === 'string' ? rawEmail.trim().toLowerCase().slice(0, 120) : '';
    const password = typeof rawPassword === 'string' ? rawPassword : '';

    if (name.length < 2) {
      res.status(400).json({ error: 'Please enter the admin full name.' });
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }
    if (password.length < 6 || password.length > 128) {
      res.status(400).json({ error: 'Password must be between 6 and 128 characters.' });
      return;
    }

    const { salt, hash } = hashPassword(password);
    adminUsers.set(email, { name, email, role: 'admin', salt, passwordHash: hash });

    const created = createSession(name, email, 'admin');
    res.status(201).json(created);
  });

  // Authenticated endpoint allowing a signed-in admin to register Admin, Faculty, or Teacher accounts.
  app.post('/api/auth/admins', (req, res) => {
    const session = getValidSession(req);
    if (!session || session.role !== 'admin') {
      res.status(403).json({ error: 'Only a signed-in admin can add new accounts.' });
      return;
    }

    const rawName = req.body?.name;
    const rawEmail = req.body?.email;
    const rawPassword = req.body?.password;
    const rawRole = req.body?.role;
    const rawFacultyName = req.body?.facultyName;
    const switchNow = Boolean(req.body?.switchNow);

    const name = typeof rawName === 'string' ? rawName.trim().slice(0, 80) : '';
    const email = typeof rawEmail === 'string' ? rawEmail.trim().toLowerCase().slice(0, 120) : '';
    const password = typeof rawPassword === 'string' ? rawPassword : '';
    const validRoles: UserRole[] = ['admin', 'faculty', 'teacher'];
    const role: UserRole = validRoles.includes(rawRole) ? rawRole : 'admin';
    const facultyName =
      typeof rawFacultyName === 'string' && KNOWN_FACULTY.includes(rawFacultyName.trim())
        ? rawFacultyName.trim()
        : undefined;

    if (name.length < 2) {
      res.status(400).json({ error: 'Please enter the full name.' });
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }
    if (password.length < 6 || password.length > 128) {
      res.status(400).json({ error: 'Password must be between 6 and 128 characters.' });
      return;
    }
    if (adminUsers.has(email)) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }

    const { salt, hash } = hashPassword(password);
    adminUsers.set(email, { name, email, role, facultyName, salt, passwordHash: hash });

    if (switchNow) {
      const prevToken = extractBearerToken(req);
      if (prevToken) sessions.delete(prevToken);
      const created = createSession(name, email, role, facultyName);
      res.status(201).json(created);
      return;
    }

    res.status(201).json({ admin: toPublicUser({ name, email, role, facultyName }) });
  });

  app.post('/api/auth/login', (req, res) => {
    const rawName = req.body?.name;
    const rawEmail = req.body?.email;
    const rawPassword = req.body?.password;

    const providedName = typeof rawName === 'string' ? rawName.trim().slice(0, 80) : '';
    const email = typeof rawEmail === 'string' ? rawEmail.trim().toLowerCase().slice(0, 120) : '';
    const password = typeof rawPassword === 'string' ? rawPassword : '';

    if (!email || !password) {
      res.status(400).json({ error: 'Please enter both your email and password.' });
      return;
    }

    const existingRecord = adminUsers.get(email);
    const envPasscode = getConfiguredPasscode();

    if (existingRecord && verifyClaimedPassword(password, existingRecord)) {
      const prevToken = extractBearerToken(req);
      if (prevToken) sessions.delete(prevToken);
      res.json(
        createSession(
          existingRecord.name,
          existingRecord.email,
          existingRecord.role,
          existingRecord.facultyName
        )
      );
      return;
    }

    if (envPasscode.length > 0 && timingSafeCompareStrings(password, envPasscode)) {
      const prevToken = extractBearerToken(req);
      if (prevToken) sessions.delete(prevToken);
      const displayName = providedName || existingRecord?.name || deriveNameFromEmail(email);
      res.json(createSession(displayName, email, 'admin'));
      return;
    }

    if (adminUsers.size === 0 && envPasscode.length === 0) {
      res.status(409).json({
        error: 'No admin account has been created yet. Please complete first-run setup.',
      });
      return;
    }

    res.status(401).json({ error: 'Incorrect email or password.' });
  });

  app.post('/api/auth/logout', (req, res) => {
    const token = extractBearerToken(req);
    if (token) {
      sessions.delete(token);
    }
    res.json({ ok: true });
  });

  app.get('/api/leave-requests', (req, res) => {
    const session = getValidSession(req);
    if (!session) {
      res.status(401).json({ error: 'Please sign in to view leave requests.' });
      return;
    }

    const visible =
      session.role === 'admin'
        ? leaveRequests
        : leaveRequests.filter((r) => r.submittedByEmail === session.email);

    res.json({ requests: visible });
  });

  app.post('/api/leave-requests', (req, res) => {
    const session = getValidSession(req);
    if (!session) {
      res.status(401).json({ error: 'Please sign in to submit a leave request.' });
      return;
    }

    const rawFaculty = req.body?.facultyName;
    const rawDate = req.body?.date;
    const rawFrom = Number(req.body?.fromHour);
    const rawUntil = Number(req.body?.untilHour);
    const rawReason = req.body?.reason;

    const facultyName =
      typeof rawFaculty === 'string' && KNOWN_FACULTY.includes(rawFaculty.trim())
        ? rawFaculty.trim()
        : session.facultyName && KNOWN_FACULTY.includes(session.facultyName)
          ? session.facultyName
          : '';

    if (!facultyName) {
      res.status(400).json({ error: 'Please select a valid faculty member.' });
      return;
    }

    const date =
      typeof rawDate === 'string' && rawDate.trim()
        ? rawDate.trim().slice(0, 40)
        : '22 December 2026';

    const fromHour = Number.isInteger(rawFrom) ? Math.max(10, Math.min(12, rawFrom)) : 10;
    const untilHour = Number.isInteger(rawUntil)
      ? Math.max(fromHour + 1, Math.min(13, rawUntil))
      : 13;

    const reason = typeof rawReason === 'string' ? rawReason.trim().slice(0, 300) : '';
    if (reason.length < 3) {
      res.status(400).json({ error: 'Please provide a brief reason for your absence.' });
      return;
    }

    const created: ServerLeaveRequest = {
      id: `lr-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      submittedByName: session.name,
      submittedByEmail: session.email,
      submittedByRole: session.role,
      facultyName,
      date,
      fromHour,
      untilHour,
      timeLabel: formatLeaveLabel(fromHour, untilHour),
      reason,
      status: 'pending',
      createdAt: new Date().toLocaleTimeString('en-IN', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: true,
      }),
    };

    leaveRequests.unshift(created);
    res.status(201).json({ request: created });
  });

  app.post('/api/leave-requests/:id/decision', (req, res) => {
    const session = getValidSession(req);
    if (!session || session.role !== 'admin') {
      res.status(403).json({ error: 'Only an admin can approve or reject leave requests.' });
      return;
    }

    const target = leaveRequests.find((item) => item.id === req.params.id);
    if (!target) {
      res.status(404).json({ error: 'Leave request not found.' });
      return;
    }
    if (target.status !== 'pending') {
      res.status(409).json({ error: 'This leave request has already been decided.' });
      return;
    }

    const decision = req.body?.decision;
    if (decision !== 'approved' && decision !== 'rejected') {
      res.status(400).json({ error: 'Decision must be "approved" or "rejected".' });
      return;
    }

    const adminNote =
      typeof req.body?.adminNote === 'string' ? req.body.adminNote.trim().slice(0, 300) : '';
    const isCrucialDay = Boolean(req.body?.isCrucialDay);
    const resolutionSummary = Array.isArray(req.body?.resolutionSummary)
      ? req.body.resolutionSummary.slice(0, 10).map((raw: Record<string, unknown>) => ({
          className: typeof raw.className === 'string' ? raw.className.slice(0, 24) : '',
          subject: typeof raw.subject === 'string' ? raw.subject.slice(0, 48) : '',
          timeLabel: typeof raw.timeLabel === 'string' ? raw.timeLabel.slice(0, 16) : '',
          substituteFaculty:
            typeof raw.substituteFaculty === 'string' ? raw.substituteFaculty.slice(0, 32) : undefined,
          room: typeof raw.room === 'string' ? raw.room.slice(0, 24) : '',
          reason: typeof raw.reason === 'string' ? raw.reason.slice(0, 320) : '',
          hasSubstitute: Boolean(raw.hasSubstitute),
        }))
      : undefined;

    target.status = decision;
    target.decidedAt = new Date().toLocaleTimeString('en-IN', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });
    target.decidedBy = session.name;
    target.adminNote = adminNote || undefined;
    target.isCrucialDay = isCrucialDay;
    if (resolutionSummary) target.resolutionSummary = resolutionSummary;

    res.json({ request: target });
  });

  app.post('/api/analyze-disruption', async (req, res) => {
    const session = getValidSession(req);
    if (!session) {
      res.status(401).json({
        error: 'Please sign in as an admin to analyse disruptions.',
        fallbackEligible: false,
      });
      return;
    }
    if (session.role !== 'admin') {
      res.status(403).json({
        error: 'Admin access is required to run timetable disruption analysis.',
        fallbackEligible: false,
      });
      return;
    }

    const rawMessage = req.body?.message;
    if (typeof rawMessage !== 'string' || !rawMessage.trim()) {
      res.status(400).json({
        error: 'Please enter a disruption description.',
        fallbackEligible: false,
      });
      return;
    }

    const message = rawMessage.trim().slice(0, 500);
    const timetable = sanitizeTimetable(req.body?.timetable);

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'GEMINI_API_KEY is not configured on the server.',
        fallbackEligible: true,
        source: 'unavailable',
      });
      return;
    }

    try {
      const systemInstruction = [
        'You are the disruption parser for ClassRescue, a college timetable management system.',
        'Extract structured disruption details ONLY from the user message and current timetable.',
        'Known faculty: Patil, Joshi, Deshmukh, Kulkarni.',
        'Known classrooms: 301, 302, 303.',
        'Known laboratories: Lab 1, Lab 2.',
        'Operating hours are 10 to 13 (10 AM to 1 PM). "1" or "1 PM" means "13".',
        'Rules:',
        '1. If a message says "after 11", set unavailableFrom="11" and unavailableUntil="13".',
        '2. If a message says "today" or "down today" or "on leave today" for a resource, set unavailableFrom="10" and unavailableUntil="13".',
        '3. If the message does NOT clearly name one of the known faculty, classrooms, or laboratories, OR is too ambiguous to determine what failed, return status="clarification_needed" and a concise clarificationQuestion. Do NOT guess missing resources.',
        '4. Compute affectedClasses directly from the provided CURRENT timetable entries whose assigned faculty or room matches the resource and whose time window overlaps [unavailableFrom, unavailableUntil).',
        '5. Use exact canonical names: "Patil", "Joshi", "Deshmukh", "Kulkarni", "301", "302", "303", "Lab 1", "Lab 2".',
      ].join('\n');

      const prompt = JSON.stringify({
        disruptionMessage: message,
        knownResources: {
          faculty: KNOWN_FACULTY,
          classrooms: KNOWN_ROOMS,
          laboratories: KNOWN_LABS,
        },
        currentTimetable: timetable,
      });

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: prompt,
        system_instruction: systemInstruction,
        store: false,
        generation_config: {
          thinking_level: 'low',
        },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: DISRUPTION_SCHEMA,
        },
      });

      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        throw new Error('Gemini returned an empty response.');
      }

      const data = JSON.parse(rawText) as {
        status?: string;
        clarificationQuestion?: string;
        resource?: string;
        resourceType?: string;
        unavailableFrom?: string;
        unavailableUntil?: string;
        affectedClasses?: string[];
        summary?: string;
      };

      if (data.status === 'clarification_needed' || !data.resource) {
        res.json({
          status: 'clarification_needed',
          clarificationQuestion:
            data.clarificationQuestion ||
            'Which faculty member, classroom, or lab is unavailable, and for which hours (10–1)?',
          source: 'gemini',
        });
        return;
      }

      const validTypes = ['faculty', 'classroom', 'laboratory'];
      const resourceType = validTypes.includes(data.resourceType ?? '')
        ? data.resourceType
        : KNOWN_LABS.some((l) => l.toLowerCase() === (data.resource ?? '').toLowerCase())
          ? 'laboratory'
          : KNOWN_ROOMS.includes((data.resource ?? '').replace(/^room\s+/i, ''))
            ? 'classroom'
            : 'faculty';

      res.json({
        status: 'parsed',
        parsed: {
          resource: String(data.resource).replace(/^room\s+/i, '').trim(),
          resourceType,
          unavailableFrom: String(data.unavailableFrom || '10'),
          unavailableUntil: String(data.unavailableUntil || '13'),
          affectedClasses: Array.isArray(data.affectedClasses)
            ? data.affectedClasses.map((c) => String(c))
            : [],
        },
        summary: String(data.summary || `${data.resource} unavailable.`),
        source: 'gemini',
      });
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Gemini API request failed.';
      console.error('[ClassRescue API Error]', errorMessage);
      res.status(502).json({
        error: `Gemini API unavailable (${errorMessage}).`,
        fallbackEligible: true,
        source: 'unavailable',
      });
    }
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ClassRescue server listening on http://localhost:${PORT}`);
  });
}

startServer();
