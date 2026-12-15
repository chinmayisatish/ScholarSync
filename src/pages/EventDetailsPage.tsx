import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  Calendar,
  CheckCircle2,
  Clock,
  ExternalLink,
  Heart,
  Lock,
  MapPin,
  Share2,
  Ticket,
  Users,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ConfirmDialog } from '../components/ConfirmDialog.tsx';
import { EventCard } from '../components/EventCard.tsx';
import { EventCover } from '../components/EventCover.tsx';
import { PageSkeleton } from '../components/LoadingSkeleton.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { useToast } from '../context/ToastContext.tsx';
import { apiRequest } from '../lib/api.ts';
import { exportEventsToIcs, formatDate, formatEventStatusLabel, formatTime } from '../lib/format.ts';
import type { AcademicEvent, RegistrationRecord } from '../types.ts';

type Tab = 'about' | 'agenda' | 'speakers' | 'eligibility';

export function EventDetailsPage({ inPortal = false }: { inPortal?: boolean }) {
  const { id } = useParams();
  const { user } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [event, setEvent] = useState<AcademicEvent | null>(null);
  const [relatedEvents, setRelatedEvents] = useState<AcademicEvent[]>([]);
  const [registration, setRegistration] = useState<RegistrationRecord | null>(null);
  const [isSaved, setIsSaved] = useState(false);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<Tab>('about');
  const [busy, setBusy] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);

  const load = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    try {
      const [res, allRes] = await Promise.all([
        apiRequest<{
          event: AcademicEvent;
          registration: RegistrationRecord | null;
          isSaved: boolean;
        }>(`/api/events/${id}`),
        apiRequest<{ events: AcademicEvent[] }>('/api/events?sort=upcoming').catch(() => ({ events: [] as AcademicEvent[] })),
      ]);
      setEvent(res.event);
      setRegistration(res.registration);
      setIsSaved(res.isSaved);
      const others = allRes.events.filter((e) => e.id !== res.event.id);
      const scored = [...others].sort((a, b) => {
        const aScore =
          (a.categoryId === res.event.categoryId ? 2 : 0) +
          (a.department === res.event.department ? 1 : 0) +
          (a.status === 'published' ? 2 : 0);
        const bScore =
          (b.categoryId === res.event.categoryId ? 2 : 0) +
          (b.department === res.event.department ? 1 : 0) +
          (b.status === 'published' ? 2 : 0);
        return bScore - aScore;
      });
      setRelatedEvents(scored.slice(0, 3));
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to load event details.', 'error');
      setEvent(null);
      setRelatedEvents([]);
    } finally {
      setLoading(false);
    }
  }, [id, showToast]);

  useEffect(() => {
    load();
  }, [load]);

  const handleRegister = async () => {
    if (!user) {
      navigate('/login/student', { state: { from: `/events/${id}` } });
      return;
    }
    if (!event) return;
    setBusy(true);
    try {
      const res = await apiRequest<{ registration: RegistrationRecord; waitlisted: boolean }>(
        `/api/events/${event.id}/register`,
        { method: 'POST' },
      );
      showToast(
        res.waitlisted
          ? 'Event is full. You have been added to the waitlist.'
          : `Registration confirmed! Pass code: ${res.registration.registrationCode}`,
        'success',
      );
      await load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Registration failed.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleCancel = async (reason?: string) => {
    if (!event) return;
    setBusy(true);
    try {
      const res = await apiRequest<{ promotedStudentName?: string | null }>(
        `/api/events/${event.id}/cancel`,
        { method: 'POST', body: JSON.stringify({ reason }) },
      );
      setCancelOpen(false);
      showToast(
        res.promotedStudentName
          ? 'Registration cancelled. Next waitlisted student has been promoted.'
          : 'Your registration has been cancelled.',
        'info',
      );
      await load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Cancellation failed.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleToggleSave = async () => {
    if (!user) {
      showToast('Sign in to save events.', 'info');
      return;
    }
    if (!event) return;
    try {
      if (isSaved) {
        await apiRequest(`/api/saved-events/${event.id}`, { method: 'DELETE' });
        setIsSaved(false);
        showToast('Removed from saved events.', 'info');
      } else {
        await apiRequest('/api/saved-events', { method: 'POST', body: JSON.stringify({ eventId: event.id }) });
        setIsSaved(true);
        showToast('Saved to your bookmarks.', 'success');
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Action failed.', 'error');
    }
  };

  const handleShare = async () => {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/events/${event?.id || id}`);
      showToast('Event link copied to clipboard.', 'success');
    } catch {
      showToast('Copy the URL from your browser address bar to share.', 'info');
    }
  };

  if (loading) {
    return (
      <div className={inPortal ? '' : 'mx-auto max-w-[1180px] px-4 sm:px-6 lg:px-8 py-10'}>
        <PageSkeleton />
      </div>
    );
  }

  if (!event) {
    return (
      <div className="mx-auto max-w-lg px-4 py-20 text-center">
        <h1 className="font-editorial text-3xl font-bold text-ink">Event Not Found</h1>
        <p className="mt-2 text-sm text-ink-secondary">This event may have been removed or is not yet published.</p>
        <Link
          to={inPortal ? '/student/events' : '/events'}
          className="mt-6 inline-flex items-center gap-2 rounded-lg bg-[#6B0F1A] px-5 py-2.5 text-sm font-semibold text-[#F8EFE6]"
        >
          Back to Events
        </Link>
      </div>
    );
  }

  const remaining = event.remainingSeats ?? event.capacity;
  const filledPct = event.capacity > 0 ? Math.min(100, Math.round(((event.registeredCount || 0) / event.capacity) * 100)) : 0;
  const isRegistered = registration && (registration.status === 'confirmed' || registration.status === 'completed');
  const isWaitlisted = registration?.status === 'waitlisted';
  const deadlinePassed = new Date(event.registrationDeadline).getTime() < Date.now();

  return (
    <div className={inPortal ? 'space-y-6' : 'mx-auto max-w-[1180px] px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-6'}>
      <Link
        to={inPortal ? '/student/events' : '/events'}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-ink-secondary hover:text-[#6B0F1A] dark:hover:text-[#E7C9A9] transition-colors"
      >
        <ArrowLeft className="w-4 h-4" /> Back to Events
      </Link>

      {/* Main Hero Banner Card matching reference */}
      <article className="rounded-2xl border border-hairline bg-surface overflow-hidden">
        <EventCover event={event} className="aspect-[16/7] max-h-[380px] w-full" />

        <div className="p-6 sm:p-8 space-y-6">
          <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-6">
            <div className="space-y-3 flex-1 min-w-0">
              <p className="text-xs font-semibold text-[#8C4152] dark:text-[#E5B2BE]">
                <Link
                  to={`${inPortal ? '/student/events' : '/events'}?category=${event.categoryId}`}
                  className="hover:underline"
                >
                  {event.categoryName}
                </Link>{' '}
                <span aria-hidden="true">·</span>{' '}
                <Link
                  to={`${inPortal ? '/student/events' : '/events'}?department=${encodeURIComponent(event.department)}`}
                  className="hover:underline"
                >
                  {event.department}
                </Link>{' '}
                <span aria-hidden="true">·</span> {formatEventStatusLabel(event.status)}
                {event.isPaid ? ` · ₹${event.priceInr}` : ' · Free'}
              </p>
              <h1 className="font-editorial text-3xl sm:text-4xl font-bold text-ink leading-tight">
                {event.title}
              </h1>
              <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-ink-secondary tabular-nums pt-1">
                <span className="inline-flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-[#AD586C]" />
                  {formatDate(event.startAt)}
                </span>
                <span className="inline-flex items-center gap-2">
                  <Clock className="w-4 h-4 text-[#AD586C]" />
                  {formatTime(event.startAt)} – {formatTime(event.endAt)}
                </span>
                <span className="inline-flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-[#AD586C]" />
                  {event.venue}
                </span>
                <span className="inline-flex items-center gap-2">
                  <Users className="w-4 h-4 text-[#9D764F] dark:text-[#E7C9A9]" />
                  {remaining} of {event.capacity} seats left
                </span>
              </div>

              {/* Seat capacity indicator bar */}
              <div className="max-w-md pt-1">
                <div className="h-1.5 w-full rounded-full bg-surface-muted overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#6B0F1A] dark:bg-[#D17B8F] transition-all"
                    style={{ width: `${filledPct}%` }}
                  />
                </div>
                <p className="mt-1 text-[11px] text-ink-muted tabular-nums">
                  {event.registeredCount || 0} confirmed · {event.waitlistCount || 0} waitlisted · Deadline {formatDate(event.registrationDeadline)}
                </p>
              </div>
            </div>

            {/* Action panel */}
            <div className="flex flex-col gap-2.5 lg:w-64 shrink-0">
              {isRegistered ? (
                <>
                  <Link
                    to={`/student/registrations/${registration.id}/pass`}
                    className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#6B0F1A] px-5 py-3 text-sm font-semibold text-[#F8EFE6] hover:bg-[#530A13] transition-colors"
                  >
                    <Ticket className="w-4 h-4" /> View QR Pass
                  </Link>
                  {registration.status === 'confirmed' && (
                    <button
                      type="button"
                      onClick={() => setCancelOpen(true)}
                      className="rounded-lg border border-hairline px-4 py-2 text-xs font-semibold text-ink-secondary hover:text-[#6B0F1A] hover:bg-surface-muted transition-colors"
                    >
                      Cancel Registration
                    </button>
                  )}
                </>
              ) : isWaitlisted ? (
                <>
                  <div className="rounded-lg bg-[#F7E8EC] dark:bg-[#181818] border border-[#D17B8F]/40 px-4 py-2.5 text-center text-xs font-semibold text-[#6B0F1A] dark:text-[#E5B2BE]">
                    On Waitlist ({registration.registrationCode})
                  </div>
                  <button
                    type="button"
                    onClick={() => setCancelOpen(true)}
                    className="rounded-lg border border-hairline px-4 py-2 text-xs font-semibold text-ink-secondary hover:bg-surface-muted transition-colors"
                  >
                    Leave Waitlist
                  </button>
                </>
              ) : event.status === 'published' && !deadlinePassed ? (
                <button
                  type="button"
                  disabled={busy || (remaining === 0 && !event.waitlistEnabled)}
                  onClick={handleRegister}
                  className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#6B0F1A] px-5 py-3 text-sm font-semibold text-[#F8EFE6] hover:bg-[#530A13] transition-colors disabled:opacity-50"
                >
                  {busy
                    ? 'Processing...'
                    : remaining === 0
                      ? event.waitlistEnabled
                        ? 'Join Waitlist'
                        : 'Event Full'
                      : 'Register Now'}
                  <ArrowRight className="w-4 h-4" />
                </button>
              ) : (
                <div className="rounded-lg border border-hairline bg-surface-soft px-4 py-3 text-center text-xs font-semibold text-ink-secondary">
                  {deadlinePassed && event.status === 'published'
                    ? 'Registration deadline passed'
                    : `Status: ${formatEventStatusLabel(event.status)}`}
                </div>
              )}

              {event.isPaid && !isRegistered && (
                <p className="text-[11px] text-ink-muted text-center leading-snug">
                  Fee: ₹{event.priceInr} (collected at campus desk; no online payment charge in preview).
                </p>
              )}

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={handleToggleSave}
                  className={`inline-flex items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium transition-colors ${
                    isSaved
                      ? 'border-[#6B0F1A] bg-[#FAF0F1] dark:bg-[#181818] text-[#6B0F1A] dark:text-[#E7C9A9]'
                      : 'border-hairline text-ink-secondary hover:bg-surface-muted'
                  }`}
                >
                  {isSaved ? <Heart className="w-3.5 h-3.5" fill="currentColor" /> : <Bookmark className="w-3.5 h-3.5" />}
                  {isSaved ? 'Saved' : 'Save Event'}
                </button>
                <button
                  type="button"
                  onClick={handleShare}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-hairline px-3 py-2 text-xs font-medium text-ink-secondary hover:bg-surface-muted transition-colors"
                >
                  <Share2 className="w-3.5 h-3.5" /> Share
                </button>
              </div>
              <button
                type="button"
                onClick={() => exportEventsToIcs([event], `${event.slug}.ics`)}
                className="text-xs font-medium text-[#6B0F1A] dark:text-[#E7C9A9] hover:underline py-1"
              >
                Export to Calendar (.ics)
              </button>
            </div>
          </div>

          {/* Protected Meeting Link notice */}
          {event.hasProtectedMeetingLink && (
            <div className="rounded-xl border border-hairline bg-surface-soft p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              {event.meetingLink ? (
                <>
                  <div className="flex items-center gap-3 text-sm">
                    <CheckCircle2 className="w-5 h-5 text-[#6B0F1A] dark:text-[#E7C9A9] shrink-0" />
                    <div>
                      <p className="font-semibold text-ink">Online Meeting Access Unlocked</p>
                      <p className="text-xs text-ink-muted truncate max-w-md">{event.meetingLink}</p>
                    </div>
                  </div>
                  <a
                    href={event.meetingLink}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#6B0F1A] px-4 py-2 text-xs font-semibold text-[#F8EFE6] shrink-0"
                  >
                    Join Session <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </>
              ) : (
                <div className="flex items-center gap-3 text-sm text-ink-secondary">
                  <Lock className="w-4 h-4 text-[#AD586C] shrink-0" />
                  <span>Online meeting link is protected and visible only to confirmed registered participants.</span>
                </div>
              )}
            </div>
          )}

          {/* Section Tabs */}
          <div className="border-b border-hairline flex items-center gap-6 overflow-x-auto">
            {([
              { id: 'about', label: 'About' },
              { id: 'agenda', label: 'Agenda' },
              { id: 'speakers', label: 'Speakers' },
              { id: 'eligibility', label: 'Eligibility' },
            ] as Array<{ id: Tab; label: string }>).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`pb-3 text-sm font-semibold border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                  tab === t.id
                    ? 'border-[#6B0F1A] dark:border-[#E7C9A9] text-[#6B0F1A] dark:text-[#E7C9A9]'
                    : 'border-transparent text-ink-muted hover:text-ink'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {tab === 'about' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
              <div className="lg:col-span-8 space-y-5">
                <div>
                  <h2 className="font-editorial text-xl font-semibold text-ink">About the Event</h2>
                  <p className="mt-2 text-sm text-ink-secondary leading-relaxed whitespace-pre-line">
                    {event.description}
                  </p>
                </div>
                {event.objectives.length > 0 && (
                  <div>
                    <h3 className="font-editorial text-lg font-semibold text-ink">Event Highlights & Goals</h3>
                    <ul className="mt-2.5 space-y-2">
                      {event.objectives.map((obj, idx) => (
                        <li key={idx} className="flex items-start gap-2.5 text-sm text-ink-secondary">
                          <CheckCircle2 className="w-4 h-4 text-[#AD586C] shrink-0 mt-0.5" />
                          <span>{obj}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
              <div className="lg:col-span-4 space-y-4 rounded-xl border border-hairline bg-surface-soft p-5 h-fit">
                <h3 className="font-editorial text-lg font-semibold text-ink">Organizer Details</h3>
                <div className="text-sm space-y-2 text-ink-secondary">
                  <p>
                    <span className="text-ink-muted">Host:</span>{' '}
                    <Link
                      to={`${inPortal ? '/student/events' : '/events'}?q=${encodeURIComponent(event.organizer)}`}
                      className="font-medium text-ink hover:text-[#6B0F1A] dark:hover:text-[#E7C9A9] hover:underline"
                    >
                      {event.organizer}
                    </Link>
                  </p>
                  <p>
                    <span className="text-ink-muted">Department:</span>{' '}
                    <Link
                      to={`${inPortal ? '/student/events' : '/events'}?department=${encodeURIComponent(event.department)}`}
                      className="font-medium text-ink hover:text-[#6B0F1A] dark:hover:text-[#E7C9A9] hover:underline"
                    >
                      {event.department}
                    </Link>
                  </p>
                  <p><span className="text-ink-muted">Mode:</span> <span className="font-medium text-ink capitalize">{event.eventMode}</span></p>
                  <p><span className="text-ink-muted">Certificate:</span> <span className="font-medium text-ink">{event.certificateEnabled ? 'Issued upon verified attendance' : 'Not issued for this session'}</span></p>
                </div>
                <div className="pt-3 border-t border-hairline text-xs text-ink-muted">
                  <p className="font-semibold text-ink-secondary mb-1">Cancellation Policy</p>
                  <p>{event.cancellationPolicy}</p>
                </div>
              </div>
            </div>
          )}

          {tab === 'agenda' && (
            <div className="divide-y divide-hairline">
              {event.agenda.length === 0 ? (
                <p className="text-sm text-ink-muted py-4">Detailed agenda will be shared closer to the event.</p>
              ) : (
                event.agenda.map((item, idx) => (
                  <div key={idx} className="py-4 flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-8">
                    <span className="text-xs font-mono font-semibold text-[#6B0F1A] dark:text-[#E7C9A9] w-28 shrink-0 tabular-nums">
                      {item.time}
                    </span>
                    <div>
                      <p className="text-sm font-semibold text-ink">{item.title}</p>
                      {item.speaker && <p className="text-xs text-ink-muted mt-0.5">{item.speaker}</p>}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {tab === 'speakers' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {event.speakers.length === 0 ? (
                <p className="text-sm text-ink-muted py-4">Speaker announcements coming soon.</p>
              ) : (
                event.speakers.map((sp, idx) => (
                  <div key={idx} className="rounded-xl border border-hairline bg-surface-soft p-5 flex items-start gap-4">
                    <div className="w-11 h-11 rounded-full bg-[#6B0F1A] text-[#F8EFE6] flex items-center justify-center font-editorial font-semibold shrink-0">
                      {sp.name
                        .split(' ')
                        .map((w) => w[0])
                        .slice(0, 2)
                        .join('')}
                    </div>
                    <div>
                      <p className="font-semibold text-ink">{sp.name}</p>
                      <p className="text-xs text-[#8C4152] dark:text-[#E5B2BE]">{sp.role}</p>
                      <p className="text-xs text-ink-muted mt-0.5">{sp.organization}</p>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {tab === 'eligibility' && (
            <div className="space-y-4 max-w-2xl text-sm text-ink-secondary leading-relaxed">
              <div>
                <h3 className="font-editorial text-lg font-semibold text-ink">Who Can Attend</h3>
                <p className="mt-1.5">{event.eligibility}</p>
              </div>
              <div>
                <h3 className="font-editorial text-lg font-semibold text-ink">Attendance & Certification</h3>
                <p className="mt-1.5">
                  Present your digital QR pass at check-in. {event.certificateEnabled ? 'Verified attendees are eligible to receive a downloadable ScholarSync certificate after the event concludes.' : 'This is an open student community event and does not issue certificates.'}
                </p>
              </div>
              <div>
                <h3 className="font-editorial text-lg font-semibold text-ink">Cancellation Policy</h3>
                <p className="mt-1.5">{event.cancellationPolicy}</p>
              </div>
            </div>
          )}
        </div>
      </article>

      {relatedEvents.length > 0 && (
        <section className="pt-4 space-y-5">
          <div className="flex items-end justify-between gap-4">
            <div>
              <h2 className="font-editorial text-2xl sm:text-3xl font-bold text-ink">More Events to Explore</h2>
              <p className="mt-1 text-sm text-ink-secondary">Upcoming and related campus sessions across ScholarSync.</p>
            </div>
            <Link
              to={inPortal ? '/student/events' : '/events'}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#6B0F1A] dark:text-[#E7C9A9] hover:gap-2.5 transition-all whitespace-nowrap shrink-0"
            >
              All Events <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {relatedEvents.map((ev) => (
              <EventCard
                key={ev.id}
                event={ev}
                to={`${inPortal ? '/student/events' : '/events'}/${ev.id}`}
              />
            ))}
          </div>
        </section>
      )}

      <ConfirmDialog
        open={cancelOpen}
        title="Cancel Registration?"
        description={`Are you sure you want to cancel your spot for "${event.title}"? If waitlisting is enabled, your seat will automatically be offered to the next eligible student.`}
        confirmLabel="Confirm Cancellation"
        requireReason
        reasonPlaceholder="Optional reason (e.g., schedule conflict)..."
        busy={busy}
        onCancel={() => setCancelOpen(false)}
        onConfirm={handleCancel}
      />
    </div>
  );
}
