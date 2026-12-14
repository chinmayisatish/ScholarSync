import { ArrowLeft, Award, BookOpen, CheckCircle2, ChevronDown, Mail, MapPin, Shield, ShieldAlert, Users } from 'lucide-react';
import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useToast } from '../context/ToastContext.tsx';
import { apiRequest } from '../lib/api.ts';
import { MEDIA_ASSETS } from '../lib/assets.ts';

export function AboutPage() {
  return (
    <div className="mx-auto max-w-[1100px] px-4 sm:px-6 lg:px-8 py-12 sm:py-16 space-y-12">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
        <div className="lg:col-span-6 space-y-4">
          <h1 className="font-editorial text-4xl sm:text-5xl font-bold text-ink leading-tight">
            Built for Focused Academic Communities.
          </h1>
          <p className="text-base text-ink-secondary leading-relaxed">
            ScholarSync replaces scattered messaging groups, duplicate spreadsheets, and manual attendance sheets with one dignified, unified academic event management workspace.
          </p>
          <p className="font-editorial italic text-[#6B0F1A] dark:text-[#E7C9A9] text-lg">
            Learn. Connect. Participate. Grow.
          </p>
        </div>
        <div className="lg:col-span-6 overflow-hidden rounded-2xl border border-hairline aspect-[16/10]">
          <img
            src={MEDIA_ASSETS.campusPortalBanner}
            alt="Classical sandstone university campus at golden hour"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {[
          { icon: BookOpen, title: 'Unified Discovery', desc: 'Department seminars, hackathons, study circles, and placement clinics indexed in one searchable catalog.' },
          { icon: Users, title: 'Verified Attendance', desc: 'Atomic registration capacities, automated waitlist promotion, and instant QR check-in validation.' },
          { icon: Award, title: 'Trusted Credentials', desc: 'Formal PDF certificates issued strictly to verified attendees with public QR authenticity lookup.' },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <div key={item.title} className="rounded-xl border border-hairline bg-surface p-6">
              <Icon className="w-6 h-6 text-[#6B0F1A] dark:text-[#E7C9A9]" />
              <h2 className="mt-4 font-editorial text-xl font-semibold text-ink">{item.title}</h2>
              <p className="mt-2 text-sm text-ink-secondary leading-relaxed">{item.desc}</p>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function ContactPage() {
  const { showToast } = useToast();
  const [form, setForm] = useState({ name: '', email: '', subject: '', message: '' });
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await apiRequest<{ message: string }>('/api/contact', {
        method: 'POST',
        body: JSON.stringify(form),
      });
      showToast(res.message, 'success');
      setForm({ name: '', email: '', subject: '', message: '' });
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to send message.', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-[1000px] px-4 sm:px-6 lg:px-8 py-12 sm:py-16 grid grid-cols-1 lg:grid-cols-12 gap-10">
      <div className="lg:col-span-5 space-y-5">
        <h1 className="font-editorial text-4xl font-bold text-ink">Get in Touch</h1>
        <p className="text-sm text-ink-secondary leading-relaxed">
          Have a question about publishing a faculty event, managing attendance passes, or verifying credentials? Reach out to our coordination team.
        </p>
        <div className="space-y-3 pt-4 border-t border-hairline text-sm text-ink-secondary">
          <p className="flex items-center gap-2.5">
            <Mail className="w-4 h-4 text-[#6B0F1A] dark:text-[#E7C9A9]" />
            events@scholarsync.edu
          </p>
          <p className="flex items-center gap-2.5">
            <MapPin className="w-4 h-4 text-[#6B0F1A] dark:text-[#E7C9A9]" />
            Academic Affairs Block, Main Campus
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="lg:col-span-7 rounded-2xl border border-hairline bg-surface p-6 sm:p-8 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <input
            required
            value={form.name}
            onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
            placeholder="Full name"
            className="w-full rounded-lg border border-hairline bg-surface-soft px-3.5 py-2.5 text-sm text-ink focus:border-[#6B0F1A] focus:outline-none"
          />
          <input
            required
            type="email"
            value={form.email}
            onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
            placeholder="Email address"
            className="w-full rounded-lg border border-hairline bg-surface-soft px-3.5 py-2.5 text-sm text-ink focus:border-[#6B0F1A] focus:outline-none"
          />
        </div>
        <input
          required
          value={form.subject}
          onChange={(e) => setForm((p) => ({ ...p, subject: e.target.value }))}
          placeholder="Subject"
          className="w-full rounded-lg border border-hairline bg-surface-soft px-3.5 py-2.5 text-sm text-ink focus:border-[#6B0F1A] focus:outline-none"
        />
        <textarea
          required
          rows={5}
          value={form.message}
          onChange={(e) => setForm((p) => ({ ...p, message: e.target.value }))}
          placeholder="Write your message..."
          className="w-full rounded-lg border border-hairline bg-surface-soft px-3.5 py-2.5 text-sm text-ink focus:border-[#6B0F1A] focus:outline-none"
        />
        <button
          type="submit"
          disabled={busy}
          className="inline-flex items-center gap-2 rounded-lg bg-[#6B0F1A] px-6 py-2.5 text-sm font-semibold text-[#F8EFE6] hover:bg-[#530A13] transition-colors disabled:opacity-60"
        >
          <CheckCircle2 className="w-4 h-4" />
          {busy ? 'Sending...' : 'Send Inquiry'}
        </button>
      </form>
    </div>
  );
}

const FAQ_LIST = [
  { q: 'How do I create a student account?', a: 'Choose Get Started from the navigation bar and provide your full name, USN, college, department, semester, and email.' },
  { q: 'Where can I find my QR event pass?', a: 'Open My Registrations in the Student Portal and click View QR Pass beside any confirmed registration.' },
  { q: 'Can I cancel a registration after confirming?', a: 'Yes, according to the event cancellation policy. When a seat opens, waitlisted students are promoted automatically.' },
  { q: 'Who can issue completion certificates?', a: 'Only authorized administrators can issue certificates, and strictly for participants whose attendance has been checked in.' },
  { q: 'How does public certificate verification work?', a: 'Anyone with the certificate code or QR scan can visit /verify to confirm whether the certificate is valid or revoked.' },
];

export function FaqPage() {
  const [open, setOpen] = useState<number | null>(0);
  return (
    <div className="mx-auto max-w-3xl px-4 sm:px-6 py-14 space-y-8">
      <div className="text-center">
        <h1 className="font-editorial text-4xl font-bold text-ink">Frequently Asked Questions</h1>
        <p className="mt-2 text-sm text-ink-secondary">Quick answers for students, organizers, and visitors.</p>
      </div>
      <div className="rounded-2xl border border-hairline bg-surface divide-y divide-hairline">
        {FAQ_LIST.map((item, i) => (
          <div key={item.q} className="px-6">
            <button
              type="button"
              onClick={() => setOpen(open === i ? null : i)}
              className="w-full py-5 flex items-center justify-between gap-4 text-left"
            >
              <span className="text-sm font-semibold text-ink">{item.q}</span>
              <ChevronDown className={`w-4 h-4 text-[#6B0F1A] dark:text-[#E7C9A9] transition-transform ${open === i ? 'rotate-180' : ''}`} />
            </button>
            {open === i && <p className="pb-5 text-sm text-ink-secondary leading-relaxed">{item.a}</p>}
          </div>
        ))}
      </div>
    </div>
  );
}

export function PrivacyPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 sm:px-6 py-14 space-y-6">
      <h1 className="font-editorial text-4xl font-bold text-ink">Privacy Policy</h1>
      <p className="text-xs text-ink-muted">Last updated: Academic Year 2026</p>
      <div className="space-y-5 text-sm text-ink-secondary leading-relaxed">
        <section>
          <h2 className="font-editorial text-xl font-semibold text-ink mb-2">1. Information Collected</h2>
          <p>ScholarSync collects only the academic profile information required to manage registrations, attendance verification, and certificates: full name, university email, student ID/USN, college, department, semester, and optional phone number.</p>
        </section>
        <section>
          <h2 className="font-editorial text-xl font-semibold text-ink mb-2">2. Password & Session Security</h2>
          <p>Passwords are never stored in plain text or exposed to administrators. All preview accounts hash passwords using salted scrypt derivation and issue HTTP-only signed sessions.</p>
        </section>
        <section>
          <h2 className="font-editorial text-xl font-semibold text-ink mb-2">3. Public Verification Scope</h2>
          <p>The public certificate verification portal reveals only the holder’s name, student ID, completed event title, organizer, issuance date, and certificate status.</p>
        </section>
      </div>
    </div>
  );
}

export function TermsPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 sm:px-6 py-14 space-y-6">
      <h1 className="font-editorial text-4xl font-bold text-ink">Terms and Conditions</h1>
      <p className="text-xs text-ink-muted">Effective for the ScholarSync Academic Preview Workspace</p>
      <div className="space-y-5 text-sm text-ink-secondary leading-relaxed">
        <section>
          <h2 className="font-editorial text-xl font-semibold text-ink mb-2">1. Acceptable Academic Use</h2>
          <p>Students agree to register only for sessions they intend to attend and to release confirmed seats within the stated cancellation window so waitlisted peers may participate.</p>
        </section>
        <section>
          <h2 className="font-editorial text-xl font-semibold text-ink mb-2">2. Attendance & Certificate Integrity</h2>
          <p>Digital QR passes are personal and single-use per event. Attempting to share or reuse another student’s pass may result in revocation of attendance and certificates.</p>
        </section>
        <section>
          <h2 className="font-editorial text-xl font-semibold text-ink mb-2">3. Demonstration Environment Notice</h2>
          <p>This preview runs against local file-backed demonstration storage for showcasing workflows. Production deployments should connect an authenticated managed database such as PostgreSQL.</p>
        </section>
      </div>
    </div>
  );
}

