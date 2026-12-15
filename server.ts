import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import cookieParser from 'cookie-parser';
import express, { type NextFunction, type Request, type Response } from 'express';
import { z } from 'zod';
import {
  appendAuditLog,
  enrichEvent,
  generateCode,
  generateId,
  hashPassword,
  loadStore,
  pushNotification,
  sanitizeUser,
  saveStore,
  verifyPassword,
  type StoredUser,
} from './server/store.ts';
import type { AcademicEvent, EventStatus, PlatformStats } from './src/types.ts';

const PORT = Number(process.env.PORT || 3000);
const IS_VERCEL = Boolean(process.env.VERCEL || process.env.VERCEL_ENV);
const SESSION_COOKIE = 'scholarsync_session';
const SESSION_SECRET =
  process.env.SESSION_SECRET ||
  (IS_VERCEL
    ? crypto
        .createHash('sha256')
        .update(process.env.VERCEL_PROJECT_ID || process.env.VERCEL_URL || 'scholarsync-vercel-demo-secret')
        .digest('hex')
    : crypto.randomBytes(32).toString('hex'));

interface FirebaseWebConfig {
  projectId?: string;
  apiKey?: string;
}

function readFirebaseConfig(): FirebaseWebConfig {
  try {
    const raw = fs.readFileSync(path.resolve(process.cwd(), 'firebase-applet-config.json'), 'utf8');
    return JSON.parse(raw) as FirebaseWebConfig;
  } catch {
    return {};
  }
}

interface PendingOtp {
  codeHash: string;
  expiresAt: number;
  attempts: number;
  lastSentAt: number;
}

const phoneOtpStore = new Map<string, PendingOtp>();
const passwordResetOtps = new Map<string, PendingOtp>();

interface PendingRegistration {
  codeHash: string;
  expiresAt: number;
  attempts: number;
  lastSentAt: number;
  payload: {
    fullName: string;
    email: string;
    studentId: string;
    collegeName: string;
    department: string;
    semester: number;
    phone: string;
    passwordHash: string;
    passwordSalt: string;
  };
}

const pendingRegistrations = new Map<string, PendingRegistration>();
const pendingAdminRegistrations = new Map<string, PendingRegistration>();

const ADMIN_INVITE_CODE = (process.env.ADMIN_INVITE_CODE || '').trim();

function checkAdminInviteCode(input: string | undefined): boolean {
  if (!ADMIN_INVITE_CODE) return true;
  const candidate = (input || '').trim();
  if (!candidate) return false;
  const a = Buffer.from(candidate);
  const b = Buffer.from(ADMIN_INVITE_CODE);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function normalizePhoneDigits(phone: string): string {
  return phone.replace(/\D/g, '');
}

function hashOtp(code: string, key: string): string {
  return crypto.createHmac('sha256', SESSION_SECRET).update(`${key}:${code}`).digest('hex');
}

function maskPhone(digits: string): string {
  if (digits.length < 4) return '****';
  return `${'*'.repeat(Math.max(0, digits.length - 4))}${digits.slice(-4)}`;
}

function maskEmail(email: string): string {
  const [local, domain] = email.split('@');
  if (!local || !domain) return '***';
  const visible = local.length <= 2 ? local.slice(0, 1) : local.slice(0, 2);
  return `${visible}***@${domain}`;
}

function signSession(userId: string): string {
  const payload = Buffer.from(
    JSON.stringify({ uid: userId, iat: Date.now(), exp: Date.now() + 7 * 24 * 60 * 60 * 1000 }),
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifySession(token: string | undefined): string | null {
  if (!token || !token.includes('.')) return null;
  const [payload, sig] = token.split('.');
  const expected = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf-8')) as {
      uid: string;
      exp: number;
    };
    if (!parsed.uid || parsed.exp < Date.now()) return null;
    return parsed.uid;
  } catch {
    return null;
  }
}

function setSessionCookie(res: Response, userId: string): void {
  res.cookie(SESSION_COOKIE, signSession(userId), {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production' || IS_VERCEL,
    path: '/',
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });
}

function getAuthenticatedUser(req: Request): StoredUser | null {
  const state = loadStore();
  const cookieToken = req.cookies?.[SESSION_COOKIE] as string | undefined;
  const authHeader = req.headers.authorization;
  const bearerToken = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : undefined;
  const uid = verifySession(cookieToken || bearerToken);
  if (!uid) return null;
  const user = state.users.find((u) => u.id === uid);
  return user || null;
}

function requireAuth(req: Request, res: Response, next: NextFunction): void {
  const user = getAuthenticatedUser(req);
  if (!user) {
    res.status(401).json({ error: 'Authentication required. Please sign in.' });
    return;
  }
  if (user.accountStatus === 'suspended') {
    res.status(403).json({ error: 'Your account has been suspended. Please contact the Student Affairs Office.' });
    return;
  }
  res.locals.user = user;
  next();
}

function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  const user = getAuthenticatedUser(req);
  if (!user) {
    res.status(401).json({ error: 'Administrator authentication required.' });
    return;
  }
  if (user.accountStatus === 'suspended') {
    res.status(403).json({ error: 'Account suspended.' });
    return;
  }
  if (user.role !== 'admin') {
    res.status(403).json({ error: 'Access denied. Administrator privileges are required.' });
    return;
  }
  res.locals.user = user;
  next();
}

function sendZodError(res: Response, err: z.ZodError): void {
  const first = err.issues[0];
  res.status(400).json({
    error: first?.message || 'Validation failed.',
    issues: err.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
  });
}

const registerSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name is required.').max(100),
  email: z.string().trim().email('Enter a valid email address.'),
  password: z.string().min(6, 'Password must be at least 6 characters.').max(100),
  studentId: z.string().trim().min(3, 'USN / Student ID is required.').max(40),
  collegeName: z.string().trim().min(2, 'College name is required.').max(120),
  department: z.string().trim().min(2, 'Department is required.').max(80),
  semester: z.coerce.number().int().min(1).max(10),
  phone: z.string().trim().max(30).optional().default(''),
});

const adminRegisterSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name is required.').max(100),
  email: z.string().trim().email('Enter a valid work email address.'),
  password: z.string().min(6, 'Password must be at least 6 characters.').max(100),
  staffId: z.string().trim().min(3, 'Staff / Admin ID is required.').max(40),
  collegeName: z.string().trim().min(2, 'Institution name is required.').max(120),
  department: z.string().trim().min(2, 'Department is required.').max(80),
  phone: z.string().trim().max(30).optional().default(''),
  inviteCode: z.string().trim().max(100).optional().default(''),
});

const loginSchema = z.object({
  email: z.string().trim().email('Enter a valid email address.'),
  password: z.string().min(1, 'Password is required.'),
});

const profileUpdateSchema = z.object({
  fullName: z.string().trim().min(2).max(100).optional(),
  collegeName: z.string().trim().min(2).max(120).optional(),
  department: z.string().trim().min(2).max(80).optional(),
  semester: z.coerce.number().int().min(1).max(10).optional(),
  phone: z.string().trim().max(30).optional(),
  notificationPrefs: z
    .object({
      eventReminders: z.boolean(),
      announcements: z.boolean(),
      certificates: z.boolean(),
      waitlistUpdates: z.boolean(),
    })
    .optional(),
});

const taskSchema = z.object({
  title: z.string().trim().min(2, 'Task title is required.').max(140),
  description: z.string().trim().max(500).optional().default(''),
  deadline: z.string().min(1, 'Deadline is required.'),
  priority: z.enum(['high', 'medium', 'low']).default('medium'),
  eventId: z.string().optional().nullable(),
});

const eventPayloadSchema = z.object({
  title: z.string().trim().min(3, 'Event title must be at least 3 characters.').max(140),
  categoryId: z.string().min(1, 'Category is required.'),
  department: z.string().trim().min(2, 'Department is required.').max(80),
  organizer: z.string().trim().min(2, 'Organizer is required.').max(120),
  description: z.string().trim().min(10, 'Description should be at least 10 characters.').max(2500),
  objectives: z.array(z.string().trim().min(1)).default([]),
  speakers: z
    .array(
      z.object({
        name: z.string().trim().min(1),
        role: z.string().trim().default(''),
        organization: z.string().trim().default(''),
      }),
    )
    .default([]),
  agenda: z
    .array(
      z.object({
        time: z.string().trim().min(1),
        title: z.string().trim().min(1),
        speaker: z.string().trim().optional(),
      }),
    )
    .default([]),
  coverImageUrl: z.string().trim().optional().default(''),
  coverVariant: z.enum(['photo', 'editorial']).optional().default('editorial'),
  startAt: z.string().min(1, 'Start time is required.'),
  endAt: z.string().min(1, 'End time is required.'),
  registrationDeadline: z.string().min(1, 'Registration deadline is required.'),
  venue: z.string().trim().min(2, 'Venue is required.').max(160),
  eventMode: z.enum(['offline', 'online', 'hybrid']),
  meetingLink: z.string().trim().max(300).optional().default(''),
  capacity: z.coerce.number().int().min(1, 'Capacity must be at least 1.').max(5000),
  eligibility: z.string().trim().max(400).optional().default('Open to all enrolled students.'),
  isPaid: z.boolean().default(false),
  priceInr: z.coerce.number().min(0).max(50000).default(0),
  status: z
    .enum(['draft', 'published', 'registration_closed', 'ongoing', 'completed', 'cancelled', 'archived'])
    .default('draft'),
  waitlistEnabled: z.boolean().default(true),
  certificateEnabled: z.boolean().default(true),
  cancellationPolicy: z
    .string()
    .trim()
    .max(500)
    .optional()
    .default('Free cancellation up to 24 hours before event start.'),
  featured: z.boolean().default(false),
});

function computeStats(): PlatformStats {
  const state = loadStore();
  const publishedEvents = state.events.filter(
    (e) => e.status === 'published' || e.status === 'ongoing' || e.status === 'registration_closed',
  ).length;
  const completedEvents = state.events.filter((e) => e.status === 'completed').length;
  const registeredStudents = state.users.filter((u) => u.role === 'student').length;
  const certificatesIssued = state.certificates.filter((c) => c.status === 'issued').length;
  const totalRegistrations = state.registrations.filter((r) => r.status !== 'cancelled').length;
  const completedOrPastRegs = state.registrations.filter((r) => {
    const ev = state.events.find((e) => e.id === r.eventId);
    return r.status === 'completed' || ev?.status === 'completed';
  }).length;
  const attendedCount = state.attendance.length;
  const attendanceRate =
    completedOrPastRegs > 0
      ? Math.min(100, Math.round((attendedCount / completedOrPastRegs) * 100))
      : attendedCount > 0
        ? 100
        : 0;

  return {
    totalEvents: state.events.length,
    publishedEvents,
    registeredStudents,
    completedEvents,
    certificatesIssued,
    totalRegistrations,
    attendanceRate,
    isDemoData: true,
  };
}

function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 80);
}

