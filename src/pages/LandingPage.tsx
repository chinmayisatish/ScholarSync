import {
  ArrowRight,
  Award,
  BookOpen,
  Briefcase,
  Calendar,
  CheckCircle2,
  ChevronDown,
  Code2,
  Compass,
  Layers,
  Mail,
  MapPin,
  Terminal,
  Ticket,
  Users,
} from 'lucide-react';
import { motion } from 'motion/react';
import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { EventCard } from '../components/EventCard.tsx';
import { CardGridSkeleton } from '../components/LoadingSkeleton.tsx';
import { useToast } from '../context/ToastContext.tsx';
import { apiRequest } from '../lib/api.ts';
import { MEDIA_ASSETS } from '../lib/assets.ts';
import { formatDate, formatTime } from '../lib/format.ts';
import type { AcademicEvent, EventCategory, PlatformStats } from '../types.ts';

const FAQS = [
  {
    q: 'How do I receive my digital QR event pass?',
    a: 'Once you register for an event from the Student Portal, ScholarSync immediately generates a unique registration code and scannable QR pass under My Registrations.',
  },
  {
    q: 'What happens if an event reaches full capacity?',
    a: 'If waitlisting is enabled by the organizer, you can join the waitlist. When a confirmed participant cancels, the next student in queue is promoted automatically and notified.',
  },
  {
    q: 'How are completion certificates issued and verified?',
    a: 'Certificates are issued only after your attendance is verified via QR check-in. Every certificate includes a unique code and QR link that anyone can validate on the public verification portal.',
  },
  {
    q: 'Can students register as administrators?',
    a: 'No. Student registration creates student accounts only. Administrator accounts are created separately through the Administrator Portal with OTP verification (and an authorization code when enabled) and every action is audit-logged.',
  },
];

function getCatIcon(slug: string) {
  if (slug.includes('hack')) return Code2;
  if (slug.includes('seminar')) return BookOpen;
  if (slug.includes('coding')) return Terminal;
  if (slug.includes('club') || slug.includes('cultural') || slug.includes('study')) return Users;
  if (slug.includes('career')) return Briefcase;
  return Layers;
}

