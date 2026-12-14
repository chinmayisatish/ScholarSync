import { ArrowLeft, ArrowRight, CheckCircle2, Eye, EyeOff, GraduationCap, Lock, Mail, Phone, ShieldCheck } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ScholarSyncLogo } from '../components/ScholarSyncLogo.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { useToast } from '../context/ToastContext.tsx';
import { apiRequest } from '../lib/api.ts';
import { MEDIA_ASSETS } from '../lib/assets.ts';
import { googleSignIn } from '../lib/firebaseAuth.ts';
import type { UserProfile } from '../types.ts';

function GoogleGIcon() {
  return (
    <svg className="w-4 h-4 shrink-0" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
      <path fill="none" d="M0 0h48v48H0z" />
    </svg>
  );
}

function GoogleSignInButton({
  busy,
  onClick,
  label = 'Continue with Google',
}: {
  busy: boolean;
  onClick: () => void;
  label?: string;
}) {
  return (
    <button
      type="button"
      disabled={busy}
      onClick={onClick}
      className="w-full inline-flex items-center justify-center gap-3 rounded-lg border border-strong bg-surface px-5 py-2.5 text-sm font-semibold text-ink hover:bg-surface-soft transition-colors disabled:opacity-60"
    >
      <GoogleGIcon />
      <span>{busy ? 'Connecting...' : label}</span>
    </button>
  );
}

function PhoneOtpLoginForm({
  portal,
  intent = 'login',
  inviteCode,
  allowFullName = false,
  onSuccess,
  onError,
  onBusyChange,
}: {
  portal: 'student' | 'admin';
  intent?: 'login' | 'register';
  inviteCode?: string;
  allowFullName?: boolean;
  onSuccess: (user: UserProfile) => void;
  onError: (message: string) => void;
  onBusyChange?: (busy: boolean) => void;
}) {
  const { showToast } = useToast();
  const [phone, setPhone] = useState('');
  const [fullName, setFullName] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [maskedPhone, setMaskedPhone] = useState('');
  const [previewOtp, setPreviewOtp] = useState('');
  const [busy, setBusy] = useState(false);

  const setLoading = (v: boolean) => {
    setBusy(v);
    onBusyChange?.(v);
  };

  const handleRequestOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    onError('');
    setLoading(true);
    try {
      const res = await apiRequest<{ maskedPhone: string; previewOtp: string }>('/api/auth/phone/request-otp', {
        method: 'POST',
        body: JSON.stringify({ phone }),
      });
      setOtpSent(true);
      setMaskedPhone(res.maskedPhone);
      setPreviewOtp(res.previewOtp || '');
      setOtpCode('');
      showToast('Verification code generated.', 'info');
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to send verification code.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    onError('');
    setLoading(true);
    try {
      const res = await apiRequest<{ user: UserProfile }>('/api/auth/phone/verify-otp', {
        method: 'POST',
        body: JSON.stringify({
          phone,
          code: otpCode.trim(),
          portal,
          intent,
          ...(inviteCode ? { inviteCode } : {}),
          ...(allowFullName && fullName.trim() ? { fullName: fullName.trim() } : {}),
        }),
      });
      onSuccess(res.user);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to verify code.');
    } finally {
      setLoading(false);
    }
  };

  if (!otpSent) {
    return (
      <form onSubmit={handleRequestOtp} className="space-y-4">
        <div>
          <label htmlFor={`phone-${portal}`} className="block text-xs font-semibold text-ink-secondary mb-1.5">
            {portal === 'admin' ? 'Registered Admin Phone Number' : 'Mobile Phone Number'}
          </label>
          <input
            id={`phone-${portal}`}
            type="tel"
            required
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder={portal === 'admin' ? '+91 80 2345 6700' : '+91 98450 12345'}
            className="w-full rounded-lg border border-hairline bg-surface-soft px-3.5 py-2.5 text-sm text-ink focus:border-[#6B0F1A] focus:outline-none"
          />
          <p className="mt-1.5 text-[11px] text-ink-muted">
            Include country code (10–15 digits). We’ll generate a 6-digit verification code.
          </p>
        </div>
        <button
          type="submit"
          disabled={busy}
          className="w-full rounded-lg bg-[#6B0F1A] px-5 py-2.5 text-sm font-semibold text-[#F8EFE6] hover:bg-[#530A13] transition-colors disabled:opacity-60"
        >
          {busy ? 'Sending code...' : 'Send Verification Code'}
        </button>
      </form>
    );
  }

  return (
    <form onSubmit={handleVerifyOtp} className="space-y-4">
      <div className="rounded-lg border border-[#E7C9A9] dark:border-[#363636] bg-[#F9F0E5] dark:bg-[#181818] px-3.5 py-2.5 text-xs text-[#3E1F1F] dark:text-[#E7C9A9] space-y-1">
        <p>
          Enter the 6-digit code for <span className="font-mono font-semibold">{maskedPhone}</span>.
        </p>
        {previewOtp && (
          <p className="text-[11px]">
            Preview mode (no SMS gateway connected):{' '}
            <span className="font-mono font-bold tracking-wider">{previewOtp}</span>
          </p>
        )}
      </div>
      <div>
        <label htmlFor={`otp-${portal}`} className="block text-xs font-semibold text-ink-secondary mb-1.5">
          6-Digit Verification Code
        </label>
        <input
          id={`otp-${portal}`}
          type="text"
          inputMode="numeric"
          pattern="\d{6}"
          maxLength={6}
          required
          value={otpCode}
          onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
          placeholder="000000"
          className="w-full rounded-lg border border-hairline bg-surface-soft px-3.5 py-2.5 text-center font-mono text-lg tracking-[0.3em] text-ink focus:border-[#6B0F1A] focus:outline-none"
        />
      </div>
      {allowFullName && (
        <div>
          <label htmlFor={`name-${portal}`} className="block text-xs font-semibold text-ink-secondary mb-1.5">
            Full Name <span className="font-normal text-ink-muted">(for new accounts)</span>
          </label>
          <input
            id={`name-${portal}`}
            type="text"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="Optional if already registered"
            className="w-full rounded-lg border border-hairline bg-surface-soft px-3.5 py-2 text-sm text-ink focus:border-[#6B0F1A] focus:outline-none"
          />
        </div>
      )}
      <button
        type="submit"
        disabled={busy || otpCode.length !== 6}
        className="w-full rounded-lg bg-[#6B0F1A] px-5 py-2.5 text-sm font-semibold text-[#F8EFE6] hover:bg-[#530A13] transition-colors disabled:opacity-60"
      >
        {busy ? 'Verifying...' : 'Verify & Sign In'}
      </button>
      <div className="flex items-center justify-between text-xs">
        <button
          type="button"
          onClick={() => {
            setOtpSent(false);
            setPreviewOtp('');
            setOtpCode('');
            onError('');
          }}
          className="text-ink-muted hover:text-ink"
        >
          Change number
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={handleRequestOtp}
          className="font-semibold text-[#6B0F1A] dark:text-[#E7C9A9] hover:underline"
        >
          Resend code
        </button>
      </div>
    </form>
  );
}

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
            <div className="w-16 h-16 rounded-2xl bg-[#FAF0F1] dark:bg-[#181818] text-[#6B0F1A] dark:text-[#E7C9A9] flex items-center justify-center">
              <GraduationCap className="w-8 h-8" />
            </div>
            <h2 className="mt-5 font-editorial text-2xl font-bold text-ink">Student Portal</h2>
            <p className="mt-2 text-sm text-ink-secondary leading-relaxed">
              Discover campus events, join clubs, and collect your passes.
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
            <div className="w-16 h-16 rounded-2xl bg-[#FAF0F1] dark:bg-[#181818] text-[#6B0F1A] dark:text-[#E7C9A9] flex items-center justify-center">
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
            <p className="mt-4 text-xs text-ink-muted">
              New admin?{' '}
              <Link to="/register/admin" className="font-semibold text-[#6B0F1A] dark:text-[#E7C9A9] hover:underline">
                Register →
              </Link>
            </p>
          </div>
        </div>
      </div>
    </AuthBackdrop>
  );
}

