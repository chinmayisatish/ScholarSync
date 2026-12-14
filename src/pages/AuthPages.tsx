import { ArrowLeft, ArrowRight, CheckCircle2, Eye, EyeOff, GraduationCap, Lock, Mail, ShieldCheck } from 'lucide-react';
import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ScholarSyncLogo } from '../components/ScholarSyncLogo.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { useToast } from '../context/ToastContext.tsx';
import { apiRequest } from '../lib/api.ts';
import { MEDIA_ASSETS } from '../lib/assets.ts';
import type { UserProfile } from '../types.ts';

function AuthBackdrop({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen relative flex flex-col bg-canvas text-ink overflow-hidden">
      <div className="relative z-10 flex items-center justify-between px-4 sm:px-8 py-5 max-w-[1280px] w-full mx-auto">
        <Link to="/" aria-label="ScholarSync home">
          <ScholarSyncLogo compact />
        </Link>
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-ink-secondary hover:text-[#6B0F1A] dark:hover:text-[#E7C9A9] transition-colors"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Home
        </Link>
      </div>

      <div className="relative z-10 flex-1 flex items-center justify-center px-4 py-8 sm:py-12">
        {children}
      </div>

      {/* Campus heritage silhouette strip matching reference portal selection */}
      <div className="relative h-32 sm:h-40 w-full mt-auto overflow-hidden pointer-events-none select-none">
        <img
          src={MEDIA_ASSETS.campusPortalBanner}
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover object-center opacity-25 dark:opacity-15"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[var(--bg-canvas)] via-[var(--bg-canvas)]/55 to-transparent" />
      </div>
    </div>
  );
}

export function PortalSelectionPage() {
  return (
    <AuthBackdrop>
      <div className="w-full max-w-2xl text-center space-y-8">
        <div>
          <h1 className="font-editorial text-4xl sm:text-5xl font-bold text-ink">Welcome Back</h1>
          <p className="mt-2 text-sm sm:text-base text-ink-secondary">
            Choose your portal to continue
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          {/* Student Portal Card */}
          <div className="rounded-2xl border border-hairline bg-surface p-8 flex flex-col items-center text-center shadow-xs transition-colors hover:border-[#6B0F1A]/50">
            <div className="w-16 h-16 rounded-2xl bg-[#FAF0F1] dark:bg-[#361A1F] text-[#6B0F1A] dark:text-[#E7C9A9] flex items-center justify-center">
              <GraduationCap className="w-8 h-8" />
            </div>
            <h2 className="mt-5 font-editorial text-2xl font-bold text-ink">Student Portal</h2>
            <p className="mt-2 text-sm text-ink-secondary leading-relaxed">
              Explore events, register and grow your academic journey.
            </p>
            <Link
              to="/login/student"
              className="mt-6 w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#6B0F1A] px-5 py-2.5 text-sm font-semibold text-[#F8EFE6] hover:bg-[#530A13] transition-colors"
            >
              Login as Student <ArrowRight className="w-4 h-4" />
            </Link>
            <p className="mt-4 text-xs text-ink-muted">
              New here?{' '}
              <Link to="/register" className="font-semibold text-[#6B0F1A] dark:text-[#E7C9A9] hover:underline">
                Register →
              </Link>
            </p>
          </div>

          {/* Admin Portal Card */}
          <div className="rounded-2xl border border-hairline bg-surface p-8 flex flex-col items-center text-center shadow-xs transition-colors hover:border-[#6B0F1A]/50">
            <div className="w-16 h-16 rounded-2xl bg-[#FAF0F1] dark:bg-[#361A1F] text-[#6B0F1A] dark:text-[#E7C9A9] flex items-center justify-center">
              <ShieldCheck className="w-8 h-8" />
            </div>
            <h2 className="mt-5 font-editorial text-2xl font-bold text-ink">Admin Portal</h2>
            <p className="mt-2 text-sm text-ink-secondary leading-relaxed">
              Manage events, users, and oversee the platform.
            </p>
            <Link
              to="/login/admin"
              className="mt-6 w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#6B0F1A] px-5 py-2.5 text-sm font-semibold text-[#F8EFE6] hover:bg-[#530A13] transition-colors"
            >
              Login as Admin <ArrowRight className="w-4 h-4" />
            </Link>
            <p className="mt-4 inline-flex items-center gap-1.5 text-xs text-ink-muted">
              <Lock className="w-3.5 h-3.5 text-[#AD586C]" /> Secure Access Only
            </p>
          </div>
        </div>
      </div>
    </AuthBackdrop>
  );
}

export function StudentLoginPage() {
  const { setUser, signInDemoStudent } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const redirectTo = (location.state as { from?: string } | null)?.from || '/student';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const res = await apiRequest<{ user: UserProfile }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password, portal: 'student' }),
      });
      setUser(res.user);
      showToast(`Welcome back, ${res.user.fullName.split(' ')[0]}!`, 'success');
      navigate(res.user.role === 'admin' ? '/admin' : redirectTo);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setBusy(false);
    }
  };

  const handleDemo = async () => {
    setError('');
    setBusy(true);
    try {
      const u = await signInDemoStudent();
      showToast(`Signed in to preview as ${u.fullName}.`, 'info');
      navigate(redirectTo);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Demo preview unavailable.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthBackdrop>
      <div className="w-full max-w-md rounded-2xl border border-hairline bg-surface p-7 sm:p-8 space-y-6 shadow-sm">
        <div className="text-center">
          <div className="mx-auto w-12 h-12 rounded-xl bg-[#FAF0F1] dark:bg-[#361A1F] text-[#6B0F1A] dark:text-[#E7C9A9] flex items-center justify-center">
            <GraduationCap className="w-6 h-6" />
          </div>
          <h1 className="mt-4 font-editorial text-3xl font-bold text-ink">Student Login</h1>
          <p className="mt-1 text-sm text-ink-secondary">Sign in to access your events, passes, and certificates.</p>
        </div>

        <div className="rounded-lg border border-[#E7C9A9] dark:border-[#61333A] bg-[#F9F0E5] dark:bg-[#361A1F] px-3.5 py-2.5 text-xs text-[#3E1F1F] dark:text-[#E7C9A9]">
          Demo preview mode · Local workspace storage. Use the button below to explore immediately or register a new student account.
        </div>

        {error && (
          <div className="rounded-lg bg-[#FAF0F1] dark:bg-[#361A1F] border border-[#D17B8F] px-3.5 py-2.5 text-xs font-medium text-[#6B0F1A] dark:text-[#E5B2BE]">
            {error}
          </div>
        )}

        <form onSubmit={handleLogin} className="space-y-4">
          <div>
            <label htmlFor="st-email" className="block text-xs font-semibold text-ink-secondary mb-1.5">Email Address</label>
            <input
              id="st-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@college.edu"
              className="w-full rounded-lg border border-hairline bg-surface-soft px-3.5 py-2.5 text-sm text-ink focus:border-[#6B0F1A] focus:outline-none"
            />
          </div>
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="st-password" className="text-xs font-semibold text-ink-secondary">Password</label>
              <Link to="/forgot-password" className="text-xs font-medium text-[#6B0F1A] dark:text-[#E7C9A9] hover:underline">
                Forgot password?
              </Link>
            </div>
            <div className="relative">
              <input
                id="st-password"
                type={showPw ? 'text' : 'password'}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className="w-full rounded-lg border border-hairline bg-surface-soft pl-3.5 pr-10 py-2.5 text-sm text-ink focus:border-[#6B0F1A] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPw((s) => !s)}
                aria-label={showPw ? 'Hide password' : 'Show password'}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-muted hover:text-ink"
              >
                {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={busy}
            className="w-full rounded-lg bg-[#6B0F1A] px-5 py-2.5 text-sm font-semibold text-[#F8EFE6] hover:bg-[#530A13] transition-colors disabled:opacity-60"
          >
            {busy ? 'Signing in...' : 'Sign In'}
          </button>
        </form>

        <div className="relative py-1">
          <div className="border-t border-hairline" />
          <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 bg-surface px-2 text-[11px] text-ink-muted">
            or preview workspace
          </span>
        </div>

        <button
          type="button"
          disabled={busy}
          onClick={handleDemo}
          className="w-full rounded-lg border border-[#6B0F1A]/40 dark:border-[#E7C9A9]/40 px-5 py-2.5 text-sm font-semibold text-[#6B0F1A] dark:text-[#E7C9A9] hover:bg-[#FAF0F1] dark:hover:bg-[#361A1F] transition-colors disabled:opacity-60"
        >
          Continue as Demo Student
        </button>

        <p className="text-center text-xs text-ink-secondary">
          New to ScholarSync?{' '}
          <Link to="/register" className="font-semibold text-[#6B0F1A] dark:text-[#E7C9A9] hover:underline">
            Create Student Account
          </Link>
        </p>
      </div>
    </AuthBackdrop>
  );
}

const DEPARTMENTS = [
  'Computer Science',
  'Information Science',
  'Electronics',
  'Data Science',
  'Mechanical',
  'Civil Engineering',
  'Academic Affairs',
];

export function StudentRegisterPage() {
  const { setUser } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    fullName: '',
    studentId: '',
    collegeName: 'Heritage Institute of Technology',
    department: 'Computer Science',
    semester: '4',
    phone: '',
    email: '',
    password: '',
    confirmPassword: '',
  });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (form.password !== form.confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setBusy(true);
    try {
      const res = await apiRequest<{ user: UserProfile }>('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          fullName: form.fullName,
          studentId: form.studentId,
          collegeName: form.collegeName,
          department: form.department,
          semester: Number(form.semester),
          phone: form.phone,
          email: form.email,
          password: form.password,
        }),
      });
      setUser(res.user);
      showToast('Student account created successfully!', 'success');
      navigate('/verify-email');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to register account.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthBackdrop>
      <div className="w-full max-w-xl rounded-2xl border border-hairline bg-surface p-7 sm:p-9 space-y-6 shadow-sm">
        <div className="text-center">
          <h1 className="font-editorial text-3xl font-bold text-ink">Student Registration</h1>
          <p className="mt-1 text-sm text-ink-secondary">Create your academic profile to register for campus events.</p>
        </div>

        {error && (
          <div className="rounded-lg bg-[#FAF0F1] dark:bg-[#361A1F] border border-[#D17B8F] px-3.5 py-2.5 text-xs font-medium text-[#6B0F1A] dark:text-[#E5B2BE]">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-ink-secondary mb-1">Full Name *</label>
              <input
                required
                value={form.fullName}
                onChange={(e) => setForm((p) => ({ ...p, fullName: e.target.value }))}
                placeholder="Priya Sharma"
                className="w-full rounded-lg border border-hairline bg-surface-soft px-3.5 py-2 text-sm text-ink focus:border-[#6B0F1A] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-ink-secondary mb-1">USN / Student ID *</label>
              <input
                required
                value={form.studentId}
                onChange={(e) => setForm((p) => ({ ...p, studentId: e.target.value }))}
                placeholder="1SS23CS055"
                className="w-full rounded-lg border border-hairline bg-surface-soft px-3.5 py-2 text-sm font-mono text-ink focus:border-[#6B0F1A] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-ink-secondary mb-1">College Name *</label>
            <input
              required
              value={form.collegeName}
              onChange={(e) => setForm((p) => ({ ...p, collegeName: e.target.value }))}
              className="w-full rounded-lg border border-hairline bg-surface-soft px-3.5 py-2 text-sm text-ink focus:border-[#6B0F1A] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-ink-secondary mb-1">Department *</label>
              <select
                value={form.department}
                onChange={(e) => setForm((p) => ({ ...p, department: e.target.value }))}
                className="w-full rounded-lg border border-hairline bg-surface-soft px-3 py-2 text-sm text-ink focus:border-[#6B0F1A] focus:outline-none"
              >
                {DEPARTMENTS.map((d) => (
                  <option key={d} value={d}>{d}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-ink-secondary mb-1">Semester *</label>
              <select
                value={form.semester}
                onChange={(e) => setForm((p) => ({ ...p, semester: e.target.value }))}
                className="w-full rounded-lg border border-hairline bg-surface-soft px-3 py-2 text-sm text-ink focus:border-[#6B0F1A] focus:outline-none"
              >
                {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                  <option key={s} value={s}>Semester {s}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-ink-secondary mb-1">Email Address *</label>
              <input
                type="email"
                required
                value={form.email}
                onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
                placeholder="priya@college.edu"
                className="w-full rounded-lg border border-hairline bg-surface-soft px-3.5 py-2 text-sm text-ink focus:border-[#6B0F1A] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-ink-secondary mb-1">Phone (Optional)</label>
              <input
                value={form.phone}
                onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))}
                placeholder="+91 98450 00000"
                className="w-full rounded-lg border border-hairline bg-surface-soft px-3.5 py-2 text-sm text-ink focus:border-[#6B0F1A] focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-ink-secondary mb-1">Password *</label>
              <input
                type="password"
                required
                minLength={6}
                value={form.password}
                onChange={(e) => setForm((p) => ({ ...p, password: e.target.value }))}
                placeholder="Min. 6 characters"
                className="w-full rounded-lg border border-hairline bg-surface-soft px-3.5 py-2 text-sm text-ink focus:border-[#6B0F1A] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-ink-secondary mb-1">Confirm Password *</label>
              <input
                type="password"
                required
                minLength={6}
                value={form.confirmPassword}
                onChange={(e) => setForm((p) => ({ ...p, confirmPassword: e.target.value }))}
                placeholder="Repeat password"
                className="w-full rounded-lg border border-hairline bg-surface-soft px-3.5 py-2 text-sm text-ink focus:border-[#6B0F1A] focus:outline-none"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={busy}
            className="w-full rounded-lg bg-[#6B0F1A] px-5 py-2.5 text-sm font-semibold text-[#F8EFE6] hover:bg-[#530A13] transition-colors disabled:opacity-60"
          >
            {busy ? 'Creating Account...' : 'Create Student Account'}
          </button>
        </form>

        <p className="text-center text-xs text-ink-secondary">
          Already registered?{' '}
          <Link to="/login/student" className="font-semibold text-[#6B0F1A] dark:text-[#E7C9A9] hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </AuthBackdrop>
  );
}

export function AdminLoginPage() {
  const { setUser, signInDemoAdmin } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const res = await apiRequest<{ user: UserProfile }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password, portal: 'admin' }),
      });
      setUser(res.user);
      showToast('Administrator session verified.', 'success');
      navigate('/admin');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Access denied.');
    } finally {
      setBusy(false);
    }
  };

  const handleDemoAdmin = async () => {
    setError('');
    setBusy(true);
    try {
      await signInDemoAdmin();
      showToast('Entered Administrator preview mode.', 'info');
      navigate('/admin');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Demo admin unavailable.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthBackdrop>
      <div className="w-full max-w-md rounded-2xl border-2 border-[#6B0F1A]/40 bg-surface p-7 sm:p-8 space-y-6 shadow-sm">
        <div className="text-center">
          <div className="mx-auto w-12 h-12 rounded-xl bg-[#6B0F1A] text-[#F8EFE6] flex items-center justify-center">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <h1 className="mt-4 font-editorial text-3xl font-bold text-ink">Administrator Portal</h1>
          <p className="mt-1 text-xs font-medium text-[#8C4152] dark:text-[#E5B2BE] inline-flex items-center gap-1.5">
            <Lock className="w-3.5 h-3.5" /> Restricted access · Authorized personnel only
          </p>
        </div>

        <p className="text-xs text-ink-secondary bg-surface-soft border border-hairline rounded-lg px-3.5 py-2.5 leading-relaxed">
          Public account registration cannot grant administrator access. Every administrative action is role-verified and recorded in the audit log.
        </p>

        {error && (
          <div className="rounded-lg bg-[#FAF0F1] dark:bg-[#361A1F] border border-[#D17B8F] px-3.5 py-2.5 text-xs font-medium text-[#6B0F1A] dark:text-[#E5B2BE]">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="adm-email" className="block text-xs font-semibold text-ink-secondary mb-1.5">Administrator Email</label>
            <input
              id="adm-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="dean.events@scholarsync.edu"
              className="w-full rounded-lg border border-hairline bg-surface-soft px-3.5 py-2.5 text-sm text-ink focus:border-[#6B0F1A] focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="adm-pw" className="block text-xs font-semibold text-ink-secondary mb-1.5">Password</label>
            <div className="relative">
              <input
                id="adm-pw"
                type={showPw ? 'text' : 'password'}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter administrator password"
                className="w-full rounded-lg border border-hairline bg-surface-soft pl-3.5 pr-10 py-2.5 text-sm text-ink focus:border-[#6B0F1A] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPw((s) => !s)}
                aria-label="Toggle password visibility"
                className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-muted hover:text-ink"
              >
                {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={busy}
            className="w-full rounded-lg bg-[#6B0F1A] px-5 py-2.5 text-sm font-semibold text-[#F8EFE6] hover:bg-[#530A13] transition-colors disabled:opacity-60"
          >
            {busy ? 'Verifying...' : 'Sign In to Admin Portal'}
          </button>
        </form>

        <div className="border-t border-hairline pt-4 space-y-2.5 text-center">
          <p className="text-[11px] text-ink-muted">Demo preview mode — no client-side password hardcoded</p>
          <button
            type="button"
            disabled={busy}
            onClick={handleDemoAdmin}
            className="w-full rounded-lg border border-hairline bg-surface-soft px-4 py-2 text-xs font-semibold text-[#6B0F1A] dark:text-[#E7C9A9] hover:bg-surface-muted transition-colors"
          >
            Enter Administrator Preview
          </button>
        </div>
      </div>
    </AuthBackdrop>
  );
}

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await apiRequest('/api/auth/forgot-password', { method: 'POST', body: JSON.stringify({ email }) });
      setSent(true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthBackdrop>
      <div className="w-full max-w-md rounded-2xl border border-hairline bg-surface p-8 space-y-5 shadow-sm">
        <h1 className="font-editorial text-3xl font-bold text-ink text-center">Forgot Password</h1>
        {sent ? (
          <div className="space-y-4 text-center">
            <CheckCircle2 className="w-10 h-10 mx-auto text-[#6B0F1A] dark:text-[#E7C9A9]" />
            <p className="text-sm text-ink-secondary">
              If an account exists for <span className="font-medium text-ink">{email}</span>, recovery instructions are ready.
            </p>
            <Link
              to={`/reset-password?email=${encodeURIComponent(email)}`}
              className="inline-flex items-center justify-center rounded-lg bg-[#6B0F1A] px-5 py-2.5 text-sm font-semibold text-[#F8EFE6]"
            >
              Continue to Reset Password
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <p className="text-sm text-ink-secondary text-center">Enter your registered student email to reset your password.</p>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@college.edu"
              className="w-full rounded-lg border border-hairline bg-surface-soft px-3.5 py-2.5 text-sm text-ink focus:border-[#6B0F1A] focus:outline-none"
            />
            <button
              type="submit"
              disabled={busy}
              className="w-full rounded-lg bg-[#6B0F1A] px-5 py-2.5 text-sm font-semibold text-[#F8EFE6]"
            >
              {busy ? 'Sending...' : 'Send Recovery Link'}
            </button>
            <p className="text-center text-xs text-ink-muted">
              <Link to="/login/student" className="underline">Back to Student Login</Link>
            </p>
          </form>
        )}
      </div>
    </AuthBackdrop>
  );
}

export function ResetPasswordPage() {
  const { search } = useLocation();
  const initialEmail = new URLSearchParams(search).get('email') || '';
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [email, setEmail] = useState(initialEmail);
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password !== confirm) {
      showToast('Passwords do not match.', 'error');
      return;
    }
    setBusy(true);
    try {
      await apiRequest('/api/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({ email, newPassword: password }),
      });
      showToast('Password reset complete. You may sign in now.', 'success');
      navigate('/login/student');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to reset password.', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthBackdrop>
      <div className="w-full max-w-md rounded-2xl border border-hairline bg-surface p-8 space-y-5 shadow-sm">
        <h1 className="font-editorial text-3xl font-bold text-ink text-center">Reset Password</h1>
        <form onSubmit={handleSubmit} className="space-y-4">
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Registered email"
            className="w-full rounded-lg border border-hairline bg-surface-soft px-3.5 py-2.5 text-sm text-ink focus:border-[#6B0F1A] focus:outline-none"
          />
          <input
            type="password"
            required
            minLength={6}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="New password (min. 6 chars)"
            className="w-full rounded-lg border border-hairline bg-surface-soft px-3.5 py-2.5 text-sm text-ink focus:border-[#6B0F1A] focus:outline-none"
          />
          <input
            type="password"
            required
            minLength={6}
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            placeholder="Confirm new password"
            className="w-full rounded-lg border border-hairline bg-surface-soft px-3.5 py-2.5 text-sm text-ink focus:border-[#6B0F1A] focus:outline-none"
          />
          <button
            type="submit"
            disabled={busy}
            className="w-full rounded-lg bg-[#6B0F1A] px-5 py-2.5 text-sm font-semibold text-[#F8EFE6]"
          >
            {busy ? 'Updating...' : 'Update Password'}
          </button>
        </form>
      </div>
    </AuthBackdrop>
  );
}

