import { Calendar, MapPin, Ticket } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ConfirmDialog } from '../../components/ConfirmDialog.tsx';
import { EventCover } from '../../components/EventCover.tsx';
import { PageSkeleton } from '../../components/LoadingSkeleton.tsx';
import { useToast } from '../../context/ToastContext.tsx';
import { apiRequest } from '../../lib/api.ts';
import { formatDate, formatTime } from '../../lib/format.ts';
import type { RegistrationRecord, RegistrationStatus } from '../../types.ts';

const TABS: Array<{ id: RegistrationStatus; label: string }> = [
  { id: 'confirmed', label: 'Upcoming' },
  { id: 'completed', label: 'Completed' },
  { id: 'waitlisted', label: 'Waitlisted' },
  { id: 'cancelled', label: 'Cancelled' },
];

export function MyRegistrationsPage() {
  const { showToast } = useToast();
  const [list, setList] = useState<RegistrationRecord[]>([]);
  const [tab, setTab] = useState<RegistrationStatus>('confirmed');
  const [loading, setLoading] = useState(true);
  const [cancelTarget, setCancelTarget] = useState<RegistrationRecord | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiRequest<{ registrations: RegistrationRecord[] }>('/api/registrations');
      setList(res.registrations);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleCancel = async (reason?: string) => {
    if (!cancelTarget) return;
    setBusy(true);
    try {
      await apiRequest(`/api/events/${cancelTarget.eventId}/cancel`, {
        method: 'POST',
        body: JSON.stringify({ reason }),
      });
      setCancelTarget(null);
      showToast('Registration cancelled.', 'info');
      await load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to cancel.', 'error');
    } finally {
      setBusy(false);
    }
  };

  if (loading) return <PageSkeleton />;

  const filtered = list.filter((r) => r.status === tab);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-editorial text-3xl sm:text-4xl font-bold text-ink">My Registrations</h1>
        <p className="mt-1 text-sm text-ink-secondary">Access your digital QR event passes and track participation history.</p>
      </div>

      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {TABS.map((t) => {
          const count = list.filter((r) => r.status === t.id).length;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                tab === t.id
                  ? 'bg-[#6B0F1A] text-[#F8EFE6]'
                  : 'bg-surface border border-hairline text-ink-secondary hover:text-ink'
              }`}
            >
              {t.label} ({count})
            </button>
          );
        })}
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-xl border border-hairline bg-surface p-12 text-center">
          <Ticket className="w-8 h-8 mx-auto text-[#AD586C] opacity-70" />
          <p className="mt-3 font-editorial text-xl text-ink">No {tab} registrations</p>
          <Link
            to="/student/events"
            className="mt-4 inline-flex rounded-lg bg-[#6B0F1A] px-4 py-2 text-xs font-semibold text-[#F8EFE6]"
          >
            Explore Events
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((reg) => (
            <div
              key={reg.id}
              className="rounded-xl border border-hairline bg-surface overflow-hidden flex flex-col md:flex-row"
            >
              {reg.event && (
                <div className="md:w-56 shrink-0">
                  <EventCover event={reg.event} className="aspect-[16/9] md:aspect-auto md:h-full w-full" />
                </div>
              )}
              <div className="flex-1 p-5 flex flex-col justify-between gap-4 min-w-0">
                <div>
                  <p className="text-xs font-mono text-[#8C4152] dark:text-[#E5B2BE]">
                    {reg.registrationCode} · {reg.status.toUpperCase()}
                    {reg.attendance ? ' · Attendance Verified' : ''}
                  </p>
                  <Link
                    to={`/student/events/${reg.eventId}`}
                    className="mt-1 block font-editorial text-xl font-semibold text-ink hover:text-[#6B0F1A] dark:hover:text-[#E7C9A9]"
                  >
                    {reg.event?.title || 'Academic Event'}
                  </Link>
                  {reg.event && (
                    <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-xs text-ink-secondary tabular-nums">
                      <span className="inline-flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5 text-[#AD586C]" />
                        {formatDate(reg.event.startAt)} · {formatTime(reg.event.startAt)}
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-[#AD586C]" />
                        {reg.event.venue}
                      </span>
                    </div>
                  )}
                  {reg.cancellationReason && (
                    <p className="mt-2 text-xs text-ink-muted">Reason: {reg.cancellationReason}</p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-3 pt-3 border-t border-hairline">
                  {(reg.status === 'confirmed' || reg.status === 'completed') && (
                    <Link
                      to={`/student/registrations/${reg.id}/pass`}
                      className="rounded-lg bg-[#6B0F1A] px-4 py-2 text-xs font-semibold text-[#F8EFE6] hover:bg-[#530A13] transition-colors"
                    >
                      View QR Pass
                    </Link>
                  )}
                  {reg.certificate && (
                    <Link
                      to="/student/certificates"
                      className="rounded-lg border border-[#6B0F1A]/40 px-4 py-2 text-xs font-semibold text-[#6B0F1A] dark:text-[#E7C9A9]"
                    >
                      View Certificate
                    </Link>
                  )}
                  {(reg.status === 'confirmed' || reg.status === 'waitlisted') && (
                    <button
                      type="button"
                      onClick={() => setCancelTarget(reg)}
                      className="rounded-lg border border-hairline px-3.5 py-2 text-xs font-medium text-ink-secondary hover:bg-surface-muted transition-colors"
                    >
                      {reg.status === 'waitlisted' ? 'Leave Waitlist' : 'Cancel'}
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(cancelTarget)}
        title="Cancel Registration?"
        description={`Cancel registration ${cancelTarget?.registrationCode || ''}? If a confirmed seat opens, the next waitlisted student will be promoted automatically.`}
        confirmLabel="Cancel Registration"
        requireReason
        busy={busy}
        onCancel={() => setCancelTarget(null)}
        onConfirm={handleCancel}
      />
    </div>
  );
}