export function StudentLoginPage() {
  const { setUser } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const redirectTo = (location.state as { from?: string } | null)?.from || '/student';

  const [method, setMethod] = useState<'phone' | 'email'>('phone');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);

  const [phone, setPhone] = useState('');
  const [fullName, setFullName] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [maskedPhone, setMaskedPhone] = useState('');
  const [previewOtp, setPreviewOtp] = useState('');

  const [busy, setBusy] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);
  const [error, setError] = useState('');

  const handleGoogleLogin = async () => {
    setError('');
    setGoogleBusy(true);
    try {
      const { idToken } = await googleSignIn();
      const res = await apiRequest<{ user: UserProfile }>('/api/auth/google', {
        method: 'POST',
        body: JSON.stringify({ idToken }),
      });
      setUser(res.user);
      showToast(`Welcome, ${res.user.fullName.split(' ')[0]}!`, 'success');
      navigate(res.user.role === 'admin' ? '/admin' : redirectTo);
    } catch (err: unknown) {
      const code = typeof err === 'object' && err && 'code' in err ? String((err as { code: unknown }).code) : '';
      if (code === 'auth/popup-closed-by-user') {
        setError('Google sign-in popup was closed before finishing.');
      } else if (code === 'auth/popup-blocked') {
        setError('Pop-up blocked by browser. Please allow pop-ups and try again.');
      } else {
        setError(err instanceof Error ? err.message : 'Unable to sign in with Google.');
      }
    } finally {
      setGoogleBusy(false);
    }
  };

  const handleRequestOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const res = await apiRequest<{ maskedPhone: string; previewOtp: string }>('/api/auth/phone/request-otp', {
        method: 'POST',
        body: JSON.stringify({ phone }),
      });
      setOtpSent(true);
      setMaskedPhone(res.maskedPhone);
      setPreviewOtp(res.previewOtp || '');
      setOtpCode('');
      showToast('Verification code generated.', 'info');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send verification code.');
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const res = await apiRequest<{ user: UserProfile }>('/api/auth/phone/verify-otp', {
        method: 'POST',
        body: JSON.stringify({
          phone,
          code: otpCode.trim(),
          ...(fullName.trim() ? { fullName: fullName.trim() } : {}),
        }),
      });
      setUser(res.user);
      showToast(`Welcome, ${res.user.fullName.split(' ')[0]}!`, 'success');
      navigate(res.user.role === 'admin' ? '/admin' : redirectTo);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to verify code.');
    } finally {
      setBusy(false);
    }
  };

  const handleEmailLogin = async (e: React.FormEvent) => {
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

  return (
    <AuthBackdrop>
      <div className="w-full max-w-md rounded-2xl border border-hairline bg-surface p-7 sm:p-8 space-y-5 shadow-sm">
        <div className="text-center">
          <div className="mx-auto w-12 h-12 rounded-xl bg-[#FAF0F1] dark:bg-[#181818] text-[#6B0F1A] dark:text-[#E7C9A9] flex items-center justify-center">
            <GraduationCap className="w-6 h-6" />
          </div>
          <h1 className="mt-4 font-editorial text-3xl font-bold text-ink">Student Login</h1>
          <p className="mt-1 text-sm text-ink-secondary">Sign in to access your events, passes, and certificates.</p>
        </div>

        {error && (
          <div className="rounded-lg bg-[#FAF0F1] dark:bg-[#181818] border border-[#D17B8F] px-3.5 py-2.5 text-xs font-medium text-[#6B0F1A] dark:text-[#E5B2BE]">
            {error}
          </div>
        )}

        <GoogleSignInButton busy={googleBusy || busy} onClick={handleGoogleLogin} label="Continue with Google" />

        <div className="relative py-0.5">
          <div className="border-t border-hairline" />
          <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 bg-surface px-2.5 text-[11px] text-ink-muted">
            or continue with
          </span>
        </div>

        {/* Phone Number / Email Method Toggle */}
        <div className="grid grid-cols-2 rounded-lg border border-hairline bg-surface-soft p-1 gap-1">
          <button
            type="button"
            onClick={() => {
              setMethod('phone');
              setError('');
            }}
            className={`inline-flex items-center justify-center gap-1.5 rounded-md py-2 text-xs font-semibold transition-colors ${
              method === 'phone' ? 'bg-[#6B0F1A] text-[#F8EFE6]' : 'text-ink-secondary hover:text-ink'
            }`}
          >
            <Phone className="w-3.5 h-3.5" /> Phone Number
          </button>
          <button
            type="button"
            onClick={() => {
              setMethod('email');
              setError('');
            }}
            className={`inline-flex items-center justify-center gap-1.5 rounded-md py-2 text-xs font-semibold transition-colors ${
              method === 'email' ? 'bg-[#6B0F1A] text-[#F8EFE6]' : 'text-ink-secondary hover:text-ink'
            }`}
          >
            <Mail className="w-3.5 h-3.5" /> Email
          </button>
        </div>

        {method === 'phone' ? (
          !otpSent ? (
            <form onSubmit={handleRequestOtp} className="space-y-4">
              <div>
                <label htmlFor="st-phone" className="block text-xs font-semibold text-ink-secondary mb-1.5">
                  Mobile Phone Number
                </label>
                <input
                  id="st-phone"
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 98450 12345"
                  className="w-full rounded-lg border border-hairline bg-surface-soft px-3.5 py-2.5 text-sm text-ink focus:border-[#6B0F1A] focus:outline-none"
                />
                <p className="mt-1.5 text-[11px] text-ink-muted">
                  Include country code (10–15 digits). We’ll generate a 6-digit verification code.
                </p>
              </div>
              <button
                type="submit"
                disabled={busy || googleBusy}
                className="w-full rounded-lg bg-[#6B0F1A] px-5 py-2.5 text-sm font-semibold text-[#F8EFE6] hover:bg-[#530A13] transition-colors disabled:opacity-60"
              >
                {busy ? 'Sending code...' : 'Send Verification Code'}
              </button>
            </form>
          ) : (
            <form onSubmit={handleVerifyOtp} className="space-y-4">
              <div className="rounded-lg border border-[#E7C9A9] dark:border-[#363636] bg-[#F9F0E5] dark:bg-[#181818] px-3.5 py-2.5 text-xs text-[#3E1F1F] dark:text-[#E7C9A9] space-y-1">
                <p>
                  Enter the 6-digit code for <span className="font-mono font-semibold">{maskedPhone}</span>.
                </p>
                {previewOtp && (
                  <p className="text-[11px]">
                    Preview mode (no SMS gateway connected):{' '}
                    <span className="font-mono font-bold tracking-wider">{previewOtp}</span>
                  </p>
                )}
              </div>
              <div>
                <label htmlFor="st-otp" className="block text-xs font-semibold text-ink-secondary mb-1.5">
                  6-Digit Verification Code
                </label>
                <input
                  id="st-otp"
                  type="text"
                  inputMode="numeric"
                  pattern="\d{6}"
                  maxLength={6}
                  required
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="000000"
                  className="w-full rounded-lg border border-hairline bg-surface-soft px-3.5 py-2.5 text-center font-mono text-lg tracking-[0.3em] text-ink focus:border-[#6B0F1A] focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="st-phone-name" className="block text-xs font-semibold text-ink-secondary mb-1.5">
                  Full Name <span className="font-normal text-ink-muted">(for new accounts)</span>
                </label>
                <input
                  id="st-phone-name"
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Optional if already registered"
                  className="w-full rounded-lg border border-hairline bg-surface-soft px-3.5 py-2 text-sm text-ink focus:border-[#6B0F1A] focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={busy || otpCode.length !== 6}
                className="w-full rounded-lg bg-[#6B0F1A] px-5 py-2.5 text-sm font-semibold text-[#F8EFE6] hover:bg-[#530A13] transition-colors disabled:opacity-60"
              >
                {busy ? 'Verifying...' : 'Verify & Sign In'}
              </button>
              <div className="flex items-center justify-between text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setOtpSent(false);
                    setPreviewOtp('');
                    setOtpCode('');
                    setError('');
                  }}
                  className="text-ink-muted hover:text-ink"
                >
                  Change number
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleRequestOtp}
                  className="font-semibold text-[#6B0F1A] dark:text-[#E7C9A9] hover:underline"
                >
                  Resend code
                </button>
              </div>
            </form>
          )
        ) : (
          <form onSubmit={handleEmailLogin} className="space-y-4">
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
              disabled={busy || googleBusy}
              className="w-full rounded-lg bg-[#6B0F1A] px-5 py-2.5 text-sm font-semibold text-[#F8EFE6] hover:bg-[#530A13] transition-colors disabled:opacity-60"
            >
              {busy ? 'Signing in...' : 'Sign In'}
            </button>
          </form>
        )}

        <p className="text-center text-xs text-ink-secondary pt-1">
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
  'Student Affairs',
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
  const [otpStep, setOtpStep] = useState(false);
  const [otpEmail, setOtpEmail] = useState('');
  const [maskedTarget, setMaskedTarget] = useState('');
  const [previewOtp, setPreviewOtp] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const requestSignupOtp = async () => {
    setError('');
    if (form.password !== form.confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setBusy(true);
    try {
      const res = await apiRequest<{
        ok: boolean;
        email: string;
        maskedTarget: string;
        expiresInSeconds: number;
        previewOtp?: string;
      }>('/api/auth/register/request-otp', {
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
      setOtpEmail(res.email);
      setMaskedTarget(res.maskedTarget);
      setPreviewOtp(res.previewOtp || '');
      setOtpCode('');
      setOtpStep(true);
      showToast('6-digit verification OTP generated.', 'info');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send verification OTP.');
    } finally {
      setBusy(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await requestSignupOtp();
  };

  const handleVerifySignupOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const res = await apiRequest<{ user: UserProfile }>('/api/auth/register/verify-otp', {
        method: 'POST',
        body: JSON.stringify({ email: otpEmail || form.email, code: otpCode }),
      });
      setUser(res.user);
      showToast('Account verified and created successfully!', 'success');
      navigate('/student');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to verify OTP code.');
    } finally {
      setBusy(false);
    }
  };

  const handleGoogleRegister = async () => {
    setError('');
    setBusy(true);
    try {
      const { idToken } = await googleSignIn();
      const res = await apiRequest<{ user: UserProfile }>('/api/auth/google', {
        method: 'POST',
        body: JSON.stringify({ idToken, portal: 'student' }),
      });
      setUser(res.user);
      showToast(`Welcome to ScholarSync, ${res.user.fullName.split(' ')[0]}!`, 'success');
      navigate('/student');
    } catch (err: unknown) {
      const code = typeof err === 'object' && err && 'code' in err ? String((err as { code: unknown }).code) : '';
      if (code === 'auth/popup-closed-by-user') {
        setError('Google sign-in popup was closed before finishing.');
      } else {
        setError(err instanceof Error ? err.message : 'Unable to sign up with Google.');
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthBackdrop>
      <div className="w-full max-w-xl rounded-2xl border border-hairline bg-surface p-7 sm:p-9 space-y-6 shadow-sm">
        <div className="text-center">
          <h1 className="font-editorial text-3xl font-bold text-ink">
            {otpStep ? 'Verify Your Account' : 'Student Registration'}
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            {otpStep
              ? 'Enter the 6-digit OTP to verify and activate your student account.'
              : 'Create your student profile to register for campus events.'}
          </p>
        </div>

        {error && (
          <div className="rounded-lg bg-[#FAF0F1] dark:bg-[#181818] border border-[#D17B8F] px-3.5 py-2.5 text-xs font-medium text-[#6B0F1A] dark:text-[#E5B2BE]">
            {error}
          </div>
        )}

        {otpStep ? (
          <form onSubmit={handleVerifySignupOtp} className="space-y-4">
            <div className="rounded-lg border border-[#E7C9A9] dark:border-[#363636] bg-[#F9F0E5] dark:bg-[#181818] px-4 py-3 text-xs text-[#3E1F1F] dark:text-[#E7C9A9] space-y-1.5">
              <p>
                A 6-digit verification code was generated for{' '}
                <span className="font-mono font-semibold">{maskedTarget || otpEmail}</span>.
              </p>
              {previewOtp && (
                <p className="text-[11px]">
                  Preview mode (no SMTP/SMS gateway connected):{' '}
                  <span className="font-mono font-bold tracking-wider">{previewOtp}</span>
                </p>
              )}
              <p className="text-[11px] opacity-80">Code expires in 10 minutes.</p>
            </div>

            <div>
              <label htmlFor="reg-otp-code" className="block text-xs font-semibold text-ink-secondary mb-1.5">
                6-Digit Verification OTP
              </label>
              <input
                id="reg-otp-code"
                type="text"
                inputMode="numeric"
                pattern="\d{6}"
                maxLength={6}
                required
                autoFocus
                value={otpCode}
                onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="000000"
                className="w-full rounded-lg border border-hairline bg-surface-soft px-3.5 py-3 text-center font-mono text-xl tracking-[0.35em] text-ink focus:border-[#6B0F1A] focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={busy || otpCode.length !== 6}
              className="w-full rounded-lg bg-[#6B0F1A] px-5 py-2.5 text-sm font-semibold text-[#F8EFE6] hover:bg-[#530A13] transition-colors disabled:opacity-60"
            >
              {busy ? 'Verifying & Creating Account...' : 'Verify & Create Account'}
            </button>

            <div className="flex items-center justify-between text-xs pt-1">
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  setOtpStep(false);
                  setOtpCode('');
                  setPreviewOtp('');
                  setError('');
                }}
                className="inline-flex items-center gap-1 text-ink-muted hover:text-ink"
              >
                <ArrowLeft className="w-3.5 h-3.5" /> Back to Edit
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={requestSignupOtp}
                className="font-semibold text-[#6B0F1A] dark:text-[#E7C9A9] hover:underline disabled:opacity-60"
              >
                Resend OTP
              </button>
            </div>
          </form>
        ) : (
          <>
            <GoogleSignInButton busy={busy} onClick={handleGoogleRegister} label="Continue with Google" />

            <div className="relative py-0.5">
              <div className="border-t border-hairline" />
              <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 bg-surface px-2.5 text-[11px] text-ink-muted">
                or register with
              </span>
            </div>

            <details className="rounded-xl border border-hairline bg-surface-soft/60 p-4">
              <summary className="cursor-pointer list-none flex items-center justify-center gap-2 text-xs font-semibold text-[#6B0F1A] dark:text-[#E7C9A9]">
                <Phone className="w-3.5 h-3.5" /> Continue with Phone Number (OTP)
              </summary>
              <div className="pt-4 mt-3 border-t border-hairline">
                <PhoneOtpLoginForm
                  portal="student"
                  allowFullName
                  onError={setError}
                  onBusyChange={setBusy}
                  onSuccess={(u) => {
                    setUser(u);
                    showToast(`Welcome to ScholarSync, ${u.fullName.split(' ')[0]}!`, 'success');
                    navigate('/student');
                  }}
                />
              </div>
            </details>

            <div className="relative py-0.5">
              <div className="border-t border-hairline" />
              <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 bg-surface px-2.5 text-[11px] text-ink-muted">
                or fill in student details
              </span>
            </div>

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

              <p className="text-[11px] text-ink-muted">
                A 6-digit OTP will be required to verify your account before activation.
              </p>

              <button
                type="submit"
                disabled={busy}
                className="w-full rounded-lg bg-[#6B0F1A] px-5 py-2.5 text-sm font-semibold text-[#F8EFE6] hover:bg-[#530A13] transition-colors disabled:opacity-60"
              >
                {busy ? 'Sending OTP...' : 'Send OTP & Continue'}
              </button>
            </form>
          </>
        )}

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

  const [method, setMethod] = useState<'phone' | 'email'>('phone');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);

  const handleGoogleAdmin = async () => {
    setError('');
    setGoogleBusy(true);
    try {
      const { idToken } = await googleSignIn();
      const res = await apiRequest<{ user: UserProfile }>('/api/auth/google', {
        method: 'POST',
        body: JSON.stringify({ idToken, portal: 'admin' }),
      });
      setUser(res.user);
      showToast('Administrator session verified.', 'success');
      navigate('/admin');
    } catch (err: unknown) {
      const code = typeof err === 'object' && err && 'code' in err ? String((err as { code: unknown }).code) : '';
      if (code === 'auth/popup-closed-by-user') {
        setError('Google sign-in popup was closed before finishing.');
      } else if (code === 'auth/popup-blocked') {
        setError('Pop-up blocked by browser. Please allow pop-ups and try again.');
      } else {
        setError(err instanceof Error ? err.message : 'Access denied.');
      }
    } finally {
      setGoogleBusy(false);
    }
  };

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
      <div className="w-full max-w-md rounded-2xl border-2 border-[#6B0F1A]/40 bg-surface p-7 sm:p-8 space-y-5 shadow-sm">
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
          Sign in with your authorized administrator account via Google, phone OTP, or email. Every administrative action is role-verified and recorded in the audit log.
        </p>

        {error && (
          <div className="rounded-lg bg-[#FAF0F1] dark:bg-[#181818] border border-[#D17B8F] px-3.5 py-2.5 text-xs font-medium text-[#6B0F1A] dark:text-[#E5B2BE]">
            {error}
          </div>
        )}

        <GoogleSignInButton busy={googleBusy || busy} onClick={handleGoogleAdmin} label="Continue with Google" />

        <div className="relative py-0.5">
          <div className="border-t border-hairline" />
          <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 bg-surface px-2.5 text-[11px] text-ink-muted">
            or continue with
          </span>
        </div>

        <div className="grid grid-cols-2 rounded-lg border border-hairline bg-surface-soft p-1 gap-1">
          <button
            type="button"
            onClick={() => {
              setMethod('phone');
              setError('');
            }}
            className={`inline-flex items-center justify-center gap-1.5 rounded-md py-2 text-xs font-semibold transition-colors ${
              method === 'phone' ? 'bg-[#6B0F1A] text-[#F8EFE6]' : 'text-ink-secondary hover:text-ink'
            }`}
          >
            <Phone className="w-3.5 h-3.5" /> Phone Number
          </button>
          <button
            type="button"
            onClick={() => {
              setMethod('email');
              setError('');
            }}
            className={`inline-flex items-center justify-center gap-1.5 rounded-md py-2 text-xs font-semibold transition-colors ${
              method === 'email' ? 'bg-[#6B0F1A] text-[#F8EFE6]' : 'text-ink-secondary hover:text-ink'
            }`}
          >
            <Mail className="w-3.5 h-3.5" /> Email
          </button>
        </div>

        {method === 'phone' ? (
          <div className="space-y-3">
            <PhoneOtpLoginForm
              portal="admin"
              onError={setError}
              onBusyChange={setBusy}
              onSuccess={(u) => {
                setUser(u);
                showToast('Administrator session verified.', 'success');
                navigate('/admin');
              }}
            />
            <div className="text-right">
              <Link
                to="/forgot-password?portal=admin&channel=phone"
                className="text-xs font-medium text-[#6B0F1A] dark:text-[#E7C9A9] hover:underline"
              >
                Forgot password?
              </Link>
            </div>
          </div>
        ) : (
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
              <div className="flex items-center justify-between mb-1.5">
                <label htmlFor="adm-pw" className="text-xs font-semibold text-ink-secondary">Password</label>
                <Link to="/forgot-password?portal=admin" className="text-xs font-medium text-[#6B0F1A] dark:text-[#E7C9A9] hover:underline">
                  Forgot password?
                </Link>
              </div>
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
              disabled={busy || googleBusy}
              className="w-full rounded-lg bg-[#6B0F1A] px-5 py-2.5 text-sm font-semibold text-[#F8EFE6] hover:bg-[#530A13] transition-colors disabled:opacity-60"
            >
              {busy ? 'Verifying...' : 'Sign In to Admin Portal'}
            </button>
          </form>
        )}

        <p className="text-center text-xs text-ink-secondary pt-1">
          New administrator?{' '}
          <Link to="/register/admin" className="font-semibold text-[#6B0F1A] dark:text-[#E7C9A9] hover:underline">
            Create Admin Account
          </Link>
        </p>

        <div className="border-t border-hairline pt-4 space-y-2.5 text-center">
          <p className="text-[11px] text-ink-muted">Demo preview mode — no client-side password hardcoded</p>
          <button
            type="button"
            disabled={busy || googleBusy}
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

export function AdminRegisterPage() {
  const { setUser } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [inviteCodeRequired, setInviteCodeRequired] = useState(false);
  const [form, setForm] = useState({
    fullName: '',
    staffId: '',
    collegeName: 'Heritage Institute of Technology',
    department: 'Student Affairs',
    phone: '',
    email: '',
    password: '',
    confirmPassword: '',
    inviteCode: '',
  });
  const [otpStep, setOtpStep] = useState(false);
  const [otpEmail, setOtpEmail] = useState('');
  const [maskedTarget, setMaskedTarget] = useState('');
  const [previewOtp, setPreviewOtp] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    apiRequest<{ inviteCodeRequired: boolean }>('/api/auth/admin/register-config')
      .then((res) => setInviteCodeRequired(Boolean(res.inviteCodeRequired)))
      .catch(() => setInviteCodeRequired(false));
  }, []);

  const requestSignupOtp = async () => {
    setError('');
    if (form.password !== form.confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setBusy(true);
    try {
      const res = await apiRequest<{
        ok: boolean;
        email: string;
        maskedTarget: string;
        expiresInSeconds: number;
        previewOtp?: string;
      }>('/api/auth/admin/register/request-otp', {
        method: 'POST',
        body: JSON.stringify({
          fullName: form.fullName,
          staffId: form.staffId,
          collegeName: form.collegeName,
          department: form.department,
          phone: form.phone,
          email: form.email,
          password: form.password,
          inviteCode: form.inviteCode,
        }),
      });
      setOtpEmail(res.email);
      setMaskedTarget(res.maskedTarget);
      setPreviewOtp(res.previewOtp || '');
      setOtpCode('');
      setOtpStep(true);
      showToast('6-digit administrator verification OTP generated.', 'info');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send verification OTP.');
    } finally {
      setBusy(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await requestSignupOtp();
  };

  const handleVerifySignupOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const res = await apiRequest<{ user: UserProfile }>('/api/auth/admin/register/verify-otp', {
        method: 'POST',
        body: JSON.stringify({ email: otpEmail || form.email, code: otpCode }),
      });
      setUser(res.user);
      showToast('Administrator account verified and created!', 'success');
      navigate('/admin');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to verify OTP code.');
    } finally {
      setBusy(false);
    }
  };

  const handleGoogleAdminRegister = async () => {
    setError('');
    setBusy(true);
    try {
      const { idToken } = await googleSignIn();
      const res = await apiRequest<{ user: UserProfile }>('/api/auth/google', {
        method: 'POST',
        body: JSON.stringify({
          idToken,
          portal: 'admin',
          intent: 'register',
          ...(form.inviteCode.trim() ? { inviteCode: form.inviteCode.trim() } : {}),
        }),
      });
      setUser(res.user);
      showToast('Administrator account verified via Google!', 'success');
      navigate('/admin');
    } catch (err: unknown) {
      const code = typeof err === 'object' && err && 'code' in err ? String((err as { code: unknown }).code) : '';
      if (code === 'auth/popup-closed-by-user') {
        setError('Google sign-in popup was closed before finishing.');
      } else if (code === 'auth/popup-blocked') {
        setError('Pop-up blocked by browser. Please allow pop-ups and try again.');
      } else {
        setError(err instanceof Error ? err.message : 'Unable to register administrator with Google.');
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthBackdrop>
      <div className="w-full max-w-xl rounded-2xl border-2 border-[#6B0F1A]/40 bg-surface p-7 sm:p-9 space-y-6 shadow-sm">
        <div className="text-center">
          <div className="mx-auto w-12 h-12 rounded-xl bg-[#6B0F1A] text-[#F8EFE6] flex items-center justify-center">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <h1 className="mt-4 font-editorial text-3xl font-bold text-ink">
            {otpStep ? 'Verify Administrator Account' : 'Administrator Registration'}
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            {otpStep
              ? 'Enter the 6-digit OTP to verify and activate your administrator account.'
              : 'Create an audited administrator profile with Google, Phone OTP, or Email OTP.'}
          </p>
        </div>

        {error && (
          <div className="rounded-lg bg-[#FAF0F1] dark:bg-[#181818] border border-[#D17B8F] px-3.5 py-2.5 text-xs font-medium text-[#6B0F1A] dark:text-[#E5B2BE]">
            {error}
          </div>
        )}

        {inviteCodeRequired && !otpStep && (
          <div>
            <label htmlFor="adm-reg-invite" className="block text-xs font-semibold text-ink-secondary mb-1">
              Administrator Authorization Code *
            </label>
            <input
              id="adm-reg-invite"
              type="password"
              required
              value={form.inviteCode}
              onChange={(e) => setForm((p) => ({ ...p, inviteCode: e.target.value }))}
              placeholder="Enter authorization invite code"
              className="w-full rounded-lg border border-hairline bg-surface-soft px-3.5 py-2 text-sm text-ink focus:border-[#6B0F1A] focus:outline-none"
            />
          </div>
        )}

        {otpStep ? (
          <form onSubmit={handleVerifySignupOtp} className="space-y-4">
            <div className="rounded-lg border border-[#E7C9A9] dark:border-[#363636] bg-[#F9F0E5] dark:bg-[#181818] px-4 py-3 text-xs text-[#3E1F1F] dark:text-[#E7C9A9] space-y-1.5">
              <p>
                A 6-digit verification code was generated for{' '}
                <span className="font-mono font-semibold">{maskedTarget || otpEmail}</span>.
              </p>
              {previewOtp && (
                <p className="text-[11px]">
                  Preview mode (no SMTP/SMS gateway connected):{' '}
                  <span className="font-mono font-bold tracking-wider">{previewOtp}</span>
                </p>
              )}
              <p className="text-[11px] opacity-80">Code expires in 10 minutes.</p>
            </div>

            <div>
              <label htmlFor="adm-reg-otp-code" className="block text-xs font-semibold text-ink-secondary mb-1.5">
                6-Digit Verification OTP
              </label>
              <input
                id="adm-reg-otp-code"
                type="text"
                inputMode="numeric"
                pattern="\d{6}"
                maxLength={6}
                required
                autoFocus
                value={otpCode}
                onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="000000"
                className="w-full rounded-lg border border-hairline bg-surface-soft px-3.5 py-3 text-center font-mono text-xl tracking-[0.35em] text-ink focus:border-[#6B0F1A] focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={busy || otpCode.length !== 6}
              className="w-full rounded-lg bg-[#6B0F1A] px-5 py-2.5 text-sm font-semibold text-[#F8EFE6] hover:bg-[#530A13] transition-colors disabled:opacity-60"
            >
              {busy ? 'Verifying & Creating Admin...' : 'Verify & Create Admin Account'}
            </button>

            <div className="flex items-center justify-between text-xs pt-1">
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  setOtpStep(false);
                  setOtpCode('');
                  setPreviewOtp('');
                  setError('');
                }}
                className="inline-flex items-center gap-1 text-ink-muted hover:text-ink"
              >
                <ArrowLeft className="w-3.5 h-3.5" /> Back to Edit
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={requestSignupOtp}
                className="font-semibold text-[#6B0F1A] dark:text-[#E7C9A9] hover:underline disabled:opacity-60"
              >
                Resend OTP
              </button>
            </div>
          </form>
        ) : (
          <>
            <GoogleSignInButton busy={busy} onClick={handleGoogleAdminRegister} label="Continue with Google" />

            <div className="relative py-0.5">
              <div className="border-t border-hairline" />
              <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 bg-surface px-2.5 text-[11px] text-ink-muted">
                or register with
              </span>
            </div>

            <details className="rounded-xl border border-hairline bg-surface-soft/60 p-4">
              <summary className="cursor-pointer list-none flex items-center justify-center gap-2 text-xs font-semibold text-[#6B0F1A] dark:text-[#E7C9A9]">
                <Phone className="w-3.5 h-3.5" /> Continue with Phone Number (OTP)
              </summary>
              <div className="pt-4 mt-3 border-t border-hairline">
                <PhoneOtpLoginForm
                  portal="admin"
                  intent="register"
                  inviteCode={form.inviteCode.trim() || undefined}
                  allowFullName
                  onError={setError}
                  onBusyChange={setBusy}
                  onSuccess={(u) => {
                    setUser(u);
                    showToast('Administrator account verified via phone OTP!', 'success');
                    navigate('/admin');
                  }}
                />
              </div>
            </details>

            <div className="relative py-0.5">
              <div className="border-t border-hairline" />
              <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 bg-surface px-2.5 text-[11px] text-ink-muted">
                or fill in administrator details
              </span>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-ink-secondary mb-1">Full Name *</label>
                  <input
                    required
                    value={form.fullName}
                    onChange={(e) => setForm((p) => ({ ...p, fullName: e.target.value }))}
                    placeholder="Dr. Meera Nair"
                    className="w-full rounded-lg border border-hairline bg-surface-soft px-3.5 py-2 text-sm text-ink focus:border-[#6B0F1A] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-ink-secondary mb-1">Staff / Admin ID *</label>
                  <input
                    required
                    value={form.staffId}
                    onChange={(e) => setForm((p) => ({ ...p, staffId: e.target.value }))}
                    placeholder="ADM-2026-04"
                    className="w-full rounded-lg border border-hairline bg-surface-soft px-3.5 py-2 text-sm font-mono text-ink focus:border-[#6B0F1A] focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-ink-secondary mb-1">Institution Name *</label>
                  <input
                    required
                    value={form.collegeName}
                    onChange={(e) => setForm((p) => ({ ...p, collegeName: e.target.value }))}
                    className="w-full rounded-lg border border-hairline bg-surface-soft px-3.5 py-2 text-sm text-ink focus:border-[#6B0F1A] focus:outline-none"
                  />
                </div>
                <div>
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
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-ink-secondary mb-1">Work Email Address *</label>
                  <input
                    type="email"
                    required
                    value={form.email}
                    onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
                    placeholder="coordinator@scholarsync.edu"
                    className="w-full rounded-lg border border-hairline bg-surface-soft px-3.5 py-2 text-sm text-ink focus:border-[#6B0F1A] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-ink-secondary mb-1">Phone (Optional)</label>
                  <input
                    value={form.phone}
                    onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))}
                    placeholder="+91 80 2345 6799"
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

              <p className="text-[11px] text-ink-muted">
                A 6-digit OTP verification is required before activation. Account creation is recorded in the audit log.
              </p>

              <button
                type="submit"
                disabled={busy}
                className="w-full rounded-lg bg-[#6B0F1A] px-5 py-2.5 text-sm font-semibold text-[#F8EFE6] hover:bg-[#530A13] transition-colors disabled:opacity-60"
              >
                {busy ? 'Sending OTP...' : 'Send OTP & Continue'}
              </button>
            </form>
          </>
        )}

        <p className="text-center text-xs text-ink-secondary">
          Already have an admin account?{' '}
          <Link to="/login/admin" className="font-semibold text-[#6B0F1A] dark:text-[#E7C9A9] hover:underline">
            Sign in to Admin Portal
          </Link>
        </p>
      </div>
    </AuthBackdrop>
  );
}

