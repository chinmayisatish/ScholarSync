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
  LayoutGrid,
  List,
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
  const [timeframe, setTimeframe] = useState<'upcoming' | 'past'>('upcoming');
  const [feedView, setFeedView] = useState<'timeline' | 'grid'>('timeline');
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

  const publishedEvents = events.filter((e) => e.status === 'published');
  const pastEvents = events
    .filter((e) => e.status === 'completed')
    .sort((a, b) => new Date(b.startAt).getTime() - new Date(a.startAt).getTime());

  const timeframeEvents = timeframe === 'upcoming' ? publishedEvents : pastEvents;
  const visibleEvents = timeframeEvents.filter((e) => activeCategory === 'all' || e.categoryId === activeCategory);

  const groupedByDate = visibleEvents.reduce<Array<{ dateKey: string; dateLabel: string; weekday: string; items: AcademicEvent[] }>>((groups, ev) => {
    const d = new Date(ev.startAt);
    const dateKey = d.toISOString().slice(0, 10);
    let group = groups.find((g) => g.dateKey === dateKey);
    if (!group) {
      group = {
        dateKey,
        dateLabel: d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }),
        weekday: d.toLocaleDateString('en-IN', { weekday: 'long' }),
        items: [],
      };
      groups.push(group);
    }
    group.items.push(ev);
    return groups;
  }, []);

  const featuredEvent = publishedEvents.find((e) => e.featured) || publishedEvents[0] || events[0];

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
              {featuredEvent ? (
                <Link
                  to={`/events/${featuredEvent.id}`}
                  className="group inline-flex items-center gap-2 text-xs text-ink-secondary hover:text-[#6B0F1A] dark:hover:text-[#E7C9A9] transition-colors"
                >
                  <span className="font-semibold text-[#6B0F1A] dark:text-[#E5B2BE]">Up next:</span>
                  <span className="underline underline-offset-4 decoration-hairline group-hover:decoration-current">
                    {featuredEvent.title}
                  </span>
                  <ArrowRight className="w-3.5 h-3.5 shrink-0 transition-transform group-hover:translate-x-0.5" />
                </Link>
              ) : (
                <p className="text-xs text-ink-muted">
                  Learn. Connect. Participate. Grow.
                </p>
              )}
            </motion.div>

            <motion.div
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.5, delay: 0.08 }}
              className="lg:col-span-7 relative"
            >
              <Link
                to={featuredEvent ? `/events/${featuredEvent.id}` : '/events'}
                aria-label={featuredEvent ? `Open featured event: ${featuredEvent.title}` : 'Explore events'}
                className="group block relative overflow-hidden rounded-2xl border border-hairline bg-[#530A13] shadow-sm aspect-[16/10]"
              >
                <img
                  src={featuredEvent?.coverImageUrl || MEDIA_ASSETS.heroStudentsCollab}
                  alt={featuredEvent?.title || 'University students collaborating around a laptop in a sunlit campus courtyard'}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.02]"
                />
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#231010]/75 via-[#231010]/15 to-transparent" />
                {featuredEvent && (
                  <div className="absolute inset-x-0 bottom-0 p-5 sm:p-6 flex items-end justify-between gap-4 text-[#F8EFE6]">
                    <div className="min-w-0">
                      <p className="text-[11px] font-semibold text-[#E7C9A9]">
                        {featuredEvent.categoryName} · {formatDate(featuredEvent.startAt)} · {formatTime(featuredEvent.startAt)}
                      </p>
                      <p className="mt-0.5 font-editorial text-lg sm:text-2xl font-bold leading-tight truncate">
                        {featuredEvent.title}
                      </p>
                      <p className="mt-0.5 text-xs text-[#F8EFE6]/80 truncate">
                        {featuredEvent.venue} · {featuredEvent.remainingSeats ?? featuredEvent.capacity} seats left
                      </p>
                    </div>
                    <span className="shrink-0 inline-flex items-center gap-1.5 rounded-full bg-[#F8EFE6] px-4 py-2 text-xs font-semibold text-[#6B0F1A] group-hover:bg-[#E7C9A9] transition-colors">
                      View Event <ArrowRight className="w-3.5 h-3.5" />
                    </span>
                  </div>
                )}
              </Link>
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

      {/* PLATFORM STATISTICS strip — every metric links directly to its live view */}
      <section className="bg-[#6B0F1A] text-[#F8EFE6] py-10">
        <div className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-6 text-center">
            <Link to="/events?timeframe=upcoming" className="group rounded-xl py-2 hover:bg-[#F8EFE6]/8 transition-colors">
              <p className="font-editorial text-3xl sm:text-4xl font-bold tabular-nums text-[#F8EFE6]">
                {stats?.publishedEvents ?? '—'}
              </p>
              <p className="mt-1 text-xs sm:text-sm text-[#E7C9A9] group-hover:underline">Published Events</p>
            </Link>
            <Link to="/register" className="group rounded-xl py-2 hover:bg-[#F8EFE6]/8 transition-colors">
              <p className="font-editorial text-3xl sm:text-4xl font-bold tabular-nums text-[#F8EFE6]">
                {stats?.registeredStudents ?? '—'}
              </p>
              <p className="mt-1 text-xs sm:text-sm text-[#E7C9A9] group-hover:underline">Registered Students</p>
            </Link>
            <Link to="/events?timeframe=past" className="group rounded-xl py-2 hover:bg-[#F8EFE6]/8 transition-colors">
              <p className="font-editorial text-3xl sm:text-4xl font-bold tabular-nums text-[#F8EFE6]">
                {stats?.completedEvents ?? '—'}
              </p>
              <p className="mt-1 text-xs sm:text-sm text-[#E7C9A9] group-hover:underline">Completed Events</p>
            </Link>
            <Link to="/verify" className="group rounded-xl py-2 hover:bg-[#F8EFE6]/8 transition-colors">
              <p className="font-editorial text-3xl sm:text-4xl font-bold tabular-nums text-[#F8EFE6]">
                {stats?.certificatesIssued ?? '—'}
              </p>
              <p className="mt-1 text-xs sm:text-sm text-[#E7C9A9] group-hover:underline">Certificates Issued</p>
            </Link>
          </div>
          {stats?.isDemoData && (
            <p className="mt-5 text-center text-[11px] text-[#F8EFE6]/65">
              Live counts computed from seeded demonstration student event records.
            </p>
          )}
        </div>
      </section>

      {/* LUMA-STYLE EVENT FEED (Timeline / Grid + Upcoming / Past) */}
      <section className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8 py-16 sm:py-20">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-8">
          <div>
            <h2 className="font-editorial text-3xl sm:text-4xl font-bold text-ink">
              {timeframe === 'upcoming' ? 'Upcoming Student Events' : 'Past Student Events'}
            </h2>
            <p className="mt-2 text-sm sm:text-base text-ink-secondary">
              Browse every campus event chronologically, reserve a QR pass, or explore past sessions.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <div className="inline-flex rounded-lg border border-hairline bg-surface p-1">
              <button
                type="button"
                onClick={() => setTimeframe('upcoming')}
                className={`px-3.5 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                  timeframe === 'upcoming' ? 'bg-[#6B0F1A] text-[#F8EFE6]' : 'text-ink-secondary hover:text-ink'
                }`}
              >
                Upcoming ({publishedEvents.length})
              </button>
              <button
                type="button"
                onClick={() => setTimeframe('past')}
                className={`px-3.5 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                  timeframe === 'past' ? 'bg-[#6B0F1A] text-[#F8EFE6]' : 'text-ink-secondary hover:text-ink'
                }`}
              >
                Past ({pastEvents.length})
              </button>
            </div>
            <div className="inline-flex rounded-lg border border-hairline bg-surface p-1">
              <button
                type="button"
                onClick={() => setFeedView('timeline')}
                aria-label="Timeline view"
                className={`p-1.5 rounded-md transition-colors ${
                  feedView === 'timeline' ? 'bg-[#6B0F1A] text-[#F8EFE6]' : 'text-ink-muted hover:text-ink'
                }`}
              >
                <List className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setFeedView('grid')}
                aria-label="Grid view"
                className={`p-1.5 rounded-md transition-colors ${
                  feedView === 'grid' ? 'bg-[#6B0F1A] text-[#F8EFE6]' : 'text-ink-muted hover:text-ink'
                }`}
              >
                <LayoutGrid className="w-4 h-4" />
              </button>
            </div>
            <Link
              to={`/events?timeframe=${timeframe}`}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#6B0F1A] dark:text-[#E7C9A9] hover:gap-2.5 transition-all whitespace-nowrap shrink-0"
            >
              View All <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>

        {/* Category filter tabs with live counts */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-2 mb-8">
          <button
            type="button"
            onClick={() => setActiveCategory('all')}
            className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 tabular-nums ${
              activeCategory === 'all'
                ? 'bg-[#6B0F1A] text-[#F8EFE6]'
                : 'bg-surface border border-hairline text-ink-secondary hover:text-ink'
            }`}
          >
            All Categories · {timeframeEvents.length}
          </button>
          {categories.map((cat) => {
            const count = timeframeEvents.filter((e) => e.categoryId === cat.id).length;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setActiveCategory(cat.id)}
                className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                  activeCategory === cat.id
                    ? 'bg-[#6B0F1A] text-[#F8EFE6]'
                    : 'bg-surface border border-hairline text-ink-secondary hover:text-ink'
                }`}
              >
                {cat.name} · {count}
              </button>
            );
          })}
        </div>

        {loading ? (
          <CardGridSkeleton count={3} />
        ) : visibleEvents.length === 0 ? (
          <div className="rounded-xl border border-hairline bg-surface p-12 text-center">
            <p className="font-editorial text-xl text-ink">No {timeframe} events in this category</p>
            <button
              type="button"
              onClick={() => {
                setActiveCategory('all');
                setTimeframe(timeframe === 'upcoming' ? 'past' : 'upcoming');
              }}
              className="mt-4 rounded-lg bg-[#6B0F1A] px-4 py-2 text-xs font-semibold text-[#F8EFE6]"
            >
              Browse {timeframe === 'upcoming' ? 'Past' : 'Upcoming'} Events
            </button>
          </div>
        ) : feedView === 'timeline' ? (
          <div className="space-y-8">
            {groupedByDate.map((group) => (
              <div key={group.dateKey} className="grid grid-cols-1 md:grid-cols-12 gap-4 md:gap-8">
                {/* Date rail */}
                <div className="md:col-span-3 md:text-right md:pr-4 md:pt-1 flex md:flex-col items-baseline gap-2 md:gap-0.5 tabular-nums">
                  <p className="font-editorial text-xl font-bold text-ink">{group.dateLabel}</p>
                  <p className="text-xs font-medium text-ink-muted">{group.weekday}</p>
                </div>
                {/* Event cards along hairline rail */}
                <div className="md:col-span-9 space-y-4 md:border-l md:border-hairline md:pl-8 relative">
                  <span
                    aria-hidden="true"
                    className="hidden md:block absolute -left-[5px] top-3 w-2.5 h-2.5 rounded-full bg-[#6B0F1A] dark:bg-[#D17B8F] ring-4 ring-[var(--bg-canvas)]"
                  />
                  {group.items.map((ev) => {
                    const remaining = ev.remainingSeats ?? ev.capacity;
                    return (
                      <article
                        key={ev.id}
                        className="group flex flex-col sm:flex-row sm:items-center gap-4 sm:gap-5 rounded-2xl border border-hairline bg-surface p-4 sm:p-5 transition-all hover:border-strong"
                      >
                        <div className="flex-1 min-w-0 space-y-2">
                          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs tabular-nums">
                            <span className="font-semibold text-[#6B0F1A] dark:text-[#E5B2BE]">
                              {formatTime(ev.startAt)}
                            </span>
                            <span className="text-ink-muted" aria-hidden="true">·</span>
                            <Link
                              to={`/events?category=${ev.categoryId}`}
                              className="text-ink-secondary hover:text-[#6B0F1A] dark:hover:text-[#E7C9A9] hover:underline"
                            >
                              {ev.categoryName}
                            </Link>
                            <span className="text-ink-muted" aria-hidden="true">·</span>
                            <span className="text-ink-muted">
                              {ev.isPaid ? `₹${ev.priceInr}` : 'Free'}
                            </span>
                          </div>

                          <Link to={`/events/${ev.id}`} className="block">
                            <h3 className="font-editorial text-xl sm:text-2xl font-bold text-ink leading-snug group-hover:text-[#6B0F1A] dark:group-hover:text-[#E5B2BE] transition-colors">
                              {ev.title}
                            </h3>
                          </Link>

                          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-secondary">
                            <Link
                              to={`/events?q=${encodeURIComponent(ev.organizer)}`}
                              className="hover:text-ink hover:underline"
                            >
                              By {ev.organizer}
                            </Link>
                            <span className="inline-flex items-center gap-1.5">
                              <MapPin className="w-3.5 h-3.5 text-[#AD586C] shrink-0" />
                              {ev.venue}
                            </span>
                            <span className="inline-flex items-center gap-1.5 tabular-nums">
                              <Users className="w-3.5 h-3.5 text-[#9D764F] dark:text-[#E7C9A9] shrink-0" />
                              {ev.status === 'completed'
                                ? 'Completed'
                                : remaining === 0
                                  ? ev.waitlistEnabled
                                    ? 'Waitlist open'
                                    : 'Full'
                                  : `${remaining} seats left`}
                            </span>
                          </div>

                          <div className="pt-1">
                            <Link
                              to={`/events/${ev.id}`}
                              className="inline-flex items-center gap-1.5 rounded-lg bg-[#6B0F1A] px-3.5 py-1.5 text-xs font-semibold text-[#F8EFE6] hover:bg-[#530A13] transition-colors"
                            >
                              {ev.status === 'completed' ? 'View Recap' : remaining === 0 && ev.waitlistEnabled ? 'Join Waitlist' : 'Register'}
                              <ArrowRight className="w-3.5 h-3.5" />
                            </Link>
                          </div>
                        </div>

                        <Link
                          to={`/events/${ev.id}`}
                          className="w-full sm:w-40 md:w-44 aspect-[16/10] sm:aspect-square rounded-xl overflow-hidden border border-hairline shrink-0 bg-surface-muted block"
                        >
                          <img
                            src={ev.coverImageUrl || MEDIA_ASSETS.eventAiWorkshop}
                            alt={ev.title}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                          />
                        </Link>
                      </article>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {visibleEvents.map((ev) => (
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
            const catEvents = events.filter((e) => e.categoryId === cat.id);
            const nextEv = catEvents.find((e) => e.status === 'published') || catEvents[0];
            return (
              <div
                key={cat.id}
                className="group flex flex-col rounded-xl border border-hairline bg-surface p-6 transition-colors hover:border-[#6B0F1A]/50 dark:hover:border-[#E7C9A9]/50"
              >
                <div className="flex items-center justify-between gap-2">
                  <Link
                    to={`/events?category=${cat.id}`}
                    className="w-11 h-11 rounded-lg bg-[#FAF0F1] dark:bg-[#181818] text-[#6B0F1A] dark:text-[#E7C9A9] flex items-center justify-center"
                  >
                    <Icon className="w-5 h-5" />
                  </Link>
                  <span className="text-xs font-semibold text-ink-muted tabular-nums">
                    {catEvents.length} {catEvents.length === 1 ? 'event' : 'events'}
                  </span>
                </div>
                <Link to={`/events?category=${cat.id}`} className="mt-4 block">
                  <h3 className="font-editorial text-xl font-semibold text-ink group-hover:text-[#6B0F1A] dark:group-hover:text-[#E5B2BE] transition-colors">
                    {cat.name}
                  </h3>
                  <p className="mt-1.5 text-sm text-ink-secondary leading-relaxed">{cat.description}</p>
                </Link>
                {nextEv && (
                  <Link
                    to={`/events/${nextEv.id}`}
                    className="mt-auto pt-4 border-t border-hairline flex items-center justify-between gap-2 text-xs font-semibold text-[#6B0F1A] dark:text-[#E7C9A9] hover:underline"
                  >
                    <span className="truncate">{nextEv.title}</span>
                    <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                  </Link>
                )}
              </div>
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
                to: '/events',
                cta: 'Browse Events',
              },
              {
                num: '02',
                title: 'Register & Get Your QR Pass',
                desc: 'Secure your seat atomically with zero overbooking and receive an instant digital pass for venue check-in.',
                to: '/register',
                cta: 'Create Account',
              },
              {
                num: '03',
                title: 'Attend & Earn Recognition',
                desc: 'Have your attendance verified at check-in and download verifiable completion certificates anytime.',
                to: '/verify',
                cta: 'Verify Certificate',
              },
            ].map((step) => (
              <Link
                key={step.num}
                to={step.to}
                className="group flex flex-col rounded-xl border border-hairline bg-surface p-6 transition-colors hover:border-[#6B0F1A]/50 dark:hover:border-[#E7C9A9]/50"
              >
                <p className="font-editorial text-3xl font-bold text-[#D17B8F] tabular-nums">{step.num}</p>
                <h3 className="mt-3 font-editorial text-xl font-semibold text-ink group-hover:text-[#6B0F1A] dark:group-hover:text-[#E5B2BE] transition-colors">
                  {step.title}
                </h3>
                <p className="mt-2 text-sm text-ink-secondary leading-relaxed">{step.desc}</p>
                <span className="mt-auto pt-4 inline-flex items-center gap-1 text-xs font-semibold text-[#6B0F1A] dark:text-[#E7C9A9]">
                  {step.cta} <ArrowRight className="w-3.5 h-3.5" />
                </span>
              </Link>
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
            { icon: Compass, title: 'Discover Student Events', desc: 'Replace scattered spreadsheets and group messages with a single verified campus catalog.', to: '/events' },
            { icon: Award, title: 'Track Progress & Earn Certificates', desc: 'QR-verified attendance unlocks formal certificates with public verification.', to: '/verify' },
            { icon: Users, title: 'Connect with Peers & Clubs', desc: 'Meet faculty mentors, club leaders, and fellow students across every department.', to: '/events?category=cat_study' },
            { icon: Ticket, title: 'Plan Your Campus Journey', desc: 'Export events to your calendar and track preparation inside the event planner.', to: '/calendar' },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.title}
                to={item.to}
                className="group rounded-xl border border-hairline bg-surface-soft p-6 text-center transition-colors hover:border-[#6B0F1A]/50 dark:hover:border-[#E7C9A9]/50"
              >
                <div className="mx-auto w-12 h-12 rounded-xl bg-[#FAF0F1] dark:bg-[#181818] text-[#6B0F1A] dark:text-[#E7C9A9] flex items-center justify-center">
                  <Icon className="w-6 h-6" />
                </div>
                <h3 className="mt-4 font-sans text-sm font-bold text-ink leading-snug group-hover:text-[#6B0F1A] dark:group-hover:text-[#E5B2BE] transition-colors">
                  {item.title}
                </h3>
                <p className="mt-2 text-xs text-ink-secondary leading-relaxed">{item.desc}</p>
              </Link>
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
          <div className="w-full lg:w-[460px] divide-y divide-hairline border border-hairline rounded-xl bg-surface-soft overflow-hidden">
            {publishedEvents.slice(0, 5).map((ev) => (
              <Link
                key={ev.id}
                to={`/events/${ev.id}`}
                className="flex items-center gap-4 px-5 py-3.5 hover:bg-surface-muted transition-colors"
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