export function LandingPage() {
  const { showToast } = useToast();
  const [events, setEvents] = useState<AcademicEvent[]>([]);
  const [categories, setCategories] = useState<EventCategory[]>([]);
  const [stats, setStats] = useState<PlatformStats | null>(null);
  const [activeCategory, setActiveCategory] = useState('all');
  const [loading, setLoading] = useState(true);
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [contactForm, setContactForm] = useState({ name: '', email: '', subject: '', message: '' });
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    Promise.all([
      apiRequest<{ events: AcademicEvent[] }>('/api/events?sort=upcoming'),
      apiRequest<{ categories: EventCategory[] }>('/api/categories'),
      apiRequest<{ stats: PlatformStats }>('/api/statistics'),
    ])
      .then(([evRes, catRes, stRes]) => {
        setEvents(evRes.events);
        setCategories(catRes.categories);
        setStats(stRes.stats);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const upcomingEvents = events
    .filter((e) => e.status === 'published')
    .filter((e) => activeCategory === 'all' || e.categoryId === activeCategory);

  const featuredEvent = events.find((e) => e.featured && e.status === 'published') || events[0];

  const handleContactSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await apiRequest<{ message: string }>('/api/contact', {
        method: 'POST',
        body: JSON.stringify(contactForm),
      });
      showToast(res.message, 'success');
      setContactForm({ name: '', email: '', subject: '', message: '' });
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to send message.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div>
      {/* HERO SECTION matching ScholarSync reference showcase */}
      <section className="relative overflow-hidden bg-canvas border-b border-hairline">
        <div className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8 pt-10 pb-20 lg:pt-14 lg:pb-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45 }}
              className="lg:col-span-5 space-y-6 relative z-10"
            >
              <h1 className="font-editorial text-[clamp(2.5rem,4.6vw,4rem)] font-bold leading-[1.06] tracking-tight text-ink text-balance">
                Your Next Opportunity{' '}
                <span className="italic font-semibold text-[#6B0F1A] dark:text-[#E5B2BE]">
                  Starts Here.
                </span>
              </h1>
              <p className="text-base sm:text-lg text-ink-secondary leading-relaxed max-w-md">
                Discover student events, connect with campus clubs and peers, and make every opportunity count.
              </p>
              <div className="flex flex-wrap items-center gap-3.5 pt-2">
                <Link
                  to="/events"
                  className="inline-flex items-center gap-2 rounded-full bg-[#6B0F1A] px-6 py-3 text-sm font-semibold text-[#F8EFE6] hover:bg-[#530A13] transition-colors whitespace-nowrap"
                >
                  Explore Events <ArrowRight className="w-4 h-4" />
                </Link>
                <Link
                  to="/register"
                  className="inline-flex items-center gap-2 rounded-full border border-[#6B0F1A]/40 dark:border-[#E7C9A9]/50 bg-transparent px-6 py-3 text-sm font-semibold text-[#6B0F1A] dark:text-[#E7C9A9] hover:bg-[#6B0F1A]/5 dark:hover:bg-[#E7C9A9]/10 transition-colors whitespace-nowrap"
                >
                  Join ScholarSync
                </Link>
              </div>
              <p className="text-xs text-ink-muted">
                Learn. Connect. Participate. Grow.
              </p>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.5, delay: 0.08 }}
              className="lg:col-span-7 relative"
            >
              <div className="relative overflow-hidden rounded-2xl border border-hairline bg-[#530A13] shadow-sm aspect-[16/10]">
                <img
                  src={MEDIA_ASSETS.heroStudentsCollab}
                  alt="University students collaborating around a laptop in a sunlit campus courtyard"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#3E1F1F]/25 via-transparent to-transparent" />
              </div>
            </motion.div>
          </div>
        </div>

        {/* Signature curved burgundy & champagne wave motif from reference */}
        <svg
          aria-hidden="true"
          viewBox="0 0 1440 80"
          preserveAspectRatio="none"
          className="w-full h-10 sm:h-14 block -mb-px"
        >
          <path
            d="M0,38 C320,84 960,0 1440,42 L1440,80 L0,80 Z"
            fill="#E7C9A9"
            opacity="0.45"
          />
          <path
            d="M0,52 C380,88 920,16 1440,56 L1440,80 L0,80 Z"
            fill="#6B0F1A"
          />
        </svg>
      </section>

      {/* PLATFORM STATISTICS strip (database/store-backed) */}
      <section className="bg-[#6B0F1A] text-[#F8EFE6] py-10">
        <div className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-8 text-center">
            <div>
              <p className="font-editorial text-3xl sm:text-4xl font-bold tabular-nums text-[#F8EFE6]">
                {stats?.publishedEvents ?? '—'}
              </p>
              <p className="mt-1 text-xs sm:text-sm text-[#E7C9A9]">Published Events</p>
            </div>
            <div>
              <p className="font-editorial text-3xl sm:text-4xl font-bold tabular-nums text-[#F8EFE6]">
                {stats?.registeredStudents ?? '—'}
              </p>
              <p className="mt-1 text-xs sm:text-sm text-[#E7C9A9]">Registered Students</p>
            </div>
            <div>
              <p className="font-editorial text-3xl sm:text-4xl font-bold tabular-nums text-[#F8EFE6]">
                {stats?.completedEvents ?? '—'}
              </p>
              <p className="mt-1 text-xs sm:text-sm text-[#E7C9A9]">Completed Events</p>
            </div>
            <div>
              <p className="font-editorial text-3xl sm:text-4xl font-bold tabular-nums text-[#F8EFE6]">
                {stats?.certificatesIssued ?? '—'}
              </p>
              <p className="mt-1 text-xs sm:text-sm text-[#E7C9A9]">Certificates Issued</p>
            </div>
          </div>
          {stats?.isDemoData && (
            <p className="mt-5 text-center text-[11px] text-[#F8EFE6]/65">
              Live counts computed from seeded demonstration student event records.
            </p>
          )}
        </div>
      </section>

      {/* UPCOMING EVENTS with category filter tabs */}
      <section className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8 py-16 sm:py-20">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-8">
          <div>
            <h2 className="font-editorial text-3xl sm:text-4xl font-bold text-ink">
              Upcoming Student Events
            </h2>
            <p className="mt-2 text-sm sm:text-base text-ink-secondary">
              Workshops, hackathons, seminars, cultural club showcases, and career fairs curated across campus.
            </p>
          </div>
          <Link
            to="/events"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#6B0F1A] dark:text-[#E7C9A9] hover:gap-2.5 transition-all whitespace-nowrap shrink-0"
          >
            View All Events <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        {/* Interactive filter control buttons */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-2 mb-8">
          <button
            type="button"
            onClick={() => setActiveCategory('all')}
            className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              activeCategory === 'all'
                ? 'bg-[#6B0F1A] text-[#F8EFE6]'
                : 'bg-surface border border-hairline text-ink-secondary hover:text-ink'
            }`}
          >
            All Categories
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setActiveCategory(cat.id)}
              className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                activeCategory === cat.id
                  ? 'bg-[#6B0F1A] text-[#F8EFE6]'
                  : 'bg-surface border border-hairline text-ink-secondary hover:text-ink'
              }`}
            >
              {cat.name}
            </button>
          ))}
        </div>

        {loading ? (
          <CardGridSkeleton count={3} />
        ) : upcomingEvents.length === 0 ? (
          <div className="rounded-xl border border-hairline bg-surface p-12 text-center">
            <p className="font-editorial text-xl text-ink">No upcoming events in this category</p>
            <button
              type="button"
              onClick={() => setActiveCategory('all')}
              className="mt-4 rounded-lg bg-[#6B0F1A] px-4 py-2 text-xs font-semibold text-[#F8EFE6]"
            >
              Show All Events
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {upcomingEvents.slice(0, 6).map((ev) => (
              <EventCard key={ev.id} event={ev} to={`/events/${ev.id}`} />
            ))}
          </div>
        )}
      </section>

      {/* FEATURED EVENT SPOTLIGHT */}
      {featuredEvent && (
        <section className="bg-surface-soft border-y border-hairline py-16 sm:py-20">
          <div className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
              <div className="lg:col-span-7 overflow-hidden rounded-2xl border border-hairline aspect-[16/10] bg-[#530A13]">
                <img
                  src={featuredEvent.coverImageUrl || MEDIA_ASSETS.eventAiWorkshop}
                  alt={featuredEvent.title}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="lg:col-span-5 space-y-5">
                <p className="text-xs font-semibold text-[#8C4152] dark:text-[#E5B2BE]">
                  Featured Session · {featuredEvent.categoryName}
                </p>
                <h2 className="font-editorial text-3xl sm:text-4xl font-bold text-ink leading-tight">
                  {featuredEvent.title}
                </h2>
                <p className="text-sm sm:text-base text-ink-secondary leading-relaxed">
                  {featuredEvent.description}
                </p>
                <div className="space-y-2 text-sm text-ink-secondary tabular-nums pt-2 border-t border-hairline">
                  <p className="flex items-center gap-2">
                    <Calendar className="w-4 h-4 text-[#6B0F1A] dark:text-[#E7C9A9]" />
                    {formatDate(featuredEvent.startAt)} · {formatTime(featuredEvent.startAt)}
                  </p>
                  <p className="flex items-center gap-2">
                    <MapPin className="w-4 h-4 text-[#6B0F1A] dark:text-[#E7C9A9]" />
                    {featuredEvent.venue}
                  </p>
                  <p className="flex items-center gap-2">
                    <Users className="w-4 h-4 text-[#6B0F1A] dark:text-[#E7C9A9]" />
                    {featuredEvent.remainingSeats ?? featuredEvent.capacity} seats remaining
                  </p>
                </div>
                <div className="pt-2">
                  <Link
                    to={`/events/${featuredEvent.id}`}
                    className="inline-flex items-center gap-2 rounded-lg bg-[#6B0F1A] px-5 py-2.5 text-sm font-semibold text-[#F8EFE6] hover:bg-[#530A13] transition-colors"
                  >
                    Reserve Your Seat <ArrowRight className="w-4 h-4" />
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* EVENT CATEGORIES */}
      <section className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8 py-16 sm:py-20">
        <div className="text-center max-w-xl mx-auto mb-10">
          <h2 className="font-editorial text-3xl sm:text-4xl font-bold text-ink">
            Browse by Event Category
          </h2>
          <p className="mt-2 text-sm sm:text-base text-ink-secondary">
            Every opportunity is organized cleanly so you never miss a relevant session.
          </p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {categories.map((cat) => {
            const Icon = getCatIcon(cat.slug);
            return (
              <Link
                key={cat.id}
                to={`/events?category=${cat.id}`}
                className="group rounded-xl border border-hairline bg-surface p-6 transition-colors hover:border-[#6B0F1A]/50 dark:hover:border-[#E7C9A9]/50"
              >
                <div className="w-11 h-11 rounded-lg bg-[#FAF0F1] dark:bg-[#181818] text-[#6B0F1A] dark:text-[#E7C9A9] flex items-center justify-center">
                  <Icon className="w-5 h-5" />
                </div>
                <h3 className="mt-4 font-editorial text-xl font-semibold text-ink group-hover:text-[#6B0F1A] dark:group-hover:text-[#E5B2BE] transition-colors">
                  {cat.name}
                </h3>
                <p className="mt-1.5 text-sm text-ink-secondary leading-relaxed">{cat.description}</p>
              </Link>
            );
          })}
        </div>
      </section>

      {/* HOW IT WORKS */}
      <section className="bg-surface-muted/60 border-y border-hairline py-16 sm:py-20">
        <div className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-xl mx-auto mb-12">
            <h2 className="font-editorial text-3xl sm:text-4xl font-bold text-ink">
              How ScholarSync Works
            </h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {[
              {
                num: '01',
                title: 'Discover an Event',
                desc: 'Browse upcoming workshops, seminars, hackathons, cultural club events, and career fairs filtered by department and schedule.',
              },
              {
                num: '02',
                title: 'Register & Get Your QR Pass',
                desc: 'Secure your seat atomically with zero overbooking and receive an instant digital pass for venue check-in.',
              },
              {
                num: '03',
                title: 'Attend & Earn Recognition',
                desc: 'Have your attendance verified at check-in and download verifiable completion certificates anytime.',
              },
            ].map((step) => (
              <div key={step.num} className="rounded-xl border border-hairline bg-surface p-6">
                <p className="font-editorial text-3xl font-bold text-[#D17B8F] tabular-nums">{step.num}</p>
                <h3 className="mt-3 font-editorial text-xl font-semibold text-ink">{step.title}</h3>
                <p className="mt-2 text-sm text-ink-secondary leading-relaxed">{step.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* WHY CHOOSE SCHOLARSYNC? matching bottom-right card of reference showcase */}
      <section className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8 py-16 sm:py-20">
        <div className="text-center mb-12">
          <h2 className="font-editorial text-3xl sm:text-4xl font-bold text-ink">
            Why Choose ScholarSync?
          </h2>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {[
            { icon: Compass, title: 'Discover Student Events', desc: 'Replace scattered spreadsheets and group messages with a single verified campus catalog.' },
            { icon: Award, title: 'Track Progress & Earn Certificates', desc: 'QR-verified attendance unlocks formal certificates with public verification.' },
            { icon: Users, title: 'Connect with Peers & Clubs', desc: 'Meet faculty mentors, club leaders, and fellow students across every department.' },
            { icon: Ticket, title: 'Plan Your Campus Journey', desc: 'Export events to your calendar and track preparation inside the event planner.' },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.title} className="rounded-xl border border-hairline bg-surface-soft p-6 text-center">
                <div className="mx-auto w-12 h-12 rounded-xl bg-[#FAF0F1] dark:bg-[#181818] text-[#6B0F1A] dark:text-[#E7C9A9] flex items-center justify-center">
                  <Icon className="w-6 h-6" />
                </div>
                <h3 className="mt-4 font-sans text-sm font-bold text-ink leading-snug">{item.title}</h3>
                <p className="mt-2 text-xs text-ink-secondary leading-relaxed">{item.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* CALENDAR PREVIEW */}
      <section className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8 pb-16 sm:pb-20">
        <div className="rounded-2xl border border-hairline bg-surface p-6 sm:p-10 flex flex-col lg:flex-row lg:items-center justify-between gap-8">
          <div className="max-w-lg">
            <h2 className="font-editorial text-3xl font-bold text-ink">
              Plan Your Term at a Glance
            </h2>
            <p className="mt-2.5 text-sm text-ink-secondary leading-relaxed">
              Switch between monthly, weekly, and daily schedules and export your selected student events directly to your personal calendar via ICS.
            </p>
            <div className="mt-5 flex flex-wrap gap-3">
              <Link
                to="/calendar"
                className="inline-flex items-center gap-2 rounded-lg bg-[#6B0F1A] px-5 py-2.5 text-sm font-semibold text-[#F8EFE6] hover:bg-[#530A13] transition-colors"
              >
                Open Full Calendar <Calendar className="w-4 h-4" />
              </Link>
              <Link
                to="/verify"
                className="inline-flex items-center gap-2 rounded-lg border border-hairline px-5 py-2.5 text-sm font-medium text-ink hover:bg-surface-muted transition-colors"
              >
                Verify a Certificate
              </Link>
            </div>
          </div>
          <div className="w-full lg:w-[440px] divide-y divide-hairline border border-hairline rounded-xl bg-surface-soft overflow-hidden">
            {events.filter((e) => e.status === 'published').slice(0, 3).map((ev) => (
              <Link
                key={ev.id}
                to={`/events/${ev.id}`}
                className="flex items-center gap-4 px-5 py-4 hover:bg-surface-muted transition-colors"
              >
                <div className="w-12 text-center shrink-0">
                  <p className="text-[11px] font-semibold text-[#AD586C]">
                    {new Date(ev.startAt).toLocaleDateString('en-IN', { month: 'short' })}
                  </p>
                  <p className="font-editorial text-2xl font-bold text-ink leading-none tabular-nums">
                    {new Date(ev.startAt).getDate()}
                  </p>
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-ink truncate">{ev.title}</p>
                  <p className="text-xs text-ink-muted truncate tabular-nums">
                    {formatTime(ev.startAt)} · {ev.venue}
                  </p>
                </div>
                <ArrowRight className="w-4 h-4 text-ink-muted shrink-0" />
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* FAQ & CONTACT */}
      <section className="bg-surface-soft border-t border-hairline py-16 sm:py-20">
        <div className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-12">
          <div className="lg:col-span-6">
            <h2 className="font-editorial text-3xl font-bold text-ink">Frequently Asked Questions</h2>
            <div className="mt-6 divide-y divide-hairline border-y border-hairline">
              {FAQS.map((item, idx) => (
                <div key={item.q}>
                  <button
                    type="button"
                    onClick={() => setOpenFaq(openFaq === idx ? null : idx)}
                    className="w-full py-4 flex items-center justify-between gap-4 text-left"
                  >
                    <span className="text-sm font-semibold text-ink">{item.q}</span>
                    <ChevronDown
                      className={`w-4 h-4 text-[#6B0F1A] dark:text-[#E7C9A9] shrink-0 transition-transform ${
                        openFaq === idx ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  {openFaq === idx && (
                    <p className="pb-4 text-sm text-ink-secondary leading-relaxed">{item.a}</p>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="rounded-2xl border border-hairline bg-surface p-6 sm:p-8">
              <div className="flex items-center gap-2.5 text-[#6B0F1A] dark:text-[#E7C9A9]">
                <Mail className="w-5 h-5" />
                <h2 className="font-editorial text-2xl font-bold text-ink">Contact the Events Office</h2>
              </div>
              <p className="mt-1.5 text-sm text-ink-secondary">
                Questions about hosting a department seminar or verifying a certificate? Send us a note.
              </p>
              <form onSubmit={handleContactSubmit} className="mt-6 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <input
                    required
                    value={contactForm.name}
                    onChange={(e) => setContactForm((p) => ({ ...p, name: e.target.value }))}
                    placeholder="Your full name"
                    className="w-full rounded-lg border border-hairline bg-surface-soft px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-muted focus:border-[#6B0F1A] focus:outline-none"
                  />
                  <input
                    required
                    type="email"
                    value={contactForm.email}
                    onChange={(e) => setContactForm((p) => ({ ...p, email: e.target.value }))}
                    placeholder="Email address"
                    className="w-full rounded-lg border border-hairline bg-surface-soft px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-muted focus:border-[#6B0F1A] focus:outline-none"
                  />
                </div>
                <input
                  required
                  value={contactForm.subject}
                  onChange={(e) => setContactForm((p) => ({ ...p, subject: e.target.value }))}
                  placeholder="Subject"
                  className="w-full rounded-lg border border-hairline bg-surface-soft px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-muted focus:border-[#6B0F1A] focus:outline-none"
                />
                <textarea
                  required
                  rows={3}
                  value={contactForm.message}
                  onChange={(e) => setContactForm((p) => ({ ...p, message: e.target.value }))}
                  placeholder="How can we help?"
                  className="w-full rounded-lg border border-hairline bg-surface-soft px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-muted focus:border-[#6B0F1A] focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#6B0F1A] px-5 py-2.5 text-sm font-semibold text-[#F8EFE6] hover:bg-[#530A13] transition-colors disabled:opacity-60"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  {submitting ? 'Sending...' : 'Send Message'}
                </button>
              </form>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