export function AccessDeniedPage() {
  return (
    <div className="min-h-[70vh] flex items-center justify-center px-4 py-16">
      <div className="max-w-md w-full rounded-2xl border border-hairline bg-surface p-8 text-center space-y-4">
        <div className="mx-auto w-14 h-14 rounded-full bg-[#FAF0F1] dark:bg-[#361A1F] text-[#6B0F1A] dark:text-[#E5B2BE] flex items-center justify-center">
          <ShieldAlert className="w-7 h-7" />
        </div>
        <h1 className="font-editorial text-3xl font-bold text-ink">Access Denied</h1>
        <p className="text-sm text-ink-secondary leading-relaxed">
          You do not have the required permissions to view this portal. Administrator sections are restricted to authorized faculty accounts.
        </p>
        <div className="pt-2 flex flex-wrap justify-center gap-3">
          <Link to="/" className="inline-flex items-center gap-1.5 rounded-lg border border-hairline px-4 py-2 text-sm font-medium text-ink">
            <ArrowLeft className="w-4 h-4" /> Home
          </Link>
          <Link to="/login/admin" className="inline-flex items-center gap-1.5 rounded-lg bg-[#6B0F1A] px-4 py-2 text-sm font-semibold text-[#F8EFE6]">
            <Shield className="w-4 h-4" /> Admin Login
          </Link>
        </div>
      </div>
    </div>
  );
}

export function NotFoundPage() {
  return (
    <div className="min-h-[70vh] flex items-center justify-center px-4 py-16">
      <div className="max-w-md w-full text-center space-y-4">
        <p className="font-editorial text-7xl font-bold text-[#D17B8F] tabular-nums">404</p>
        <h1 className="font-editorial text-3xl font-bold text-ink">Page Not Found</h1>
        <p className="text-sm text-ink-secondary">
          The page you are looking for does not exist or may have moved.
        </p>
        <div className="pt-3">
          <Link
            to="/"
            className="inline-flex items-center gap-2 rounded-lg bg-[#6B0F1A] px-5 py-2.5 text-sm font-semibold text-[#F8EFE6]"
          >
            Return to Home
          </Link>
        </div>
      </div>
    </div>
  );
}