export function ForgotPasswordPage() {
  const { search } = useLocation();
  const params = new URLSearchParams(search);
  const portal: 'student' | 'admin' = params.get('portal') === 'admin' ? 'admin' : 'student';
  const loginPath = portal === 'admin' ? '/login/admin' : '/login/student';
  const dashboardPath = portal === 'admin' ? '/admin' : '/student';

  const { setUser } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [channel, setChannel] = useState<'email' | 'phone'>(params.get('channel') === 'phone' ? 'phone' : 'email');
  const [email, setEmail] = useState(params.get('email') || '');
  const [phone, setPhone] = useState(params.get('phone') || '');
  const [otpSent, setOtpSent] = useState(false);
  const [maskedTarget, setMaskedTarget] = useState('');
  const [previewOtp, setPreviewOtp] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [resetDone, setResetDone] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);

  const handleGoogleRecover = async () => {
    setError('');
    setGoogleBusy(true);
    try {
      const { idToken } = await googleSignIn();
      const res = await apiRequest<{ user: UserProfile }>('/api/auth/google', {
        method: 'POST',
        body: JSON.stringify({ idToken, portal }),
      });
      setUser(res.user);
      showToast('Verified via Google! Signed in securely.', 'success');
      navigate(dashboardPath);
    } catch (err: unknown) {
      const code = typeof err === 'object' && err && 'code' in err ? String((err as { code: unknown }).code) : '';
      if (code === 'auth/popup-closed-by-user') {
        setError('Google sign-in popup was closed before finishing.');
      } else if (code === 'auth/popup-blocked') {
        setError('Pop-up blocked by browser. Please allow pop-ups and try again.');
      } else {
        setError(err instanceof Error ? err.message : 'Unable to verify with Google.');
      }
    } finally {
      setGoogleBusy(false);
    }
  };

  const requestResetOtp = async () => {
    setError('');
    setBusy(true);
    try {
      const payload = channel === 'phone' ? { channel: 'phone', phone } : { channel: 'email', email };
      const res = await apiRequest<{
        ok: boolean;
        channel: 'email' | 'phone';
        maskedTarget: string;
        expiresInSeconds: number;
        message: string;
        previewOtp?: string;
      }>('/api/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      setMaskedTarget(res.maskedTarget);
      setPreviewOtp(res.previewOtp || '');
      setOtpCode('');
      setOtpSent(true);
      showToast('6-digit reset OTP generated.', 'info');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to request reset code.');
    } finally {
      setBusy(false);
    }
  };

  const handleRequestSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await requestResetOtp();
  };

  const handleInlineReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setBusy(true);
    try {
      const payload =
        channel === 'phone'
          ? { channel: 'phone', phone, code: otpCode, newPassword }
          : { channel: 'email', email, code: otpCode, newPassword };
      await apiRequest('/api/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      setResetDone(true);
      showToast('Password updated successfully!', 'success');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reset password.');
    } finally {
      setBusy(false);
    }
  };

  const resetQuery = new URLSearchParams({
    channel,
    portal,
    ...(channel === 'phone' ? { phone } : { email }),
  }).toString();

  return (
    <AuthBackdrop>
      <div className="w-full max-w-md rounded-2xl border border-hairline bg-surface p-7 sm:p-8 space-y-5 shadow-sm">
        <div className="text-center">
          <h1 className="font-editorial text-3xl font-bold text-ink">Forgot Password</h1>
          <p className="mt-1 text-xs text-ink-secondary">
            {portal === 'admin'
              ? 'Recover access to your authorized administrator account.'
              : 'Recover access using Google, Email OTP, or Phone OTP.'}
          </p>
        </div>

        {error && (
          <div className="rounded-lg bg-[#FAF0F1] dark:bg-[#181818] border border-[#D17B8F] px-3.5 py-2.5 text-xs font-medium text-[#6B0F1A] dark:text-[#E5B2BE]">
            {error}
          </div>
        )}

        {resetDone ? (
          <div className="space-y-4 text-center py-2">
            <CheckCircle2 className="w-10 h-10 mx-auto text-[#6B0F1A] dark:text-[#E7C9A9]" />
            <p className="text-sm text-ink-secondary">
              Your password has been updated. You can now sign in with your new credentials.
            </p>
            <Link
              to={loginPath}
              className="inline-flex items-center justify-center rounded-lg bg-[#6B0F1A] px-5 py-2.5 text-sm font-semibold text-[#F8EFE6] hover:bg-[#530A13] transition-colors"
            >
              Return to {portal === 'admin' ? 'Admin' : 'Student'} Login
            </Link>
          </div>
        ) : (
          <>
            <GoogleSignInButton
              busy={googleBusy || busy}
              onClick={handleGoogleRecover}
              label="Continue with Google"
            />

            <div className="relative py-0.5">
              <div className="border-t border-hairline" />
              <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 bg-surface px-2.5 text-[11px] text-ink-muted">
                or reset with a 6-digit OTP
              </span>
            </div>

            {!otpSent ? (
              <form onSubmit={handleRequestSubmit} className="space-y-4">
                <div className="grid grid-cols-2 rounded-lg border border-hairline bg-surface-soft p-1 gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      setChannel('email');
                      setError('');
                    }}
                    className={`inline-flex items-center justify-center gap-1.5 rounded-md py-2 text-xs font-semibold transition-colors ${
                      channel === 'email' ? 'bg-[#6B0F1A] text-[#F8EFE6]' : 'text-ink-secondary hover:text-ink'
                    }`}
                  >
                    <Mail className="w-3.5 h-3.5" /> Email
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setChannel('phone');
                      setError('');
                    }}
                    className={`inline-flex items-center justify-center gap-1.5 rounded-md py-2 text-xs font-semibold transition-colors ${
                      channel === 'phone' ? 'bg-[#6B0F1A] text-[#F8EFE6]' : 'text-ink-secondary hover:text-ink'
                    }`}
                  >
                    <Phone className="w-3.5 h-3.5" /> Phone Number
                  </button>
                </div>

                {channel === 'email' ? (
                  <div>
                    <label htmlFor="fp-email" className="block text-xs font-semibold text-ink-secondary mb-1.5">
                      Registered Email Address
                    </label>
                    <input
                      id="fp-email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder={portal === 'admin' ? 'dean.events@scholarsync.edu' : 'you@college.edu'}
                      className="w-full rounded-lg border border-hairline bg-surface-soft px-3.5 py-2.5 text-sm text-ink focus:border-[#6B0F1A] focus:outline-none"
                    />
                  </div>
                ) : (
                  <div>
                    <label htmlFor="fp-phone" className="block text-xs font-semibold text-ink-secondary mb-1.5">
                      Registered Mobile Number
                    </label>
                    <input
                      id="fp-phone"
                      type="tel"
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+91 98450 12345"
                      className="w-full rounded-lg border border-hairline bg-surface-soft px-3.5 py-2.5 text-sm text-ink focus:border-[#6B0F1A] focus:outline-none"
                    />
                  </div>
                )}

                <button
                  type="submit"
                  disabled={busy || googleBusy}
                  className="w-full rounded-lg bg-[#6B0F1A] px-5 py-2.5 text-sm font-semibold text-[#F8EFE6] hover:bg-[#530A13] transition-colors disabled:opacity-60"
                >
                  {busy ? 'Sending OTP...' : 'Send Reset OTP'}
                </button>
              </form>
            ) : (
              <form onSubmit={handleInlineReset} className="space-y-4">
                <div className="rounded-lg border border-[#E7C9A9] dark:border-[#363636] bg-[#F9F0E5] dark:bg-[#181818] px-3.5 py-2.5 text-xs text-[#3E1F1F] dark:text-[#E7C9A9] space-y-1">
                  <p>
                    If an account matches <span className="font-mono font-semibold">{maskedTarget}</span>, enter the 6-digit reset OTP below.
                  </p>
                  {previewOtp && (
                    <p className="text-[11px]">
                      Preview mode (no {channel === 'phone' ? 'SMS' : 'SMTP'} gateway connected):{' '}
                      <span className="font-mono font-bold tracking-wider">{previewOtp}</span>
                    </p>
                  )}
                </div>

                <div>
                  <label htmlFor="fp-otp" className="block text-xs font-semibold text-ink-secondary mb-1.5">
                    6-Digit Reset OTP
                  </label>
                  <input
                    id="fp-otp"
                    type="text"
                    inputMode="numeric"
                    pattern="\d{6}"
                    maxLength={6}
                    required
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="000000"
                    className="w-full rounded-lg border border-hairline bg-surface-soft px-3.5 py-2.5 text-center font-mono text-lg tracking-[0.3em] text-ink focus:border-[#6B0F1A] focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="fp-new-pw" className="block text-xs font-semibold text-ink-secondary mb-1.5">
                    New Password
                  </label>
                  <input
                    id="fp-new-pw"
                    type="password"
                    required
                    minLength={6}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Min. 6 characters"
                    className="w-full rounded-lg border border-hairline bg-surface-soft px-3.5 py-2.5 text-sm text-ink focus:border-[#6B0F1A] focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="fp-confirm-pw" className="block text-xs font-semibold text-ink-secondary mb-1.5">
                    Confirm New Password
                  </label>
                  <input
                    id="fp-confirm-pw"
                    type="password"
                    required
                    minLength={6}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Repeat new password"
                    className="w-full rounded-lg border border-hairline bg-surface-soft px-3.5 py-2.5 text-sm text-ink focus:border-[#6B0F1A] focus:outline-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={busy || googleBusy || otpCode.length !== 6}
                  className="w-full rounded-lg bg-[#6B0F1A] px-5 py-2.5 text-sm font-semibold text-[#F8EFE6] hover:bg-[#530A13] transition-colors disabled:opacity-60"
                >
                  {busy ? 'Updating...' : 'Verify OTP & Update Password'}
                </button>

                <div className="flex items-center justify-between text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      setOtpSent(false);
                      setPreviewOtp('');
                      setOtpCode('');
                      setError('');
                    }}
                    className="text-ink-muted hover:text-ink"
                  >
                    Change {channel === 'phone' ? 'number' : 'email'}
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={requestResetOtp}
                    className="font-semibold text-[#6B0F1A] dark:text-[#E7C9A9] hover:underline"
                  >
                    Resend OTP
                  </button>
                </div>

                <p className="text-center text-[11px] text-ink-muted">
                  Prefer the dedicated reset screen?{' '}
                  <Link to={`/reset-password?${resetQuery}`} className="underline hover:text-ink">
                    Open Reset Password
                  </Link>
                </p>
              </form>
            )}

            <p className="text-center text-xs text-ink-muted pt-1">
              <Link to={loginPath} className="underline hover:text-ink">
                Back to {portal === 'admin' ? 'Admin' : 'Student'} Login
              </Link>
            </p>
          </>
        )}
      </div>
    </AuthBackdrop>
  );
}

