import { Archive, CheckCircle2, Edit3, ExternalLink, PlusCircle, Search, XCircle } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ConfirmDialog } from '../../components/ConfirmDialog.tsx';
import { PageSkeleton } from '../../components/LoadingSkeleton.tsx';
import { useToast } from '../../context/ToastContext.tsx';
import { apiRequest } from '../../lib/api.ts';
import { formatDate, formatEventStatusLabel } from '../../lib/format.ts';
import type { AcademicEvent, EventStatus } from '../../types.ts';

const STATUS_TABS: Array<{ id: 'all' | EventStatus; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'published', label: 'Published' },
  { id: 'draft', label: 'Drafts' },
  { id: 'completed', label: 'Completed' },
  { id: 'cancelled', label: 'Cancelled' },
  { id: 'archived', label: 'Archived' },
];

export function AdminEventsPage() {
  const [searchParams] = useSearchParams();
  const { showToast } = useToast();
  const [events, setEvents] = useState<AcademicEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<'all' | EventStatus>('all');
  const [search, setSearch] = useState(searchParams.get('q') || '');
  const [confirmCancel, setConfirmCancel] = useState<AcademicEvent | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiRequest<{ events: AcademicEvent[] }>('/api/admin/events');
      setEvents(res.events);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const runAction = async (eventId: string, action: 'publish' | 'cancel' | 'complete' | 'archive', reason?: string) => {
    setBusy(true);
    try {
      await apiRequest(`/api/admin/events/${eventId}/${action}`, {
        method: 'POST',
        body: JSON.stringify({ reason }),
      });
      showToast(`Event updated (${action}).`, 'success');
      setConfirmCancel(null);
      await load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to update event.', 'error');
    } finally {
      setBusy(false);
    }
  };

  if (loading) return <PageSkeleton />;

  const filtered = events.filter((ev) => {
    if (statusFilter !== 'all' && ev.status !== statusFilter) return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      return (
        ev.title.toLowerCase().includes(q) ||
        ev.department.toLowerCase().includes(q) ||
        ev.organizer.toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-editorial text-3xl sm:text-4xl font-bold text-ink">Manage Events</h1>
          <p className="mt-1 text-sm text-ink-secondary">Publish drafts, monitor seats, reschedule, complete, or archive student events.</p>
        </div>
        <Link
          to="/admin/events/new"
          className="inline-flex items-center gap-2 rounded-lg bg-[#6B0F1A] px-4 py-2.5 text-sm font-semibold text-[#F8EFE6] hover:bg-[#530A13]"
        >
          <PlusCircle className="w-4 h-4" /> Create Event
        </Link>
      </div>

      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {STATUS_TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setStatusFilter(t.id)}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                statusFilter === t.id
                  ? 'bg-[#6B0F1A] text-[#F8EFE6]'
                  : 'bg-surface border border-hairline text-ink-secondary hover:text-ink'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
        <div className="relative w-full md:w-64">
          <Search className="w-4 h-4 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter events..."
            className="w-full rounded-lg border border-hairline bg-surface pl-9 pr-3 py-2 text-xs text-ink focus:border-[#6B0F1A] focus:outline-none"
          />
        </div>
      </div>

      <div className="rounded-xl border border-hairline bg-surface overflow-x-auto">
        <table className="w-full text-left text-sm min-w-[780px]">
          <thead className="border-b border-hairline bg-surface-soft text-xs font-semibold text-ink-muted">
            <tr>
              <th className="px-5 py-3">Event</th>
              <th className="px-4 py-3">Date</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Seats</th>
              <th className="px-5 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-hairline">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-5 py-10 text-center text-ink-muted">
                  No events match your filters.
                </td>
              </tr>
            ) : (
              filtered.map((ev) => (
                <tr key={ev.id} className="hover:bg-surface-soft/60 transition-colors">
                  <td className="px-5 py-3.5">
                    <Link
                      to={`/events/${ev.id}`}
                      className="font-semibold text-ink hover:text-[#6B0F1A] dark:hover:text-[#E7C9A9] hover:underline"
                    >
                      {ev.title}
                    </Link>
                    <p className="text-xs text-ink-muted">{ev.categoryName} · {ev.department}</p>
                  </td>
                  <td className="px-4 py-3.5 text-xs text-ink-secondary tabular-nums whitespace-nowrap">
                    {formatDate(ev.startAt)}
                  </td>
                  <td className="px-4 py-3.5 text-xs font-semibold text-[#6B0F1A] dark:text-[#E7C9A9] whitespace-nowrap">
                    {formatEventStatusLabel(ev.status)}
                  </td>
                  <td className="px-4 py-3.5 text-right text-xs text-ink-secondary tabular-nums whitespace-nowrap">
                    {ev.registeredCount || 0} / {ev.capacity}
                  </td>
                  <td className="px-5 py-3.5">
                    <div className="flex items-center justify-end gap-1.5">
                      <Link
                        to={`/events/${ev.id}`}
                        title="Preview Event"
                        className="p-1.5 rounded hover:bg-surface-muted text-ink-secondary hover:text-ink"
                      >
                        <ExternalLink className="w-4 h-4" />
                      </Link>
                      <Link
                        to={`/admin/events/${ev.id}/edit`}
                        title="Edit Event"
                        className="p-1.5 rounded hover:bg-surface-muted text-ink-secondary hover:text-ink"
                      >
                        <Edit3 className="w-4 h-4" />
                      </Link>
                      {ev.status === 'draft' && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => runAction(ev.id, 'publish')}
                          className="px-2.5 py-1 rounded bg-[#6B0F1A] text-[#F8EFE6] text-[11px] font-semibold hover:bg-[#530A13]"
                        >
                          Publish
                        </button>
                      )}
                      {ev.status === 'published' && (
                        <>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => runAction(ev.id, 'complete')}
                            title="Mark Completed"
                            className="p-1.5 rounded hover:bg-surface-muted text-[#6B0F1A] dark:text-[#E7C9A9]"
                          >
                            <CheckCircle2 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => setConfirmCancel(ev)}
                            title="Cancel Event"
                            className="p-1.5 rounded hover:bg-surface-muted text-[#8C4152]"
                          >
                            <XCircle className="w-4 h-4" />
                          </button>
                        </>
                      )}
                      {ev.status !== 'archived' && (ev.status === 'completed' || ev.status === 'cancelled') && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => runAction(ev.id, 'archive')}
                          title="Archive Event"
                          className="p-1.5 rounded hover:bg-surface-muted text-ink-muted hover:text-ink"
                        >
                          <Archive className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <ConfirmDialog
        open={Boolean(confirmCancel)}
        title="Cancel Event?"
        description={`Cancelling "${confirmCancel?.title || ''}" will notify all registered students and release their reservations.`}
        confirmLabel="Cancel Event"
        requireReason
        busy={busy}
        onCancel={() => setConfirmCancel(null)}
        onConfirm={(reason) => confirmCancel && runAction(confirmCancel.id, 'cancel', reason)}
      />
    </div>
  );
}