export function VerifyEmailPage() {
  const { user, setUser } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);

  const handleConfirm = async () => {
    setBusy(true);
    try {
      const res = await apiRequest<{ user: UserProfile }>('/api/auth/verify-email', { method: 'POST' });
      setUser(res.user);
      showToast('Email verification complete!', 'success');
      navigate('/student');
    } catch {
      navigate('/student');
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthBackdrop>
      <div className="w-full max-w-md rounded-2xl border border-hairline bg-surface p-8 text-center space-y-5 shadow-sm">
        <div className="mx-auto w-14 h-14 rounded-2xl bg-[#FAF0F1] dark:bg-[#361A1F] text-[#6B0F1A] dark:text-[#E7C9A9] flex items-center justify-center">
          <Mail className="w-7 h-7" />
        </div>
        <h1 className="font-editorial text-3xl font-bold text-ink">Verify Your Email</h1>
        <p className="text-sm text-ink-secondary leading-relaxed">
          Confirm <span className="font-semibold text-ink">{user?.email || 'your academic email'}</span> to activate event notifications and certificate delivery.
        </p>
        <div className="space-y-2.5">
          <button
            type="button"
            disabled={busy}
            onClick={handleConfirm}
            className="w-full rounded-lg bg-[#6B0F1A] px-5 py-2.5 text-sm font-semibold text-[#F8EFE6]"
          >
            {busy ? 'Confirming...' : 'Confirm Email (Preview)'}
          </button>
          <Link to="/student" className="block text-xs font-medium text-ink-muted hover:text-ink underline">
            Skip to Student Dashboard
          </Link>
        </div>
      </div>
    </AuthBackdrop>
  );
}