export function ResetPasswordPage() {
  const { search } = useLocation();
  const params = new URLSearchParams(search);
  const portal: 'student' | 'admin' = params.get('portal') === 'admin' ? 'admin' : 'student';
  const loginPath = portal === 'admin' ? '/login/admin' : '/login/student';

  const { showToast } = useToast();
  const navigate = useNavigate();

  const [channel, setChannel] = useState<'email' | 'phone'>(params.get('channel') === 'phone' ? 'phone' : 'email');
  const [email, setEmail] = useState(params.get('email') || '');
  const [phone, setPhone] = useState(params.get('phone') || '');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (password !== confirm) {
      setError('Passwords do not match.');
      return;
    }
    setBusy(true);
    try {
      const payload =
        channel === 'phone'
          ? { channel: 'phone', phone, code, newPassword: password }
          : { channel: 'email', email, code, newPassword: password };
      await apiRequest('/api/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      showToast('Password reset complete. You may sign in now.', 'success');
      navigate(loginPath);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reset password.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthBackdrop>
      <div className="w-full max-w-md rounded-2xl border border-hairline bg-surface p-7 sm:p-8 space-y-5 shadow-sm">
        <div className="text-center">
          <h1 className="font-editorial text-3xl font-bold text-ink">Reset Password</h1>
          <p className="mt-1 text-xs text-ink-secondary">
            Enter your 6-digit verification OTP along with your new password.
          </p>
        </div>

        {error && (
          <div className="rounded-lg bg-[#FAF0F1] dark:bg-[#181818] border border-[#D17B8F] px-3.5 py-2.5 text-xs font-medium text-[#6B0F1A] dark:text-[#E5B2BE]">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 rounded-lg border border-hairline bg-surface-soft p-1 gap-1">
            <button
              type="button"
              onClick={() => {
                setChannel('email');
                setError('');
              }}
              className={`inline-flex items-center justify-center gap-1.5 rounded-md py-2 text-xs font-semibold transition-colors ${
                channel === 'email' ? 'bg-[#6B0F1A] text-[#F8EFE6]' : 'text-ink-secondary hover:text-ink'
              }`}
            >
              <Mail className="w-3.5 h-3.5" /> Email
            </button>
            <button
              type="button"
              onClick={() => {
                setChannel('phone');
                setError('');
              }}
              className={`inline-flex items-center justify-center gap-1.5 rounded-md py-2 text-xs font-semibold transition-colors ${
                channel === 'phone' ? 'bg-[#6B0F1A] text-[#F8EFE6]' : 'text-ink-secondary hover:text-ink'
              }`}
            >
              <Phone className="w-3.5 h-3.5" /> Phone Number
            </button>
          </div>

          {channel === 'email' ? (
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Registered email"
              className="w-full rounded-lg border border-hairline bg-surface-soft px-3.5 py-2.5 text-sm text-ink focus:border-[#6B0F1A] focus:outline-none"
            />
          ) : (
            <input
              type="tel"
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+91 98450 12345"
              className="w-full rounded-lg border border-hairline bg-surface-soft px-3.5 py-2.5 text-sm text-ink focus:border-[#6B0F1A] focus:outline-none"
            />
          )}

          <input
            type="text"
            inputMode="numeric"
            pattern="\d{6}"
            maxLength={6}
            required
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
            placeholder="6-digit OTP code"
            className="w-full rounded-lg border border-hairline bg-surface-soft px-3.5 py-2.5 text-center font-mono text-lg tracking-[0.3em] text-ink focus:border-[#6B0F1A] focus:outline-none"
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
            disabled={busy || code.length !== 6}
            className="w-full rounded-lg bg-[#6B0F1A] px-5 py-2.5 text-sm font-semibold text-[#F8EFE6] hover:bg-[#530A13] transition-colors disabled:opacity-60"
          >
            {busy ? 'Updating...' : 'Update Password'}
          </button>

          <p className="text-center text-xs text-ink-muted pt-1">
            Need a code?{' '}
            <Link to={`/forgot-password?portal=${portal}&channel=${channel}`} className="underline hover:text-ink">
              Request Reset OTP
            </Link>
          </p>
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
        <div className="mx-auto w-14 h-14 rounded-2xl bg-[#FAF0F1] dark:bg-[#181818] text-[#6B0F1A] dark:text-[#E7C9A9] flex items-center justify-center">
          <Mail className="w-7 h-7" />
        </div>
        <h1 className="font-editorial text-3xl font-bold text-ink">Verify Your Email</h1>
        <p className="text-sm text-ink-secondary leading-relaxed">
          Confirm <span className="font-semibold text-ink">{user?.email || 'your university email'}</span> to activate event notifications and certificate delivery.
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
