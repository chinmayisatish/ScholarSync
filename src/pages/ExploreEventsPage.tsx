import { LayoutGrid, List, Search } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { EventCard } from '../components/EventCard.tsx';
import { CardGridSkeleton } from '../components/LoadingSkeleton.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { useToast } from '../context/ToastContext.tsx';
import { apiRequest } from '../lib/api.ts';
import type { AcademicEvent, EventCategory } from '../types.ts';

export function ExploreEventsPage({ inPortal = false }: { inPortal?: boolean }) {
  const [searchParams, setSearchParams] = useSearchParams();
  const { user } = useAuth();
  const { showToast } = useToast();

  const [events, setEvents] = useState<AcademicEvent[]>([]);
  const [categories, setCategories] = useState<EventCategory[]>([]);
  const [departments, setDepartments] = useState<string[]>([]);
  const [savedIds, setSavedIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState(searchParams.get('q') || '');
  const [category, setCategory] = useState(searchParams.get('category') || 'all');
  const [department, setDepartment] = useState(searchParams.get('department') || 'all');
  const [mode, setMode] = useState(searchParams.get('mode') || 'all');
  const [pricing, setPricing] = useState(searchParams.get('pricing') || 'all');
  const [timeframe, setTimeframe] = useState<'all' | 'upcoming' | 'past'>(() => {
    const tf = searchParams.get('timeframe');
    return tf === 'upcoming' || tf === 'past' ? tf : 'all';
  });
  const [onlyAvailable, setOnlyAvailable] = useState(searchParams.get('available') === 'true');
  const [sort, setSort] = useState<'upcoming' | 'newest'>(
    searchParams.get('sort') === 'newest' ? 'newest' : 'upcoming',
  );
  const [view, setView] = useState<'grid' | 'list'>('grid');
  const [page, setPage] = useState(1);
  const perPage = 6;

  useEffect(() => {
    setSearch(searchParams.get('q') || '');
    setCategory(searchParams.get('category') || 'all');
    setDepartment(searchParams.get('department') || 'all');
    setMode(searchParams.get('mode') || 'all');
    setPricing(searchParams.get('pricing') || 'all');
    const tf = searchParams.get('timeframe');
    setTimeframe(tf === 'upcoming' || tf === 'past' ? tf : 'all');
    setOnlyAvailable(searchParams.get('available') === 'true');
    setSort(searchParams.get('sort') === 'newest' ? 'newest' : 'upcoming');
  }, [searchParams]);

  const updateQueryParam = (key: string, value: string, defaultVal: string) => {
    const next = new URLSearchParams(searchParams);
    if (!value || value === defaultVal) next.delete(key);
    else next.set(key, value);
    setSearchParams(next, { replace: true });
  };

  const fetchEvents = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set('search', search.trim());
      if (category !== 'all') params.set('category', category);
      if (department !== 'all') params.set('department', department);
      if (mode !== 'all') params.set('mode', mode);
      if (pricing !== 'all') params.set('pricing', pricing);
      if (onlyAvailable) params.set('available', 'true');
      params.set('sort', sort);

      const [evRes, catRes] = await Promise.all([
        apiRequest<{ events: AcademicEvent[]; departments: string[] }>(`/api/events?${params}`),
        apiRequest<{ categories: EventCategory[] }>('/api/categories'),
      ]);
      setEvents(evRes.events);
      setDepartments(evRes.departments);
      setCategories(catRes.categories);
      setPage(1);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to load events.', 'error');
    } finally {
      setLoading(false);
    }
  }, [search, category, department, mode, pricing, onlyAvailable, sort, showToast]);

  useEffect(() => {
    const t = window.setTimeout(fetchEvents, 180);
    return () => window.clearTimeout(t);
  }, [fetchEvents]);

  useEffect(() => {
    if (!user) {
      setSavedIds(new Set());
      return;
    }
    apiRequest<{ savedEvents: Array<{ eventId: string }> }>('/api/saved-events')
      .then((res) => setSavedIds(new Set(res.savedEvents.map((s) => s.eventId))))
      .catch(() => {});
  }, [user]);

  const toggleSave = async (eventId: string) => {
    if (!user) {
      showToast('Please sign in to bookmark events.', 'info');
      return;
    }
    try {
      if (savedIds.has(eventId)) {
        await apiRequest(`/api/saved-events/${eventId}`, { method: 'DELETE' });
        setSavedIds((prev) => {
          const next = new Set(prev);
          next.delete(eventId);
          return next;
        });
        showToast('Removed from saved events.', 'info');
      } else {
        await apiRequest('/api/saved-events', { method: 'POST', body: JSON.stringify({ eventId }) });
        setSavedIds((prev) => new Set(prev).add(eventId));
        showToast('Event saved to your bookmarks.', 'success');
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Action failed.', 'error');
    }
  };

  const filteredEvents = useMemo(() => {
    if (timeframe === 'upcoming') return events.filter((e) => e.status === 'published');
    if (timeframe === 'past') {
      return [...events]
        .filter((e) => e.status === 'completed')
        .sort((a, b) => new Date(b.startAt).getTime() - new Date(a.startAt).getTime());
    }
    return events;
  }, [events, timeframe]);

  const totalPages = Math.max(1, Math.ceil(filteredEvents.length / perPage));
  const pagedEvents = useMemo(
    () => filteredEvents.slice((page - 1) * perPage, page * perPage),
    [filteredEvents, page],
  );

  const detailPrefix = inPortal ? '/student/events' : '/events';

  return (
    <div className={inPortal ? 'space-y-6' : 'mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8 py-10 sm:py-12 space-y-6'}>
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-editorial text-3xl sm:text-4xl font-bold text-ink">Explore Events</h1>
          <p className="mt-1.5 text-sm text-ink-secondary">
            Discover campus workshops, hackathons, seminars, cultural clubs, and student opportunities.
          </p>
        </div>
        <div className="flex items-center gap-1 rounded-lg border border-hairline bg-surface p-1 self-start">
          <button
            type="button"
            onClick={() => setView('grid')}
            aria-label="Grid view"
            className={`p-2 rounded-md transition-colors ${view === 'grid' ? 'bg-[#6B0F1A] text-[#F8EFE6]' : 'text-ink-muted hover:text-ink'}`}
          >
            <LayoutGrid className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setView('list')}
            aria-label="List view"
            className={`p-2 rounded-md transition-colors ${view === 'list' ? 'bg-[#6B0F1A] text-[#F8EFE6]' : 'text-ink-muted hover:text-ink'}`}
          >
            <List className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Filters bar */}
      <div className="rounded-xl border border-hairline bg-surface p-4 space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="relative md:col-span-4">
            <Search className="w-4 h-4 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search title, organizer, venue..."
              className="w-full rounded-lg border border-hairline bg-surface-soft pl-9 pr-3 py-2 text-sm text-ink placeholder:text-ink-muted focus:border-[#6B0F1A] focus:outline-none"
            />
          </div>
          <select
            value={category}
            onChange={(e) => {
              setCategory(e.target.value);
              updateQueryParam('category', e.target.value, 'all');
            }}
            aria-label="Filter by category"
            className="md:col-span-2 rounded-lg border border-hairline bg-surface-soft px-3 py-2 text-sm text-ink focus:border-[#6B0F1A] focus:outline-none"
          >
            <option value="all">All Categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
          <select
            value={department}
            onChange={(e) => {
              setDepartment(e.target.value);
              updateQueryParam('department', e.target.value, 'all');
            }}
            aria-label="Filter by department"
            className="md:col-span-2 rounded-lg border border-hairline bg-surface-soft px-3 py-2 text-sm text-ink focus:border-[#6B0F1A] focus:outline-none"
          >
            <option value="all">All Departments</option>
            {departments.map((d) => (
              <option key={d} value={d}>{d}</option>
            ))}
          </select>
          <select
            value={mode}
            onChange={(e) => {
              setMode(e.target.value);
              updateQueryParam('mode', e.target.value, 'all');
            }}
            aria-label="Filter by mode"
            className="md:col-span-2 rounded-lg border border-hairline bg-surface-soft px-3 py-2 text-sm text-ink focus:border-[#6B0F1A] focus:outline-none"
          >
            <option value="all">All Modes</option>
            <option value="offline">In Person</option>
            <option value="online">Online</option>
            <option value="hybrid">Hybrid</option>
          </select>
          <select
            value={sort}
            onChange={(e) => {
              const val = e.target.value as 'upcoming' | 'newest';
              setSort(val);
              updateQueryParam('sort', val, 'upcoming');
            }}
            aria-label="Sort events"
            className="md:col-span-2 rounded-lg border border-hairline bg-surface-soft px-3 py-2 text-sm text-ink focus:border-[#6B0F1A] focus:outline-none"
          >
            <option value="upcoming">Sort: Upcoming</option>
            <option value="newest">Sort: Newest</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-hairline text-xs">
          <div className="flex flex-wrap items-center gap-4">
            <div className="flex items-center gap-1 rounded-md border border-hairline bg-surface-soft p-0.5">
              {(['all', 'upcoming', 'past'] as const).map((tf) => (
                <button
                  key={tf}
                  type="button"
                  onClick={() => {
                    setTimeframe(tf);
                    setPage(1);
                    updateQueryParam('timeframe', tf, 'all');
                  }}
                  className={`px-2.5 py-1 rounded font-semibold capitalize transition-colors ${
                    timeframe === tf
                      ? 'bg-[#6B0F1A] text-[#F8EFE6]'
                      : 'text-ink-secondary hover:text-ink'
                  }`}
                >
                  {tf === 'all' ? 'All Events' : tf}
                </button>
              ))}
            </div>
            <label className="inline-flex items-center gap-2 text-ink-secondary cursor-pointer">
              <input
                type="checkbox"
                checked={onlyAvailable}
                onChange={(e) => {
                  setOnlyAvailable(e.target.checked);
                  updateQueryParam('available', e.target.checked ? 'true' : '', '');
                }}
                className="accent-[#6B0F1A] rounded"
              />
              Seats available only
            </label>
            <div className="flex items-center gap-1">
              {(['all', 'free', 'paid'] as const).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => {
                    setPricing(p);
                    updateQueryParam('pricing', p, 'all');
                  }}
                  className={`px-2.5 py-1 rounded-md font-medium capitalize transition-colors ${
                    pricing === p
                      ? 'bg-[#6B0F1A] text-[#F8EFE6]'
                      : 'text-ink-secondary hover:bg-surface-muted'
                  }`}
                >
                  {p === 'all' ? 'All Fees' : p}
                </button>
              ))}
            </div>
          </div>
          <p className="text-ink-muted tabular-nums">
            Showing {filteredEvents.length} {filteredEvents.length === 1 ? 'event' : 'events'}
          </p>
        </div>
      </div>

      {/* Results */}
      {loading ? (
        <CardGridSkeleton count={6} />
      ) : pagedEvents.length === 0 ? (
        <div className="rounded-xl border border-hairline bg-surface p-12 text-center">
          <p className="font-editorial text-xl text-ink">No matching events found</p>
          <p className="mt-1.5 text-sm text-ink-secondary">
            Try clearing a filter or broadening your search query.
          </p>
          <button
            type="button"
            onClick={() => {
              setSearch('');
              setCategory('all');
              setDepartment('all');
              setMode('all');
              setPricing('all');
              setTimeframe('all');
              setOnlyAvailable(false);
              setSearchParams({}, { replace: true });
            }}
            className="mt-4 rounded-lg bg-[#6B0F1A] px-4 py-2 text-xs font-semibold text-[#F8EFE6]"
          >
            Reset Filters
          </button>
        </div>
      ) : view === 'grid' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {pagedEvents.map((ev) => (
            <EventCard
              key={ev.id}
              event={ev}
              to={`${detailPrefix}/${ev.id}`}
              isSaved={savedIds.has(ev.id)}
              onToggleSave={toggleSave}
            />
          ))}
        </div>
      ) : (
        <div className="space-y-4">
          {pagedEvents.map((ev) => (
            <EventCard
              key={ev.id}
              event={ev}
              to={`${detailPrefix}/${ev.id}`}
              isSaved={savedIds.has(ev.id)}
              onToggleSave={toggleSave}
              view="list"
            />
          ))}
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-2 pt-4">
          <button
            type="button"
            disabled={page === 1}
            onClick={() => setPage((p) => p - 1)}
            className="rounded-lg border border-hairline bg-surface px-3.5 py-1.5 text-xs font-medium text-ink disabled:opacity-40"
          >
            Previous
          </button>
          <span className="px-3 text-xs text-ink-secondary tabular-nums">
            Page {page} of {totalPages}
          </span>
          <button
            type="button"
            disabled={page === totalPages}
            onClick={() => setPage((p) => p + 1)}
            className="rounded-lg border border-hairline bg-surface px-3.5 py-1.5 text-xs font-medium text-ink disabled:opacity-40"
          >
            Next
          </button>
        </div>
      )}
    </div>
  );
}