export async function createApp(): Promise<express.Express> {
  const app = express();
  app.use(express.json({ limit: '1mb' }));
  app.use(cookieParser());

  // ---------------------------------------------------------------------------
  // PUBLIC APIs
  // ---------------------------------------------------------------------------
  app.get('/api/categories', (_req, res) => {
    const state = loadStore();
    res.json({ categories: state.categories });
  });

  app.get('/api/statistics', (_req, res) => {
    res.json({ stats: computeStats() });
  });

  app.get('/api/events', (req, res) => {
    const state = loadStore();
    const user = getAuthenticatedUser(req);
    const search = String(req.query.search || '').trim().toLowerCase();
    const category = String(req.query.category || '').trim();
    const department = String(req.query.department || '').trim();
    const mode = String(req.query.mode || '').trim();
    const pricing = String(req.query.pricing || '').trim();
    const onlyAvailable = req.query.available === 'true';
    const includeAllStatuses = req.query.all === 'true' && user?.role === 'admin';
    const sort = String(req.query.sort || 'upcoming');

    let list = state.events.filter((ev) => {
      if (includeAllStatuses) return true;
      return ev.status !== 'draft' && ev.status !== 'archived';
    });

    if (search) {
      list = list.filter(
        (ev) =>
          ev.title.toLowerCase().includes(search) ||
          ev.organizer.toLowerCase().includes(search) ||
          ev.venue.toLowerCase().includes(search) ||
          ev.department.toLowerCase().includes(search) ||
          ev.description.toLowerCase().includes(search),
      );
    }
    if (category && category !== 'all') {
      list = list.filter((ev) => ev.categoryId === category);
    }
    if (department && department !== 'all') {
      list = list.filter((ev) => ev.department === department);
    }
    if (mode && mode !== 'all') {
      list = list.filter((ev) => ev.eventMode === mode);
    }
    if (pricing === 'free') {
      list = list.filter((ev) => !ev.isPaid);
    } else if (pricing === 'paid') {
      list = list.filter((ev) => ev.isPaid);
    }

    const enriched = list.map((ev) => {
      const isRegistered = user
        ? state.registrations.some(
            (r) =>
              r.eventId === ev.id &&
              r.userId === user.id &&
              (r.status === 'confirmed' || r.status === 'completed'),
          )
        : false;
      return enrichEvent(ev, state, user?.role === 'admin' || isRegistered);
    });

    const filtered = onlyAvailable
      ? enriched.filter((ev) => (ev.remainingSeats ?? 0) > 0 && ev.status === 'published')
      : enriched;

    if (sort === 'newest') {
      filtered.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    } else {
      filtered.sort((a, b) => new Date(a.startAt).getTime() - new Date(b.startAt).getTime());
    }

    const departments = Array.from(new Set(state.events.map((e) => e.department))).sort();
    res.json({ events: filtered, departments });
  });

  app.get('/api/events/:id', (req, res) => {
    const state = loadStore();
    const user = getAuthenticatedUser(req);
    const event = state.events.find((e) => e.id === req.params.id || e.slug === req.params.id);
    if (!event) {
      res.status(404).json({ error: 'Event not found.' });
      return;
    }
    if ((event.status === 'draft' || event.status === 'archived') && user?.role !== 'admin') {
      res.status(404).json({ error: 'Event not available.' });
      return;
    }
    const userReg = user
      ? state.registrations.find(
          (r) => r.eventId === event.id && r.userId === user.id && r.status !== 'cancelled',
        ) || null
      : null;
    const isSaved = user
      ? state.savedEvents.some((s) => s.eventId === event.id && s.userId === user.id)
      : false;
    const allowLink =
      user?.role === 'admin' ||
      Boolean(userReg && (userReg.status === 'confirmed' || userReg.status === 'completed'));

    res.json({
      event: enrichEvent(event, state, allowLink),
      registration: userReg,
      isSaved,
    });
  });

  app.get('/api/certificates/verify/:code', (req, res) => {
    const state = loadStore();
    const code = String(req.params.code || '').trim().toUpperCase();
    const cert = state.certificates.find((c) => c.certificateCode.toUpperCase() === code);
    if (!cert) {
      res.status(404).json({ verified: false, error: 'No certificate matches this verification code.' });
      return;
    }
    res.json({
      verified: cert.status === 'issued',
      certificate: {
        certificateCode: cert.certificateCode,
        eventId: cert.eventId,
        studentName: cert.studentName,
        studentId: cert.studentId,
        eventTitle: cert.eventTitle,
        organizer: cert.organizer,
        completionDate: cert.completionDate,
        issuedAt: cert.issuedAt,
        status: cert.status,
        revokedReason: cert.revokedReason,
      },
    });
  });

  app.post('/api/contact', (req, res) => {
    const schema = z.object({
      name: z.string().trim().min(2, 'Please provide your name.').max(100),
      email: z.string().trim().email('Please provide a valid email address.'),
      subject: z.string().trim().min(2, 'Subject is required.').max(120),
      message: z.string().trim().min(10, 'Message must be at least 10 characters.').max(1500),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      sendZodError(res, parsed.error);
      return;
    }
    const state = loadStore();
    const item = {
      id: generateId('msg'),
      ...parsed.data,
      createdAt: new Date().toISOString(),
    };
    state.contactMessages.unshift(item);
    saveStore(state);
    res.status(201).json({ message: 'Thank you for reaching out. Your inquiry has been recorded.', id: item.id });
  });

  // ---------------------------------------------------------------------------
  // AUTH APIs
  // ---------------------------------------------------------------------------
  app.get('/api/auth/me', (req, res) => {
    const user = getAuthenticatedUser(req);
    if (!user) {
      res.json({ user: null });
      return;
    }
    res.json({ user: sanitizeUser(user) });
  });

  app.post('/api/auth/register/request-otp', (req, res) => {
    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) {
      sendZodError(res, parsed.error);
      return;
    }
    const state = loadStore();
    const normalizedEmail = parsed.data.email.toLowerCase();
    if (state.users.some((u) => u.email.toLowerCase() === normalizedEmail)) {
      res.status(409).json({ error: 'An account with this email address already exists.' });
      return;
    }
    if (state.users.some((u) => u.studentId.toUpperCase() === parsed.data.studentId.toUpperCase())) {
      res.status(409).json({ error: 'This USN / Student ID is already registered.' });
      return;
    }

    const now = Date.now();
    const existing = pendingRegistrations.get(normalizedEmail);
    if (existing && now - existing.lastSentAt < 25_000) {
      const waitSec = Math.ceil((25_000 - (now - existing.lastSentAt)) / 1000);
      res.status(429).json({ error: `Please wait ${waitSec}s before requesting another OTP.` });
      return;
    }

    const pw = hashPassword(parsed.data.password);
    const code = String(crypto.randomInt(100000, 1000000));
    const phoneDigits = normalizePhoneDigits(parsed.data.phone || '');

    pendingRegistrations.set(normalizedEmail, {
      codeHash: hashOtp(code, `reg:${normalizedEmail}`),
      expiresAt: now + 10 * 60 * 1000,
      attempts: 0,
      lastSentAt: now,
      payload: {
        fullName: parsed.data.fullName,
        email: normalizedEmail,
        studentId: parsed.data.studentId.toUpperCase(),
        collegeName: parsed.data.collegeName,
        department: parsed.data.department,
        semester: parsed.data.semester,
        phone: parsed.data.phone || '',
        passwordHash: pw.hash,
        passwordSalt: pw.salt,
      },
    });

    res.json({
      ok: true,
      email: normalizedEmail,
      maskedTarget: phoneDigits.length >= 10
        ? `${maskEmail(normalizedEmail)} & ${maskPhone(phoneDigits)}`
        : maskEmail(normalizedEmail),
      expiresInSeconds: 600,
      // Preview mode only: no external SMTP/SMS gateway is connected in this environment.
      previewOtp: code,
    });
  });

  app.post('/api/auth/register/verify-otp', (req, res) => {
    const parsed = z
      .object({
        email: z.string().trim().email('Enter a valid email address.'),
        code: z.string().trim().regex(/^\d{6}$/, 'Enter the 6-digit verification code.'),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      sendZodError(res, parsed.error);
      return;
    }
    const normalizedEmail = parsed.data.email.toLowerCase();
    const pending = pendingRegistrations.get(normalizedEmail);
    if (!pending) {
      res.status(400).json({ error: 'No pending registration found. Please submit your details again.' });
      return;
    }
    if (Date.now() > pending.expiresAt) {
      pendingRegistrations.delete(normalizedEmail);
      res.status(400).json({ error: 'OTP expired. Please request a new verification code.' });
      return;
    }
    if (pending.attempts >= 5) {
      pendingRegistrations.delete(normalizedEmail);
      res.status(429).json({ error: 'Too many invalid attempts. Please restart registration.' });
      return;
    }

    const computed = Buffer.from(hashOtp(parsed.data.code, `reg:${normalizedEmail}`), 'hex');
    const expected = Buffer.from(pending.codeHash, 'hex');
    if (computed.length !== expected.length || !crypto.timingSafeEqual(computed, expected)) {
      pending.attempts += 1;
      res.status(401).json({ error: 'Invalid 6-digit OTP code. Please try again.' });
      return;
    }

    const state = loadStore();
    if (state.users.some((u) => u.email.toLowerCase() === normalizedEmail)) {
      pendingRegistrations.delete(normalizedEmail);
      res.status(409).json({ error: 'An account with this email address already exists.' });
      return;
    }
    if (state.users.some((u) => u.studentId.toUpperCase() === pending.payload.studentId)) {
      pendingRegistrations.delete(normalizedEmail);
      res.status(409).json({ error: 'This USN / Student ID is already registered.' });
      return;
    }

    pendingRegistrations.delete(normalizedEmail);

    const nowIso = new Date().toISOString();
    const newUser: StoredUser = {
      id: generateId('usr'),
      fullName: pending.payload.fullName,
      email: pending.payload.email,
      studentId: pending.payload.studentId,
      collegeName: pending.payload.collegeName,
      department: pending.payload.department,
      semester: pending.payload.semester,
      phone: pending.payload.phone,
      role: 'student', // Public registration ALWAYS assigns student role.
      accountStatus: 'active',
      emailVerified: true,
      notificationPrefs: {
        eventReminders: true,
        announcements: true,
        certificates: true,
        waitlistUpdates: true,
      },
      createdAt: nowIso,
      updatedAt: nowIso,
      passwordHash: pending.payload.passwordHash,
      passwordSalt: pending.payload.passwordSalt,
    };
    state.users.push(newUser);
    pushNotification(
      state,
      newUser.id,
      'Welcome to ScholarSync',
      'Your account is verified and ready. Explore upcoming student events and bookmark sessions to plan your term.',
      'announcement',
      '/student/events',
    );
    saveStore(state);
    setSessionCookie(res, newUser.id);
    res.status(201).json({ user: sanitizeUser(newUser) });
  });

  app.post('/api/auth/register', (_req, res) => {
    res.status(400).json({ error: 'OTP verification is required to create an account. Please use /api/auth/register/request-otp first.' });
  });

  app.get('/api/auth/admin/register-config', (_req, res) => {
    res.json({ inviteCodeRequired: Boolean(ADMIN_INVITE_CODE) });
  });

  app.post('/api/auth/admin/register/request-otp', (req, res) => {
    const parsed = adminRegisterSchema.safeParse(req.body);
    if (!parsed.success) {
      sendZodError(res, parsed.error);
      return;
    }
    if (!checkAdminInviteCode(parsed.data.inviteCode)) {
      res.status(403).json({ error: 'Invalid administrator authorization code.' });
      return;
    }
    const state = loadStore();
    const normalizedEmail = parsed.data.email.toLowerCase();
    if (state.users.some((u) => u.email.toLowerCase() === normalizedEmail)) {
      res.status(409).json({ error: 'An account with this email address already exists.' });
      return;
    }
    if (state.users.some((u) => u.studentId.toUpperCase() === parsed.data.staffId.toUpperCase())) {
      res.status(409).json({ error: 'This Staff / Admin ID is already registered.' });
      return;
    }

    const now = Date.now();
    const existing = pendingAdminRegistrations.get(normalizedEmail);
    if (existing && now - existing.lastSentAt < 25_000) {
      const waitSec = Math.ceil((25_000 - (now - existing.lastSentAt)) / 1000);
      res.status(429).json({ error: `Please wait ${waitSec}s before requesting another OTP.` });
      return;
    }

    const pw = hashPassword(parsed.data.password);
    const code = String(crypto.randomInt(100000, 1000000));
    const phoneDigits = normalizePhoneDigits(parsed.data.phone || '');

    pendingAdminRegistrations.set(normalizedEmail, {
      codeHash: hashOtp(code, `admin-reg:${normalizedEmail}`),
      expiresAt: now + 10 * 60 * 1000,
      attempts: 0,
      lastSentAt: now,
      payload: {
        fullName: parsed.data.fullName,
        email: normalizedEmail,
        studentId: parsed.data.staffId.toUpperCase(),
        collegeName: parsed.data.collegeName,
        department: parsed.data.department,
        semester: 0,
        phone: parsed.data.phone || '',
        passwordHash: pw.hash,
        passwordSalt: pw.salt,
      },
    });

    res.json({
      ok: true,
      email: normalizedEmail,
      maskedTarget: phoneDigits.length >= 10
        ? `${maskEmail(normalizedEmail)} & ${maskPhone(phoneDigits)}`
        : maskEmail(normalizedEmail),
      expiresInSeconds: 600,
      // Preview mode only: no external SMTP/SMS gateway is connected in this environment.
      previewOtp: code,
    });
  });

  app.post('/api/auth/admin/register/verify-otp', (req, res) => {
    const parsed = z
      .object({
        email: z.string().trim().email('Enter a valid email address.'),
        code: z.string().trim().regex(/^\d{6}$/, 'Enter the 6-digit verification code.'),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      sendZodError(res, parsed.error);
      return;
    }
    const normalizedEmail = parsed.data.email.toLowerCase();
    const pending = pendingAdminRegistrations.get(normalizedEmail);
    if (!pending) {
      res.status(400).json({ error: 'No pending administrator registration found. Please submit your details again.' });
      return;
    }
    if (Date.now() > pending.expiresAt) {
      pendingAdminRegistrations.delete(normalizedEmail);
      res.status(400).json({ error: 'OTP expired. Please request a new verification code.' });
      return;
    }
    if (pending.attempts >= 5) {
      pendingAdminRegistrations.delete(normalizedEmail);
      res.status(429).json({ error: 'Too many invalid attempts. Please restart registration.' });
      return;
    }

    const computed = Buffer.from(hashOtp(parsed.data.code, `admin-reg:${normalizedEmail}`), 'hex');
    const expected = Buffer.from(pending.codeHash, 'hex');
    if (computed.length !== expected.length || !crypto.timingSafeEqual(computed, expected)) {
      pending.attempts += 1;
      res.status(401).json({ error: 'Invalid 6-digit OTP code. Please try again.' });
      return;
    }

    const state = loadStore();
    if (state.users.some((u) => u.email.toLowerCase() === normalizedEmail)) {
      pendingAdminRegistrations.delete(normalizedEmail);
      res.status(409).json({ error: 'An account with this email address already exists.' });
      return;
    }
    if (state.users.some((u) => u.studentId.toUpperCase() === pending.payload.studentId)) {
      pendingAdminRegistrations.delete(normalizedEmail);
      res.status(409).json({ error: 'This Staff / Admin ID is already registered.' });
      return;
    }

    pendingAdminRegistrations.delete(normalizedEmail);

    const nowIso = new Date().toISOString();
    const newAdmin: StoredUser = {
      id: generateId('usr'),
      fullName: pending.payload.fullName,
      email: pending.payload.email,
      studentId: pending.payload.studentId,
      collegeName: pending.payload.collegeName,
      department: pending.payload.department,
      semester: 0,
      phone: pending.payload.phone,
      role: 'admin',
      accountStatus: 'active',
      emailVerified: true,
      notificationPrefs: {
        eventReminders: true,
        announcements: true,
        certificates: true,
        waitlistUpdates: true,
      },
      createdAt: nowIso,
      updatedAt: nowIso,
      passwordHash: pending.payload.passwordHash,
      passwordSalt: pending.payload.passwordSalt,
    };
    state.users.push(newAdmin);
    appendAuditLog(
      state,
      newAdmin,
      'admin.register',
      'user',
      newAdmin.id,
      `Administrator account created and OTP-verified for ${newAdmin.email} (${newAdmin.department}).`,
    );
    saveStore(state);
    setSessionCookie(res, newAdmin.id);
    res.status(201).json({ user: sanitizeUser(newAdmin) });
  });

  app.post('/api/auth/login', (req, res) => {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      sendZodError(res, parsed.error);
      return;
    }
    const portalRole = req.body?.portal === 'admin' ? 'admin' : 'student';
    const state = loadStore();
    const user = state.users.find((u) => u.email.toLowerCase() === parsed.data.email.toLowerCase());
    if (!user || !verifyPassword(parsed.data.password, user.passwordHash, user.passwordSalt)) {
      res.status(401).json({ error: 'Invalid email address or password.' });
      return;
    }
    if (user.accountStatus === 'suspended') {
      res.status(403).json({ error: 'This account has been suspended by an administrator.' });
      return;
    }
    if (portalRole === 'admin' && user.role !== 'admin') {
      res.status(403).json({ error: 'Access denied. This portal is restricted to authorized administrators.' });
      return;
    }
    setSessionCookie(res, user.id);
    res.json({ user: sanitizeUser(user) });
  });

  app.post('/api/auth/google', async (req, res) => {
    const parsed = z
      .object({
        idToken: z.string().min(20),
        portal: z.enum(['student', 'admin']).optional(),
        intent: z.enum(['login', 'register']).optional(),
        inviteCode: z.string().trim().max(100).optional(),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Missing Google sign-in verification token.' });
      return;
    }
    const portalRole = parsed.data.portal === 'admin' ? 'admin' : 'student';
    const intent = parsed.data.intent === 'register' ? 'register' : 'login';

    const fbConfig = readFirebaseConfig();
    if (!fbConfig.apiKey) {
      res.status(503).json({ error: 'Google sign-in is not configured on this server.' });
      return;
    }

    try {
      const verifyResp = await fetch(
        `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(fbConfig.apiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ idToken: parsed.data.idToken }),
        },
      );
      if (!verifyResp.ok) {
        res.status(401).json({ error: 'Google sign-in token could not be verified. Please try again.' });
        return;
      }
      const lookup = (await verifyResp.json()) as {
        users?: Array<{ email?: string; displayName?: string; emailVerified?: boolean; localId?: string }>;
      };
      const fbUser = lookup.users?.[0];
      if (!fbUser?.email) {
        res.status(401).json({ error: 'Google account did not provide an email address.' });
        return;
      }
      if (!fbUser.emailVerified) {
        res.status(403).json({ error: 'Please use a verified Google email address to sign in.' });
        return;
      }

      const normalizedEmail = fbUser.email.toLowerCase();
      const state = loadStore();
      let user = state.users.find((u) => u.email.toLowerCase() === normalizedEmail);
      const now = new Date().toISOString();

      if (user) {
        if (user.accountStatus === 'suspended') {
          res.status(403).json({ error: 'This account has been suspended by an administrator.' });
          return;
        }
        if (portalRole === 'admin' && user.role !== 'admin') {
          res.status(403).json({ error: 'Access denied. This Google account is not authorized for administrator access.' });
          return;
        }
        if (portalRole === 'student' && user.role === 'admin') {
          res.status(403).json({ error: 'Please use the Administrator Portal to sign in with an admin account.' });
          return;
        }
        if (!user.emailVerified) {
          user.emailVerified = true;
          user.updatedAt = now;
          saveStore(state);
        }
      } else {
        if (portalRole === 'admin') {
          if (intent !== 'register') {
            res.status(403).json({ error: 'Access denied. This Google account is not registered as an administrator.' });
            return;
          }
          if (!checkAdminInviteCode(parsed.data.inviteCode)) {
            res.status(403).json({ error: 'Invalid administrator authorization code.' });
            return;
          }
          const randomPw = hashPassword(crypto.randomBytes(24).toString('hex'));
          const suffix = crypto.randomBytes(2).toString('hex').toUpperCase();
          user = {
            id: generateId('usr'),
            fullName: (fbUser.displayName || normalizedEmail.split('@')[0] || 'Administrator').trim().slice(0, 80),
            email: normalizedEmail,
            studentId: `ADM-${new Date().getFullYear()}-${suffix}`,
            collegeName: 'Heritage Institute of Technology',
            department: 'Student Affairs',
            semester: 0,
            phone: '',
            role: 'admin',
            accountStatus: 'active',
            emailVerified: true,
            notificationPrefs: {
              eventReminders: true,
              announcements: true,
              certificates: true,
              waitlistUpdates: true,
            },
            createdAt: now,
            updatedAt: now,
            passwordHash: randomPw.hash,
            passwordSalt: randomPw.salt,
          };
          state.users.push(user);
          appendAuditLog(
            state,
            user,
            'admin.register_google',
            'user',
            user.id,
            `Administrator account created via verified Google Sign-In (${user.email}).`,
          );
          saveStore(state);
          setSessionCookie(res, user.id);
          res.status(201).json({ user: sanitizeUser(user) });
          return;
        }
        const randomPw = hashPassword(crypto.randomBytes(24).toString('hex'));
        const suffix = crypto.randomBytes(2).toString('hex').toUpperCase();
        user = {
          id: generateId('usr'),
          fullName: (fbUser.displayName || normalizedEmail.split('@')[0] || 'Student').trim().slice(0, 80),
          email: normalizedEmail,
          studentId: `GS-${new Date().getFullYear()}-${suffix}`,
          collegeName: 'Heritage Institute of Technology',
          department: 'Computer Science',
          semester: 1,
          phone: '',
          role: 'student', // Always assigns student role on public Google sign-in.
          accountStatus: 'active',
          emailVerified: true,
          notificationPrefs: {
            eventReminders: true,
            announcements: true,
            certificates: true,
            waitlistUpdates: true,
          },
          createdAt: now,
          updatedAt: now,
          passwordHash: randomPw.hash,
          passwordSalt: randomPw.salt,
        };
        state.users.push(user);
        pushNotification(
          state,
          user.id,
          'Welcome to ScholarSync',
          'Signed in with Google. Update your USN and department in Profile settings so your event certificates match your records.',
          'announcement',
          '/student/profile',
        );
        saveStore(state);
      }

      setSessionCookie(res, user.id);
      res.json({ user: sanitizeUser(user) });
    } catch {
      res.status(502).json({ error: 'Unable to reach Google verification service. Please try again.' });
    }
  });

  app.post('/api/auth/phone/request-otp', (req, res) => {
    const parsed = z
      .object({
        phone: z.string().trim().min(8).max(20),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Enter a valid mobile phone number.' });
      return;
    }
    const digits = normalizePhoneDigits(parsed.data.phone);
    if (digits.length < 10 || digits.length > 15) {
      res.status(400).json({ error: 'Phone number must contain 10 to 15 digits.' });
      return;
    }

    const now = Date.now();
    const existing = phoneOtpStore.get(digits);
    if (existing && now - existing.lastSentAt < 25_000) {
      const waitSec = Math.ceil((25_000 - (now - existing.lastSentAt)) / 1000);
      res.status(429).json({ error: `Please wait ${waitSec}s before requesting another verification code.` });
      return;
    }

    const code = String(crypto.randomInt(100000, 1000000));
    phoneOtpStore.set(digits, {
      codeHash: hashOtp(code, digits),
      expiresAt: now + 5 * 60 * 1000,
      attempts: 0,
      lastSentAt: now,
    });

    res.json({
      ok: true,
      maskedPhone: maskPhone(digits),
      expiresInSeconds: 300,
      // Preview mode only: no external SMS gateway is attached in this environment.
      previewOtp: code,
    });
  });

  app.post('/api/auth/phone/verify-otp', (req, res) => {
    const parsed = z
      .object({
        phone: z.string().trim().min(8).max(20),
        code: z.string().trim().regex(/^\d{6}$/, 'Enter the 6-digit verification code.'),
        fullName: z.string().trim().min(2).max(80).optional(),
        portal: z.enum(['student', 'admin']).optional(),
        intent: z.enum(['login', 'register']).optional(),
        inviteCode: z.string().trim().max(100).optional(),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      sendZodError(res, parsed.error);
      return;
    }
    const portalRole = parsed.data.portal === 'admin' ? 'admin' : 'student';
    const intent = parsed.data.intent === 'register' ? 'register' : 'login';

    const digits = normalizePhoneDigits(parsed.data.phone);
    const pending = phoneOtpStore.get(digits);
    if (!pending) {
      res.status(400).json({ error: 'No active verification code found. Please request a new code.' });
      return;
    }
    if (Date.now() > pending.expiresAt) {
      phoneOtpStore.delete(digits);
      res.status(400).json({ error: 'Verification code expired. Please request a new code.' });
      return;
    }
    if (pending.attempts >= 5) {
      phoneOtpStore.delete(digits);
      res.status(429).json({ error: 'Too many invalid attempts. Please request a new code.' });
      return;
    }

    const computed = Buffer.from(hashOtp(parsed.data.code, digits), 'hex');
    const expected = Buffer.from(pending.codeHash, 'hex');
    if (computed.length !== expected.length || !crypto.timingSafeEqual(computed, expected)) {
      pending.attempts += 1;
      res.status(401).json({ error: 'Invalid verification code. Please check and try again.' });
      return;
    }

    phoneOtpStore.delete(digits);

    const state = loadStore();
    let user = state.users.find((u) => {
      const uDigits = normalizePhoneDigits(u.phone || '');
      return uDigits.length >= 10 && (uDigits === digits || uDigits.endsWith(digits.slice(-10)) || digits.endsWith(uDigits.slice(-10)));
    });
    const now = new Date().toISOString();

    if (user) {
      if (user.accountStatus === 'suspended') {
        res.status(403).json({ error: 'This account has been suspended by an administrator.' });
        return;
      }
      if (portalRole === 'admin' && user.role !== 'admin') {
        res.status(403).json({ error: 'Access denied. This phone number is not authorized for administrator access.' });
        return;
      }
      if (portalRole === 'student' && user.role === 'admin') {
        res.status(403).json({ error: 'Please use the Administrator Portal to sign in with an admin account.' });
        return;
      }
    } else {
      if (portalRole === 'admin') {
        if (intent !== 'register') {
          res.status(403).json({ error: 'Access denied. This phone number is not registered as an administrator.' });
          return;
        }
        if (!checkAdminInviteCode(parsed.data.inviteCode)) {
          res.status(403).json({ error: 'Invalid administrator authorization code.' });
          return;
        }
        const randomPw = hashPassword(crypto.randomBytes(24).toString('hex'));
        const suffix = digits.slice(-4);
        user = {
          id: generateId('usr'),
          fullName: parsed.data.fullName?.trim() || `Administrator ${suffix}`,
          email: `admin.phone.${digits}@scholarsync.local`,
          studentId: `ADM-${new Date().getFullYear()}-${suffix}-${crypto.randomBytes(1).toString('hex').toUpperCase()}`,
          collegeName: 'Heritage Institute of Technology',
          department: 'Student Affairs',
          semester: 0,
          phone: parsed.data.phone.startsWith('+') ? parsed.data.phone : `+${digits}`,
          role: 'admin',
          accountStatus: 'active',
          emailVerified: true,
          notificationPrefs: {
            eventReminders: true,
            announcements: true,
            certificates: true,
            waitlistUpdates: true,
          },
          createdAt: now,
          updatedAt: now,
          passwordHash: randomPw.hash,
          passwordSalt: randomPw.salt,
        };
        state.users.push(user);
        appendAuditLog(
          state,
          user,
          'admin.register_phone',
          'user',
          user.id,
          `Administrator account created via phone OTP (${maskPhone(digits)}).`,
        );
        saveStore(state);
        setSessionCookie(res, user.id);
        res.status(201).json({ user: sanitizeUser(user) });
        return;
      }
      const randomPw = hashPassword(crypto.randomBytes(24).toString('hex'));
      const suffix = digits.slice(-4);
      user = {
        id: generateId('usr'),
        fullName: parsed.data.fullName?.trim() || `Student ${suffix}`,
        email: `phone.${digits}@scholarsync.local`,
        studentId: `PH-${new Date().getFullYear()}-${suffix}-${crypto.randomBytes(1).toString('hex').toUpperCase()}`,
        collegeName: 'Heritage Institute of Technology',
        department: 'Computer Science',
        semester: 1,
        phone: parsed.data.phone.startsWith('+') ? parsed.data.phone : `+${digits}`,
        role: 'student', // Always assigns student role on phone OTP sign-in.
        accountStatus: 'active',
        emailVerified: false,
        notificationPrefs: {
          eventReminders: true,
          announcements: true,
          certificates: true,
          waitlistUpdates: true,
        },
        createdAt: now,
        updatedAt: now,
        passwordHash: randomPw.hash,
        passwordSalt: randomPw.salt,
      };
      state.users.push(user);
      pushNotification(
        state,
        user.id,
        'Welcome to ScholarSync',
        'Signed in with your phone number. Please update your full name, email, USN, and department in Profile settings.',
        'announcement',
        '/student/profile',
      );
      saveStore(state);
    }

    setSessionCookie(res, user.id);
    res.json({ user: sanitizeUser(user) });
  });

  app.post('/api/auth/demo-student', (_req, res) => {
    const state = loadStore();
    const student = state.users.find((u) => u.id === 'usr_student_demo') || state.users.find((u) => u.role === 'student');
    if (!student) {
      res.status(404).json({ error: 'Demo student account unavailable.' });
      return;
    }
    if (student.accountStatus === 'suspended') {
      res.status(403).json({ error: 'Demo student account is currently suspended.' });
      return;
    }
    setSessionCookie(res, student.id);
    res.json({ user: sanitizeUser(student), demoMode: true });
  });

  app.post('/api/auth/demo-admin', (_req, res) => {
    const state = loadStore();
    const admin = state.users.find((u) => u.id === 'usr_admin_demo') || state.users.find((u) => u.role === 'admin');
    if (!admin) {
      res.status(404).json({ error: 'Demo admin account unavailable.' });
      return;
    }
    setSessionCookie(res, admin.id);
    res.json({ user: sanitizeUser(admin), demoMode: true });
  });

  app.post('/api/auth/logout', (_req, res) => {
    res.clearCookie(SESSION_COOKIE, { path: '/' });
    res.json({ ok: true });
  });

  app.post('/api/auth/forgot-password', (req, res) => {
    const schema = z.object({
      channel: z.enum(['email', 'phone']).optional(),
      email: z.string().trim().email('Enter a valid email address.').optional(),
      phone: z.string().trim().min(8).max(20).optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      sendZodError(res, parsed.error);
      return;
    }

    const channel = parsed.data.channel || (parsed.data.phone ? 'phone' : 'email');
    let resetKey = '';
    let maskedTarget = '';
    if (channel === 'phone') {
      const digits = normalizePhoneDigits(parsed.data.phone || '');
      if (digits.length < 10 || digits.length > 15) {
        res.status(400).json({ error: 'Enter a valid mobile phone number (10–15 digits).' });
        return;
      }
      resetKey = `phone:${digits}`;
      maskedTarget = maskPhone(digits);
    } else {
      if (!parsed.data.email) {
        res.status(400).json({ error: 'Enter a valid email address.' });
        return;
      }
      const lower = parsed.data.email.toLowerCase();
      resetKey = `email:${lower}`;
      maskedTarget = maskEmail(lower);
    }

    const now = Date.now();
    const existing = passwordResetOtps.get(resetKey);
    if (existing && now - existing.lastSentAt < 25_000) {
      const waitSec = Math.ceil((25_000 - (now - existing.lastSentAt)) / 1000);
      res.status(429).json({ error: `Please wait ${waitSec}s before requesting another reset code.` });
      return;
    }

    const code = String(crypto.randomInt(100000, 1000000));
    passwordResetOtps.set(resetKey, {
      codeHash: hashOtp(code, `reset:${resetKey}`),
      expiresAt: now + 10 * 60 * 1000,
      attempts: 0,
      lastSentAt: now,
    });

    // Always respond generically to avoid user enumeration while surfacing preview code cleanly.
    res.json({
      ok: true,
      channel,
      maskedTarget,
      expiresInSeconds: 600,
      message: `If an account matches ${maskedTarget}, a 6-digit password reset code has been prepared.`,
      // Preview mode only: no external SMTP/SMS gateway is connected in this environment.
      previewOtp: code,
    });
  });

  app.post('/api/auth/reset-password', (req, res) => {
    const schema = z.object({
      channel: z.enum(['email', 'phone']).optional(),
      email: z.string().trim().email('Enter a valid email address.').optional(),
      phone: z.string().trim().min(8).max(20).optional(),
      code: z.string().trim().regex(/^\d{6}$/, 'Enter the 6-digit verification code.'),
      newPassword: z.string().min(6, 'Password must be at least 6 characters.').max(100),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      sendZodError(res, parsed.error);
      return;
    }

    const channel = parsed.data.channel || (parsed.data.phone ? 'phone' : 'email');
    let resetKey = '';
    const phoneDigits = normalizePhoneDigits(parsed.data.phone || '');
    const lowerEmail = (parsed.data.email || '').toLowerCase();

    if (channel === 'phone') {
      if (phoneDigits.length < 10) {
        res.status(400).json({ error: 'Enter a valid mobile phone number.' });
        return;
      }
      resetKey = `phone:${phoneDigits}`;
    } else {
      if (!lowerEmail) {
        res.status(400).json({ error: 'Enter a valid email address.' });
        return;
      }
      resetKey = `email:${lowerEmail}`;
    }

    const pending = passwordResetOtps.get(resetKey);
    if (!pending) {
      res.status(400).json({ error: 'No active reset code found. Please request a new code first.' });
      return;
    }
    if (Date.now() > pending.expiresAt) {
      passwordResetOtps.delete(resetKey);
      res.status(400).json({ error: 'Reset code expired. Please request a new code.' });
      return;
    }
    if (pending.attempts >= 5) {
      passwordResetOtps.delete(resetKey);
      res.status(429).json({ error: 'Too many invalid attempts. Please request a new reset code.' });
      return;
    }

    const computed = Buffer.from(hashOtp(parsed.data.code, `reset:${resetKey}`), 'hex');
    const expected = Buffer.from(pending.codeHash, 'hex');
    if (computed.length !== expected.length || !crypto.timingSafeEqual(computed, expected)) {
      pending.attempts += 1;
      res.status(401).json({ error: 'Invalid 6-digit reset code. Please check and try again.' });
      return;
    }

    passwordResetOtps.delete(resetKey);

    const state = loadStore();
    const user =
      channel === 'phone'
        ? state.users.find((u) => {
            const uDigits = normalizePhoneDigits(u.phone || '');
            return (
              uDigits.length >= 10 &&
              (uDigits === phoneDigits ||
                uDigits.endsWith(phoneDigits.slice(-10)) ||
                phoneDigits.endsWith(uDigits.slice(-10)))
            );
          })
        : state.users.find((u) => u.email.toLowerCase() === lowerEmail);

    if (user && user.accountStatus !== 'suspended') {
      const pw = hashPassword(parsed.data.newPassword);
      user.passwordHash = pw.hash;
      user.passwordSalt = pw.salt;
      user.updatedAt = new Date().toISOString();
      saveStore(state);
    }
    res.json({ ok: true, message: 'Password updated successfully. You may sign in now.' });
  });

  app.post('/api/auth/verify-email', requireAuth, (_req, res) => {
    const user = res.locals.user as StoredUser;
    const state = loadStore();
    const target = state.users.find((u) => u.id === user.id);
    if (target) {
      target.emailVerified = true;
      target.updatedAt = new Date().toISOString();
      saveStore(state);
      res.json({ user: sanitizeUser(target) });
      return;
    }
    res.status(404).json({ error: 'Account not found.' });
  });

  app.post('/api/auth/change-password', requireAuth, (req, res) => {
    const schema = z.object({
      newPassword: z.string().min(6, 'New password must be at least 6 characters.').max(100),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      sendZodError(res, parsed.error);
      return;
    }
    const user = res.locals.user as StoredUser;
    const state = loadStore();
    const target = state.users.find((u) => u.id === user.id);
    if (!target) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }
    const pw = hashPassword(parsed.data.newPassword);
    target.passwordHash = pw.hash;
    target.passwordSalt = pw.salt;
    target.updatedAt = new Date().toISOString();
    saveStore(state);
    res.json({ message: 'Password updated successfully.' });
  });

  // ---------------------------------------------------------------------------
  // STUDENT APIs
  // ---------------------------------------------------------------------------
  app.get('/api/profile', requireAuth, (_req, res) => {
    const user = res.locals.user as StoredUser;
    res.json({ profile: sanitizeUser(user) });
  });

  app.patch('/api/profile', requireAuth, (req, res) => {
    const parsed = profileUpdateSchema.safeParse(req.body);
    if (!parsed.success) {
      sendZodError(res, parsed.error);
      return;
    }
    // Reject explicit attempts to tamper with privileged fields.
    if ('role' in (req.body || {}) || 'accountStatus' in (req.body || {})) {
      res.status(403).json({ error: 'Role and account status cannot be modified by users.' });
      return;
    }
    const user = res.locals.user as StoredUser;
    const state = loadStore();
    const target = state.users.find((u) => u.id === user.id);
    if (!target) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    if (parsed.data.fullName !== undefined) target.fullName = parsed.data.fullName;
    if (parsed.data.collegeName !== undefined) target.collegeName = parsed.data.collegeName;
    if (parsed.data.department !== undefined) target.department = parsed.data.department;
    if (parsed.data.semester !== undefined) target.semester = parsed.data.semester;
    if (parsed.data.phone !== undefined) target.phone = parsed.data.phone;
    if (parsed.data.notificationPrefs) target.notificationPrefs = parsed.data.notificationPrefs;
    target.updatedAt = new Date().toISOString();
    saveStore(state);
    res.json({ profile: sanitizeUser(target) });
  });

  app.get('/api/dashboard', requireAuth, (_req, res) => {
    const user = res.locals.user as StoredUser;
    const state = loadStore();
    const myRegs = state.registrations.filter((r) => r.userId === user.id);
    const activeRegs = myRegs.filter((r) => r.status === 'confirmed' || r.status === 'completed');
    const completedRegs = myRegs.filter((r) => r.status === 'completed');
    const myCerts = state.certificates.filter((c) => c.userId === user.id && c.status === 'issued');
    const myNotifs = state.notifications.filter((n) => n.userId === user.id);
    const unreadNotifications = myNotifs.filter((n) => !n.isRead).length;
    const myTasks = state.studyTasks.filter((t) => t.userId === user.id);

    const upcomingEvents = myRegs
      .filter((r) => r.status === 'confirmed')
      .map((r) => {
        const ev = state.events.find((e) => e.id === r.eventId);
        return ev ? { registration: r, event: enrichEvent(ev, state, true) } : null;
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x))
      .sort((a, b) => new Date(a.event.startAt).getTime() - new Date(b.event.startAt).getTime());

    const recommended = state.events
      .filter(
        (e) =>
          e.status === 'published' &&
          !myRegs.some((r) => r.eventId === e.id && r.status !== 'cancelled'),
      )
      .slice(0, 3)
      .map((e) => enrichEvent(e, state, false));

    const relevantAnnouncements = state.announcements
      .filter(
        (a) =>
          a.targetType === 'all' ||
          (a.targetType === 'department' && a.targetId === user.department) ||
          (a.targetType === 'event' && myRegs.some((r) => r.eventId === a.targetId && r.status !== 'cancelled')),
      )
      .slice(0, 4);

    // Real derived weekly activity (sessions + tasks completed across Mon-Sun)
    const weekdays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    const activityCounts = weekdays.map((day, idx) => {
      const taskCount = myTasks.filter((t) => {
        const d = new Date(t.updatedAt).getDay();
        const normalized = d === 0 ? 6 : d - 1;
        return normalized === idx;
      }).length;
      const regCount = myRegs.filter((r) => {
        const d = new Date(r.registeredAt).getDay();
        const normalized = d === 0 ? 6 : d - 1;
        return normalized === idx;
      }).length;
      return { day, count: taskCount + regCount, tasks: taskCount, registrations: regCount };
    });

    res.json({
      stats: {
        registeredEvents: activeRegs.length,
        completedEvents: completedRegs.length,
        certificatesEarned: myCerts.length,
        unreadNotifications,
        savedCount: state.savedEvents.filter((s) => s.userId === user.id).length,
        pendingTasks: myTasks.filter((t) => t.status !== 'completed').length,
      },
      upcomingEvents,
      recommendedEvents: recommended,
      announcements: relevantAnnouncements,
      weeklyActivity: activityCounts,
      upcomingDeadlines: myTasks
        .filter((t) => t.status !== 'completed')
        .sort((a, b) => new Date(a.deadline).getTime() - new Date(b.deadline).getTime())
        .slice(0, 4),
    });
  });

  app.post('/api/events/:id/register', requireAuth, (req, res) => {
    const user = res.locals.user as StoredUser;
    const state = loadStore();
    const event = state.events.find((e) => e.id === req.params.id);
    if (!event) {
      res.status(404).json({ error: 'Event not found.' });
      return;
    }
    if (event.status !== 'published') {
      res.status(400).json({ error: 'Registration is not open for this event.' });
      return;
    }
    if (new Date(event.registrationDeadline).getTime() < Date.now()) {
      res.status(400).json({ error: 'The registration deadline for this event has passed.' });
      return;
    }
    const existing = state.registrations.find(
      (r) => r.eventId === event.id && r.userId === user.id && r.status !== 'cancelled',
    );
    if (existing) {
      res.status(409).json({
        error:
          existing.status === 'waitlisted'
            ? 'You are already on the waitlist for this event.'
            : 'You are already registered for this event.',
      });
      return;
    }

    // Atomic check inside synchronous Node event loop turn before saving.
    const confirmedCount = state.registrations.filter(
      (r) => r.eventId === event.id && (r.status === 'confirmed' || r.status === 'completed'),
    ).length;

    let status: 'confirmed' | 'waitlisted' = 'confirmed';
    if (confirmedCount >= event.capacity) {
      if (!event.waitlistEnabled) {
        res.status(409).json({ error: 'This event has reached full capacity and waitlisting is disabled.' });
        return;
      }
      status = 'waitlisted';
    }

    const registration = {
      id: generateId('reg'),
      eventId: event.id,
      userId: user.id,
      registrationCode: generateCode('SS'),
      status,
      registeredAt: new Date().toISOString(),
    };
    state.registrations.unshift(registration);

    pushNotification(
      state,
      user.id,
      status === 'confirmed' ? 'Registration Confirmed' : 'Added to Waitlist',
      status === 'confirmed'
        ? `Your digital QR pass (${registration.registrationCode}) for "${event.title}" is ready.`
        : `All seats for "${event.title}" are filled. You are now waitlisted (${registration.registrationCode}).`,
      status === 'confirmed' ? 'registration' : 'waitlist',
      status === 'confirmed' ? `/student/registrations/${registration.id}/pass` : '/student/registrations',
    );

    saveStore(state);
    res.status(201).json({
      registration: { ...registration, event: enrichEvent(event, state, status === 'confirmed') },
      waitlisted: status === 'waitlisted',
    });
  });

  app.post('/api/events/:id/cancel', requireAuth, (req, res) => {
    const user = res.locals.user as StoredUser;
    const state = loadStore();
    const reg = state.registrations.find(
      (r) =>
        (r.eventId === req.params.id || r.id === req.params.id) &&
        r.userId === user.id &&
        (r.status === 'confirmed' || r.status === 'waitlisted'),
    );
    if (!reg) {
      res.status(404).json({ error: 'Active registration not found.' });
      return;
    }
    const event = state.events.find((e) => e.id === reg.eventId);
    const wasConfirmed = reg.status === 'confirmed';
    reg.status = 'cancelled';
    reg.cancelledAt = new Date().toISOString();
    reg.cancellationReason = String(req.body?.reason || 'Cancelled by student').slice(0, 300);

    pushNotification(
      state,
      user.id,
      'Registration Cancelled',
      `Your registration for "${event?.title || 'event'}" has been cancelled.`,
      'cancellation',
      '/student/registrations',
    );

    // Promote oldest eligible waitlisted student if a confirmed seat opened up.
    let promotedStudentName: string | null = null;
    if (wasConfirmed && event && event.waitlistEnabled && event.status === 'published') {
      const nextWaitlisted = state.registrations
        .filter((r) => r.eventId === event.id && r.status === 'waitlisted')
        .sort((a, b) => new Date(a.registeredAt).getTime() - new Date(b.registeredAt).getTime())[0];
      if (nextWaitlisted) {
        nextWaitlisted.status = 'confirmed';
        const promotedUser = state.users.find((u) => u.id === nextWaitlisted.userId);
        promotedStudentName = promotedUser?.fullName || null;
        pushNotification(
          state,
          nextWaitlisted.userId,
          'Seat Available — Registration Confirmed',
          `A seat opened up for "${event.title}". Your registration (${nextWaitlisted.registrationCode}) is now confirmed!`,
          'waitlist',
          `/student/registrations/${nextWaitlisted.id}/pass`,
        );
      }
    }

    saveStore(state);
    res.json({ registration: reg, promotedStudentName });
  });

  app.get('/api/registrations', requireAuth, (_req, res) => {
    const user = res.locals.user as StoredUser;
    const state = loadStore();
    const list = state.registrations
      .filter((r) => r.userId === user.id)
      .map((r) => {
        const ev = state.events.find((e) => e.id === r.eventId);
        const att = state.attendance.find((a) => a.registrationId === r.id) || null;
        const cert = state.certificates.find((c) => c.registrationId === r.id && c.status === 'issued') || null;
        return {
          ...r,
          event: ev ? enrichEvent(ev, state, r.status === 'confirmed' || r.status === 'completed') : undefined,
          attendance: att,
          certificate: cert,
        };
      })
      .sort((a, b) => new Date(b.registeredAt).getTime() - new Date(a.registeredAt).getTime());

    res.json({ registrations: list });
  });

  app.get('/api/registrations/:id/pass', requireAuth, (req, res) => {
    const user = res.locals.user as StoredUser;
    const state = loadStore();
    const reg = state.registrations.find((r) => r.id === req.params.id);
    if (!reg) {
      res.status(404).json({ error: 'Registration pass not found.' });
      return;
    }
    if (reg.userId !== user.id && user.role !== 'admin') {
      res.status(403).json({ error: 'You are not authorized to view this digital pass.' });
      return;
    }
    const ev = state.events.find((e) => e.id === reg.eventId);
    const student = state.users.find((u) => u.id === reg.userId);
    const att = state.attendance.find((a) => a.registrationId === reg.id) || null;
    res.json({
      pass: {
        ...reg,
        event: ev ? enrichEvent(ev, state, reg.status === 'confirmed' || reg.status === 'completed') : undefined,
        student: student
          ? {
              id: student.id,
              fullName: student.fullName,
              email: student.email,
              studentId: student.studentId,
              department: student.department,
              semester: student.semester,
            }
          : undefined,
        attendance: att,
      },
    });
  });

  app.get('/api/saved-events', requireAuth, (_req, res) => {
    const user = res.locals.user as StoredUser;
    const state = loadStore();
    const items = state.savedEvents
      .filter((s) => s.userId === user.id)
      .map((s) => {
        const ev = state.events.find((e) => e.id === s.eventId);
        return ev ? { id: s.id, eventId: s.eventId, createdAt: s.createdAt, event: enrichEvent(ev, state, false) } : null;
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x));
    res.json({ savedEvents: items });
  });

  app.post('/api/saved-events', requireAuth, (req, res) => {
    const user = res.locals.user as StoredUser;
    const eventId = String(req.body?.eventId || '').trim();
    const state = loadStore();
    const ev = state.events.find((e) => e.id === eventId);
    if (!ev) {
      res.status(404).json({ error: 'Event not found.' });
      return;
    }
    const existing = state.savedEvents.find((s) => s.userId === user.id && s.eventId === eventId);
    if (existing) {
      res.json({ savedEvent: existing });
      return;
    }
    const record = { id: generateId('sav'), userId: user.id, eventId, createdAt: new Date().toISOString() };
    state.savedEvents.unshift(record);
    saveStore(state);
    res.status(201).json({ savedEvent: record });
  });

  app.delete('/api/saved-events/:id', requireAuth, (req, res) => {
    const user = res.locals.user as StoredUser;
    const state = loadStore();
    const before = state.savedEvents.length;
    state.savedEvents = state.savedEvents.filter(
      (s) => !(s.userId === user.id && (s.id === req.params.id || s.eventId === req.params.id)),
    );
    if (state.savedEvents.length === before) {
      res.status(404).json({ error: 'Saved event not found.' });
      return;
    }
    saveStore(state);
    res.json({ ok: true });
  });

  app.get('/api/study-tasks', requireAuth, (_req, res) => {
    const user = res.locals.user as StoredUser;
    const state = loadStore();
    const tasks = state.studyTasks
      .filter((t) => t.userId === user.id)
      .map((t) => ({
        ...t,
        eventTitle: t.eventId ? state.events.find((e) => e.id === t.eventId)?.title : undefined,
      }))
      .sort((a, b) => new Date(a.deadline).getTime() - new Date(b.deadline).getTime());
    res.json({ tasks });
  });

  app.post('/api/study-tasks', requireAuth, (req, res) => {
    const parsed = taskSchema.safeParse(req.body);
    if (!parsed.success) {
      sendZodError(res, parsed.error);
      return;
    }
    const user = res.locals.user as StoredUser;
    const state = loadStore();
    const now = new Date().toISOString();
    const linkedEvent = parsed.data.eventId ? state.events.find((e) => e.id === parsed.data.eventId) : undefined;
    const task = {
      id: generateId('tsk'),
      userId: user.id,
      eventId: linkedEvent?.id,
      eventTitle: linkedEvent?.title,
      title: parsed.data.title,
      description: parsed.data.description || '',
      deadline: parsed.data.deadline,
      priority: parsed.data.priority,
      status: 'pending' as const,
      createdAt: now,
      updatedAt: now,
    };
    state.studyTasks.unshift(task);
    saveStore(state);
    res.status(201).json({ task });
  });

  app.patch('/api/study-tasks/:id', requireAuth, (req, res) => {
    const user = res.locals.user as StoredUser;
    const state = loadStore();
    const task = state.studyTasks.find((t) => t.id === req.params.id && t.userId === user.id);
    if (!task) {
      res.status(404).json({ error: 'Event prep task not found.' });
      return;
    }
    const patchSchema = z.object({
      title: z.string().trim().min(2).max(140).optional(),
      description: z.string().trim().max(500).optional(),
      deadline: z.string().optional(),
      priority: z.enum(['high', 'medium', 'low']).optional(),
      status: z.enum(['pending', 'in_progress', 'completed']).optional(),
      eventId: z.string().optional().nullable(),
    });
    const parsed = patchSchema.safeParse(req.body);
    if (!parsed.success) {
      sendZodError(res, parsed.error);
      return;
    }
    if (parsed.data.title !== undefined) task.title = parsed.data.title;
    if (parsed.data.description !== undefined) task.description = parsed.data.description;
    if (parsed.data.deadline !== undefined) task.deadline = parsed.data.deadline;
    if (parsed.data.priority !== undefined) task.priority = parsed.data.priority;
    if (parsed.data.status !== undefined) task.status = parsed.data.status;
    if (parsed.data.eventId !== undefined) {
      task.eventId = parsed.data.eventId || undefined;
      task.eventTitle = task.eventId ? state.events.find((e) => e.id === task.eventId)?.title : undefined;
    }
    task.updatedAt = new Date().toISOString();
    saveStore(state);
    res.json({ task });
  });

  app.delete('/api/study-tasks/:id', requireAuth, (req, res) => {
    const user = res.locals.user as StoredUser;
    const state = loadStore();
    const before = state.studyTasks.length;
    state.studyTasks = state.studyTasks.filter((t) => !(t.id === req.params.id && t.userId === user.id));
    if (state.studyTasks.length === before) {
      res.status(404).json({ error: 'Event prep task not found.' });
      return;
    }
    saveStore(state);
    res.json({ ok: true });
  });

  app.get('/api/certificates', requireAuth, (_req, res) => {
    const user = res.locals.user as StoredUser;
    const state = loadStore();
    const certs = state.certificates
      .filter((c) => c.userId === user.id)
      .sort((a, b) => new Date(b.issuedAt).getTime() - new Date(a.issuedAt).getTime());
    res.json({ certificates: certs });
  });

  app.get('/api/notifications', requireAuth, (_req, res) => {
    const user = res.locals.user as StoredUser;
    const state = loadStore();
    const items = state.notifications
      .filter((n) => n.userId === user.id)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    res.json({ notifications: items, unreadCount: items.filter((n) => !n.isRead).length });
  });

  app.patch('/api/notifications/:id/read', requireAuth, (req, res) => {
    const user = res.locals.user as StoredUser;
    const state = loadStore();
    const item = state.notifications.find((n) => n.id === req.params.id && n.userId === user.id);
    if (!item) {
      res.status(404).json({ error: 'Notification not found.' });
      return;
    }
    item.isRead = true;
    saveStore(state);
    res.json({ notification: item });
  });

  app.post('/api/notifications/read-all', requireAuth, (_req, res) => {
    const user = res.locals.user as StoredUser;
    const state = loadStore();
    for (const n of state.notifications) {
      if (n.userId === user.id) n.isRead = true;
    }
    saveStore(state);
    res.json({ ok: true });
  });

  // ---------------------------------------------------------------------------
  // ADMINISTRATOR APIs
  // ---------------------------------------------------------------------------
  app.get('/api/admin/dashboard', requireAdmin, (_req, res) => {
    const state = loadStore();
    const stats = computeStats();

    // Category distribution
    const categoryCounts = state.categories
      .map((c) => ({
        name: c.name,
        count: state.events.filter((e) => e.categoryId === c.id).length,
      }))
      .filter((x) => x.count > 0);

    // Registration trend across last 4 months + current month
    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const now = new Date();
    const trend = [];
    for (let i = 4; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const count = state.registrations.filter((r) => {
        const rd = new Date(r.registeredAt);
        return rd.getFullYear() === d.getFullYear() && rd.getMonth() === d.getMonth();
      }).length;
      trend.push({
        month: monthNames[d.getMonth()],
        registrations: count,
      });
    }

    // Department participation
    const deptMap = new Map<string, number>();
    for (const reg of state.registrations) {
      if (reg.status === 'cancelled') continue;
      const stu = state.users.find((u) => u.id === reg.userId);
      const dept = stu?.department || 'Other';
      deptMap.set(dept, (deptMap.get(dept) || 0) + 1);
    }
    const departmentBreakdown = Array.from(deptMap.entries()).map(([department, count]) => ({ department, count }));

    res.json({
      stats: {
        ...stats,
        upcomingEvents: state.events.filter((e) => e.status === 'published' && new Date(e.startAt) > now).length,
        draftEvents: state.events.filter((e) => e.status === 'draft').length,
        totalCheckIns: state.attendance.length,
      },
      categoryDistribution: categoryCounts,
      registrationTrend: trend,
      departmentBreakdown,
      recentAuditLogs: state.auditLogs.slice(0, 6),
    });
  });

  app.get('/api/admin/events', requireAdmin, (_req, res) => {
    const state = loadStore();
    const events = state.events
      .map((e) => enrichEvent(e, state, true))
      .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
    res.json({ events });
  });

  app.post('/api/admin/events', requireAdmin, (req, res) => {
    const parsed = eventPayloadSchema.safeParse(req.body);
    if (!parsed.success) {
      sendZodError(res, parsed.error);
      return;
    }
    const data = parsed.data;
    if (new Date(data.endAt).getTime() <= new Date(data.startAt).getTime()) {
      res.status(400).json({ error: 'End time must be after the start time.' });
      return;
    }
    if (new Date(data.registrationDeadline).getTime() > new Date(data.endAt).getTime()) {
      res.status(400).json({ error: 'Registration deadline cannot be after the event ends.' });
      return;
    }
    if (data.isPaid && data.priceInr <= 0) {
      res.status(400).json({ error: 'Paid events must specify a price greater than ₹0.' });
      return;
    }

    const admin = res.locals.user as StoredUser;
    const state = loadStore();
    const now = new Date().toISOString();
    const newEvent: AcademicEvent = {
      id: generateId('evt'),
      title: data.title,
      slug: `${slugify(data.title)}-${Math.floor(100 + Math.random() * 899)}`,
      categoryId: data.categoryId,
      department: data.department,
      organizer: data.organizer,
      description: data.description,
      objectives: data.objectives,
      speakers: data.speakers,
      agenda: data.agenda,
      coverImageUrl: data.coverImageUrl || '',
      coverVariant: data.coverImageUrl ? 'photo' : 'editorial',
      startAt: data.startAt,
      endAt: data.endAt,
      registrationDeadline: data.registrationDeadline,
      venue: data.venue,
      eventMode: data.eventMode,
      meetingLink: data.meetingLink || undefined,
      capacity: data.capacity,
      eligibility: data.eligibility || 'Open to all enrolled students.',
      isPaid: data.isPaid,
      priceInr: data.isPaid ? data.priceInr : 0,
      status: data.status,
      waitlistEnabled: data.waitlistEnabled,
      certificateEnabled: data.certificateEnabled,
      cancellationPolicy: data.cancellationPolicy,
      featured: data.featured,
      isDemoData: false,
      createdBy: admin.id,
      createdAt: now,
      updatedAt: now,
    };

    state.events.unshift(newEvent);
    appendAuditLog(
      state,
      admin,
      data.status === 'published' ? 'event.created_and_published' : 'event.created',
      'event',
      newEvent.id,
      `Created event "${newEvent.title}" (${newEvent.status}, capacity ${newEvent.capacity}).`,
    );
    saveStore(state);
    res.status(201).json({ event: enrichEvent(newEvent, state, true) });
  });

  app.patch('/api/admin/events/:id', requireAdmin, (req, res) => {
    const admin = res.locals.user as StoredUser;
    const state = loadStore();
    const ev = state.events.find((e) => e.id === req.params.id);
    if (!ev) {
      res.status(404).json({ error: 'Event not found.' });
      return;
    }
    const parsed = eventPayloadSchema.partial().safeParse(req.body);
    if (!parsed.success) {
      sendZodError(res, parsed.error);
      return;
    }
    const prevStart = ev.startAt;
    Object.assign(ev, parsed.data, {
      coverVariant: parsed.data.coverImageUrl !== undefined
        ? parsed.data.coverImageUrl ? 'photo' : 'editorial'
        : ev.coverVariant,
      priceInr: parsed.data.isPaid === false ? 0 : parsed.data.priceInr ?? ev.priceInr,
      updatedAt: new Date().toISOString(),
    });
    if (parsed.data.startAt && parsed.data.startAt !== prevStart) {
      const participants = state.registrations.filter(
        (r) => r.eventId === ev.id && r.status !== 'cancelled',
      );
      for (const r of participants) {
        pushNotification(
          state,
          r.userId,
          'Event Rescheduled',
          `"${ev.title}" has been rescheduled. Please review the updated date and time.`,
          'rescheduled',
          `/student/events/${ev.id}`,
        );
      }
    }
    appendAuditLog(state, admin, 'event.updated', 'event', ev.id, `Updated event "${ev.title}".`);
    saveStore(state);
    res.json({ event: enrichEvent(ev, state, true) });
  });

  const handleLifecycleChange = (status: EventStatus, action: string, verb: string) =>
    (req: Request, res: Response) => {
      const admin = res.locals.user as StoredUser;
      const state = loadStore();
      const ev = state.events.find((e) => e.id === req.params.id);
      if (!ev) {
        res.status(404).json({ error: 'Event not found.' });
        return;
      }
      ev.status = status;
      ev.updatedAt = new Date().toISOString();
      if (status === 'cancelled' || status === 'completed') {
        const affected = state.registrations.filter(
          (r) => r.eventId === ev.id && (r.status === 'confirmed' || r.status === 'waitlisted'),
        );
        for (const r of affected) {
          if (status === 'cancelled') {
            r.status = 'cancelled';
            r.cancelledAt = new Date().toISOString();
            r.cancellationReason = String(req.body?.reason || 'Event cancelled by administrator');
            pushNotification(
              state,
              r.userId,
              'Event Cancelled',
              `"${ev.title}" has been cancelled. ${r.cancellationReason}`,
              'cancellation',
              '/student/registrations',
            );
          } else if (status === 'completed' && r.status === 'confirmed') {
            r.status = 'completed';
          }
        }
      }
      appendAuditLog(state, admin, action, 'event', ev.id, `${verb} event "${ev.title}".`);
      saveStore(state);
      res.json({ event: enrichEvent(ev, state, true) });
    };

  app.post('/api/admin/events/:id/publish', requireAdmin, handleLifecycleChange('published', 'event.published', 'Published'));
  app.post('/api/admin/events/:id/cancel', requireAdmin, handleLifecycleChange('cancelled', 'event.cancelled', 'Cancelled'));
  app.post('/api/admin/events/:id/complete', requireAdmin, handleLifecycleChange('completed', 'event.completed', 'Completed'));
  app.post('/api/admin/events/:id/archive', requireAdmin, handleLifecycleChange('archived', 'event.archived', 'Archived'));

  app.get('/api/admin/students', requireAdmin, (req, res) => {
    const state = loadStore();
    const search = String(req.query.search || '').trim().toLowerCase();
    const department = String(req.query.department || '').trim();
    const semester = String(req.query.semester || '').trim();

    let students = state.users.filter((u) => u.role === 'student');
    if (search) {
      students = students.filter(
        (u) =>
          u.fullName.toLowerCase().includes(search) ||
          u.email.toLowerCase().includes(search) ||
          u.studentId.toLowerCase().includes(search),
      );
    }
    if (department && department !== 'all') {
      students = students.filter((u) => u.department === department);
    }
    if (semester && semester !== 'all') {
      students = students.filter((u) => String(u.semester) === semester);
    }

    const enriched = students.map((u) => {
      const regs = state.registrations.filter((r) => r.userId === u.id);
      const attended = state.attendance.filter((a) => regs.some((r) => r.id === a.registrationId)).length;
      const certs = state.certificates.filter((c) => c.userId === u.id && c.status === 'issued').length;
      return {
        ...sanitizeUser(u),
        registrationCount: regs.filter((r) => r.status !== 'cancelled').length,
        attendedCount: attended,
        certificatesCount: certs,
      };
    });

    res.json({ students: enriched });
  });

  app.patch('/api/admin/students/:id/status', requireAdmin, (req, res) => {
    const schema = z.object({ accountStatus: z.enum(['active', 'suspended']) });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      sendZodError(res, parsed.error);
      return;
    }
    const admin = res.locals.user as StoredUser;
    const state = loadStore();
    const target = state.users.find((u) => u.id === req.params.id && u.role === 'student');
    if (!target) {
      res.status(404).json({ error: 'Student account not found.' });
      return;
    }
    target.accountStatus = parsed.data.accountStatus;
    target.updatedAt = new Date().toISOString();
    appendAuditLog(
      state,
      admin,
      parsed.data.accountStatus === 'suspended' ? 'student.suspended' : 'student.reactivated',
      'user',
      target.id,
      `${parsed.data.accountStatus === 'suspended' ? 'Suspended' : 'Reactivated'} student account ${target.fullName} (${target.studentId}).`,
    );
    saveStore(state);
    res.json({ student: sanitizeUser(target) });
  });

  app.get('/api/admin/registrations', requireAdmin, (req, res) => {
    const state = loadStore();
    const eventId = String(req.query.eventId || '').trim();
    const status = String(req.query.status || '').trim();
    const search = String(req.query.search || '').trim().toLowerCase();

    let list = state.registrations;
    if (eventId && eventId !== 'all') list = list.filter((r) => r.eventId === eventId);
    if (status && status !== 'all') list = list.filter((r) => r.status === status);

    let enriched = list.map((r) => {
      const ev = state.events.find((e) => e.id === r.eventId);
      const stu = state.users.find((u) => u.id === r.userId);
      const att = state.attendance.find((a) => a.registrationId === r.id) || null;
      const cert = state.certificates.find((c) => c.registrationId === r.id) || null;
      return {
        ...r,
        event: ev ? enrichEvent(ev, state, true) : undefined,
        student: stu
          ? {
              id: stu.id,
              fullName: stu.fullName,
              email: stu.email,
              studentId: stu.studentId,
              department: stu.department,
              semester: stu.semester,
            }
          : undefined,
        attendance: att,
        certificate: cert,
      };
    });

    if (search) {
      enriched = enriched.filter(
        (r) =>
          r.registrationCode.toLowerCase().includes(search) ||
          r.student?.fullName.toLowerCase().includes(search) ||
          r.student?.studentId.toLowerCase().includes(search) ||
          r.event?.title.toLowerCase().includes(search),
      );
    }

    enriched.sort((a, b) => new Date(b.registeredAt).getTime() - new Date(a.registeredAt).getTime());
    res.json({ registrations: enriched });
  });

  app.post('/api/admin/registrations/:id/cancel', requireAdmin, (req, res) => {
    const admin = res.locals.user as StoredUser;
    const state = loadStore();
    const reg = state.registrations.find((r) => r.id === req.params.id);
    if (!reg) {
      res.status(404).json({ error: 'Registration not found.' });
      return;
    }
    const reason = String(req.body?.reason || 'Cancelled by administrator').trim();
    reg.status = 'cancelled';
    reg.cancelledAt = new Date().toISOString();
    reg.cancellationReason = reason;
    const ev = state.events.find((e) => e.id === reg.eventId);
    pushNotification(
      state,
      reg.userId,
      'Registration Cancelled by Admin',
      `Your registration (${reg.registrationCode}) for "${ev?.title || 'event'}" was cancelled. Reason: ${reason}`,
      'cancellation',
      '/student/registrations',
    );
    appendAuditLog(state, admin, 'registration.cancelled', 'registration', reg.id, `Cancelled ${reg.registrationCode}. Reason: ${reason}`);
    saveStore(state);
    res.json({ registration: reg });
  });

  app.post('/api/admin/registrations/:id/promote', requireAdmin, (req, res) => {
    const admin = res.locals.user as StoredUser;
    const state = loadStore();
    const reg = state.registrations.find((r) => r.id === req.params.id && r.status === 'waitlisted');
    if (!reg) {
      res.status(404).json({ error: 'Waitlisted registration not found.' });
      return;
    }
    reg.status = 'confirmed';
    const ev = state.events.find((e) => e.id === reg.eventId);
    pushNotification(
      state,
      reg.userId,
      'Waitlist Promoted — Seat Confirmed',
      `You have been promoted from the waitlist for "${ev?.title || 'event'}". Your QR pass (${reg.registrationCode}) is ready.`,
      'waitlist',
      `/student/registrations/${reg.id}/pass`,
    );
    appendAuditLog(state, admin, 'registration.promoted', 'registration', reg.id, `Promoted ${reg.registrationCode} from waitlist.`);
    saveStore(state);
    res.json({ registration: reg });
  });

  app.get('/api/admin/attendance', requireAdmin, (req, res) => {
    const state = loadStore();
    const eventId = String(req.query.eventId || '').trim();
    const list = state.attendance
      .filter((a) => !eventId || eventId === 'all' || a.eventId === eventId)
      .map((a) => {
        const reg = state.registrations.find((r) => r.id === a.registrationId);
        const ev = state.events.find((e) => e.id === a.eventId);
        const stu = reg ? state.users.find((u) => u.id === reg.userId) : undefined;
        return {
          ...a,
          registrationCode: reg?.registrationCode,
          eventTitle: ev?.title,
          studentName: stu?.fullName,
          studentId: stu?.studentId,
          department: stu?.department,
        };
      })
      .sort((a, b) => new Date(b.checkedInAt).getTime() - new Date(a.checkedInAt).getTime());

    res.json({ attendance: list });
  });

  app.post('/api/admin/attendance/check-in', requireAdmin, (req, res) => {
    const schema = z.object({
      eventId: z.string().min(1, 'Select an event first.'),
      registrationCode: z.string().trim().min(3, 'Enter or scan a registration code.'),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      sendZodError(res, parsed.error);
      return;
    }
    const admin = res.locals.user as StoredUser;
    const state = loadStore();
    const code = parsed.data.registrationCode.toUpperCase();
    const reg = state.registrations.find((r) => r.registrationCode.toUpperCase() === code);
    if (!reg) {
      res.status(404).json({ status: 'invalid', error: `Invalid pass: "${code}" does not match any registration.` });
      return;
    }
    if (reg.eventId !== parsed.data.eventId) {
      const actualEv = state.events.find((e) => e.id === reg.eventId);
      res.status(400).json({
        status: 'wrong_event',
        error: `This pass belongs to "${actualEv?.title || 'another event'}", not the selected event.`,
      });
      return;
    }
    if (reg.status === 'cancelled' || reg.status === 'waitlisted') {
      res.status(400).json({
        status: 'inactive',
        error: `Cannot check in: registration status is "${reg.status}".`,
      });
      return;
    }
    const existing = state.attendance.find((a) => a.registrationId === reg.id);
    if (existing) {
      const stu = state.users.find((u) => u.id === reg.userId);
      res.status(409).json({
        status: 'duplicate',
        error: `Attendance already recorded for ${stu?.fullName || code} at ${new Date(existing.checkedInAt).toLocaleTimeString()}.`,
        attendance: existing,
      });
      return;
    }
    const student = state.users.find((u) => u.id === reg.userId);
    const ev = state.events.find((e) => e.id === reg.eventId);
    const record = {
      id: generateId('att'),
      registrationId: reg.id,
      eventId: reg.eventId,
      checkedInAt: new Date().toISOString(),
      checkedInBy: admin.id,
      checkedInByName: admin.fullName,
      attendanceStatus: 'present' as const,
    };
    state.attendance.unshift(record);
    appendAuditLog(
      state,
      admin,
      'attendance.checked_in',
      'attendance',
      record.id,
      `Checked in ${student?.fullName || 'student'} (${reg.registrationCode}) for "${ev?.title || 'event'}".`,
    );
    saveStore(state);
    res.status(201).json({
      status: 'success',
      attendance: record,
      student: student ? { fullName: student.fullName, studentId: student.studentId, department: student.department } : null,
      registrationCode: reg.registrationCode,
    });
  });

  app.get('/api/admin/certificates', requireAdmin, (req, res) => {
    const state = loadStore();
    const eventId = String(req.query.eventId || '').trim();
    const issued = state.certificates
      .filter((c) => !eventId || eventId === 'all' || c.eventId === eventId)
      .sort((a, b) => new Date(b.issuedAt).getTime() - new Date(a.issuedAt).getTime());

    // Eligible attendees (attendance recorded, certificateEnabled, not yet issued active cert)
    const eligible = state.attendance
      .filter((a) => !eventId || eventId === 'all' || a.eventId === eventId)
      .map((a) => {
        const reg = state.registrations.find((r) => r.id === a.registrationId);
        const ev = state.events.find((e) => e.id === a.eventId);
        const stu = reg ? state.users.find((u) => u.id === reg.userId) : undefined;
        const cert = reg ? state.certificates.find((c) => c.registrationId === reg.id && c.status === 'issued') : undefined;
        if (!reg || !ev || !stu || !ev.certificateEnabled) return null;
        return {
          registrationId: reg.id,
          registrationCode: reg.registrationCode,
          eventId: ev.id,
          eventTitle: ev.title,
          studentId: stu.studentId,
          studentName: stu.fullName,
          department: stu.department,
          checkedInAt: a.checkedInAt,
          alreadyIssued: Boolean(cert),
          certificateCode: cert?.certificateCode,
        };
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x));

    res.json({ certificates: issued, eligible });
  });

  app.post('/api/admin/certificates/issue', requireAdmin, (req, res) => {
    const schema = z.object({
      registrationIds: z.array(z.string().min(1)).min(1, 'Select at least one eligible attendee.'),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      sendZodError(res, parsed.error);
      return;
    }
    const admin = res.locals.user as StoredUser;
    const state = loadStore();
    const created = [];
    const skipped = [];

    for (const regId of parsed.data.registrationIds) {
      const reg = state.registrations.find((r) => r.id === regId);
      if (!reg) {
        skipped.push({ regId, reason: 'Registration not found' });
        continue;
      }
      const ev = state.events.find((e) => e.id === reg.eventId);
      const stu = state.users.find((u) => u.id === reg.userId);
      const att = state.attendance.find((a) => a.registrationId === reg.id);
      if (!att) {
        skipped.push({ regId, reason: 'Attendance has not been verified' });
        continue;
      }
      if (!ev || !ev.certificateEnabled || !stu) {
        skipped.push({ regId, reason: 'Event does not issue certificates' });
        continue;
      }
      const existing = state.certificates.find((c) => c.registrationId === reg.id && c.status === 'issued');
      if (existing) {
        skipped.push({ regId, reason: 'Certificate already issued' });
        continue;
      }
      const cert = {
        id: generateId('cert'),
        registrationId: reg.id,
        eventId: ev.id,
        userId: stu.id,
        certificateCode: generateCode('CERT-SS'),
        studentName: stu.fullName,
        studentId: stu.studentId,
        eventTitle: ev.title,
        organizer: ev.organizer,
        completionDate: ev.endAt,
        issuedAt: new Date().toISOString(),
        issuedBy: admin.id,
        issuedByName: admin.fullName,
        status: 'issued' as const,
      };
      state.certificates.unshift(cert);
      created.push(cert);
      pushNotification(
        state,
        stu.id,
        'Certificate Available',
        `Your completion certificate for "${ev.title}" (${cert.certificateCode}) is ready to download.`,
        'certificate',
        '/student/certificates',
      );
      appendAuditLog(
        state,
        admin,
        'certificate.issued',
        'certificate',
        cert.id,
        `Issued certificate ${cert.certificateCode} to ${stu.fullName} for "${ev.title}".`,
      );
    }

    saveStore(state);
    res.status(created.length > 0 ? 201 : 400).json({ issued: created, skipped });
  });

  app.post('/api/admin/certificates/:id/revoke', requireAdmin, (req, res) => {
    const admin = res.locals.user as StoredUser;
    const state = loadStore();
    const cert = state.certificates.find((c) => c.id === req.params.id);
    if (!cert) {
      res.status(404).json({ error: 'Certificate not found.' });
      return;
    }
    const reason = String(req.body?.reason || 'Revoked by administrator').trim();
    cert.status = 'revoked';
    cert.revokedReason = reason;
    appendAuditLog(
      state,
      admin,
      'certificate.revoked',
      'certificate',
      cert.id,
      `Revoked certificate ${cert.certificateCode}. Reason: ${reason}`,
    );
    saveStore(state);
    res.json({ certificate: cert });
  });

  app.get('/api/admin/announcements', requireAdmin, (_req, res) => {
    const state = loadStore();
    res.json({ announcements: state.announcements });
  });

  app.post('/api/admin/announcements', requireAdmin, (req, res) => {
    const schema = z.object({
      title: z.string().trim().min(3, 'Title is required.').max(140),
      content: z.string().trim().min(10, 'Announcement content is required.').max(1500),
      targetType: z.enum(['all', 'department', 'event']),
      targetId: z.string().optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      sendZodError(res, parsed.error);
      return;
    }
    const admin = res.locals.user as StoredUser;
    const state = loadStore();
    let targetLabel = 'All Students';
    let recipients: StoredUser[] = [];

    if (parsed.data.targetType === 'all') {
      recipients = state.users.filter((u) => u.role === 'student');
    } else if (parsed.data.targetType === 'department') {
      targetLabel = `${parsed.data.targetId || 'Department'} Dept.`;
      recipients = state.users.filter((u) => u.role === 'student' && u.department === parsed.data.targetId);
    } else if (parsed.data.targetType === 'event') {
      const ev = state.events.find((e) => e.id === parsed.data.targetId);
      targetLabel = ev?.title || 'Event Participants';
      const userIds = new Set(
        state.registrations.filter((r) => r.eventId === parsed.data.targetId && r.status !== 'cancelled').map((r) => r.userId),
      );
      recipients = state.users.filter((u) => userIds.has(u.id));
    }

    const item = {
      id: generateId('ann'),
      title: parsed.data.title,
      content: parsed.data.content,
      targetType: parsed.data.targetType,
      targetId: parsed.data.targetId,
      targetLabel,
      createdBy: admin.id,
      createdByName: admin.fullName,
      createdAt: new Date().toISOString(),
    };
    state.announcements.unshift(item);

    for (const r of recipients) {
      pushNotification(state, r.id, item.title, item.content, 'announcement', '/student/notifications');
    }
    appendAuditLog(
      state,
      admin,
      'announcement.created',
      'announcement',
      item.id,
      `Published announcement "${item.title}" to ${targetLabel} (${recipients.length} recipients).`,
    );
    saveStore(state);
    res.status(201).json({ announcement: item, recipientCount: recipients.length });
  });

  app.get('/api/admin/reports', requireAdmin, (_req, res) => {
    const state = loadStore();
    const stats = computeStats();

    const eventSummary = state.events.map((ev) => {
      const regs = state.registrations.filter((r) => r.eventId === ev.id && r.status !== 'cancelled');
      const confirmed = regs.filter((r) => r.status === 'confirmed' || r.status === 'completed').length;
      const waitlisted = regs.filter((r) => r.status === 'waitlisted').length;
      const attended = state.attendance.filter((a) => a.eventId === ev.id).length;
      const certs = state.certificates.filter((c) => c.eventId === ev.id && c.status === 'issued').length;
      const cat = state.categories.find((c) => c.id === ev.categoryId);
      return {
        id: ev.id,
        title: ev.title,
        category: cat?.name || 'Student Event',
        department: ev.department,
        status: ev.status,
        capacity: ev.capacity,
        confirmed,
        waitlisted,
        attended,
        attendanceRate: confirmed > 0 ? Math.round((attended / confirmed) * 100) : 0,
        certificatesIssued: certs,
      };
    });

    const deptTotals = new Map<string, { department: string; students: number; registrations: number; attendance: number }>();
    for (const stu of state.users.filter((u) => u.role === 'student')) {
      const current = deptTotals.get(stu.department) || {
        department: stu.department,
        students: 0,
        registrations: 0,
        attendance: 0,
      };
      current.students += 1;
      const regs = state.registrations.filter((r) => r.userId === stu.id && r.status !== 'cancelled');
      current.registrations += regs.length;
      current.attendance += state.attendance.filter((a) => regs.some((r) => r.id === a.registrationId)).length;
      deptTotals.set(stu.department, current);
    }

    const categoryTotals = state.categories.map((c) => {
      const evIds = state.events.filter((e) => e.categoryId === c.id).map((e) => e.id);
      return {
        category: c.name,
        events: evIds.length,
        registrations: state.registrations.filter((r) => evIds.includes(r.eventId) && r.status !== 'cancelled').length,
      };
    });

    res.json({
      stats,
      eventSummary,
      departmentReport: Array.from(deptTotals.values()),
      categoryReport: categoryTotals,
    });
  });

  app.get('/api/admin/audit-logs', requireAdmin, (_req, res) => {
    const state = loadStore();
    res.json({ logs: state.auditLogs });
  });

  // Unknown API route fallback
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  // Global error handler
  app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
    console.error('[ScholarSync API Error]', err);
    res.status(500).json({ error: 'An unexpected server error occurred.' });
  });

  // Frontend mounting (Vite middleware in dev, static dist in production; Vercel serves dist via CDN)
  if (!IS_VERCEL) {
    const isProd = process.env.NODE_ENV === 'production' && fs.existsSync(path.resolve(process.cwd(), 'dist'));
    if (isProd) {
      const distDir = path.resolve(process.cwd(), 'dist');
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    } else {
      const { createServer: createViteServer } = await import('vite');
      const vite = await createViteServer({
        server: { middlewareMode: true },
        appType: 'spa',
      });
      app.use(vite.middlewares);
    }

    app.listen(PORT, '0.0.0.0', () => {
      console.log(`ScholarSync server listening on http://localhost:${PORT}`);
    });
  }

  return app;
}

if (!IS_VERCEL) {
  createApp();
}
