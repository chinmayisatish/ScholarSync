import { Calendar, ChevronLeft, ChevronRight, Download, MapPin, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { exportEventsToIcs, formatDate, formatTime } from '../lib/format.ts';
import type { AcademicEvent } from '../types.ts';

type CalendarMode = 'month' | 'week' | 'day';

interface CalendarViewProps {
  events: AcademicEvent[];
  registeredEventIds?: Set<string>;
  detailPathPrefix?: string;
}

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

function sameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

function startOfWeekMonday(date: Date): Date {
  const d = new Date(date);
  const day = d.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diff);
  d.setHours(0, 0, 0, 0);
  return d;
}

function categoryTone(categoryName?: string): string {
  const key = (categoryName || '').toLowerCase();
  if (key.includes('hack') || key.includes('coding')) {
    return 'bg-[#6B0F1A] text-[#F8EFE6]';
  }
  if (key.includes('seminar') || key.includes('career')) {
    return 'bg-[#D17B8F] text-[#3E1F1F]';
  }
  if (key.includes('club') || key.includes('cultural') || key.includes('study')) {
    return 'bg-[#E7C9A9] text-[#3E1F1F]';
  }
  return 'bg-[#87202D] text-[#F8EFE6]';
}

export function CalendarView({
  events,
  registeredEventIds = new Set(),
  detailPathPrefix = '/events',
}: CalendarViewProps) {
  const [mode, setMode] = useState<CalendarMode>('month');
  const [cursor, setCursor] = useState<Date>(() => new Date());
  const [selectedEvent, setSelectedEvent] = useState<AcademicEvent | null>(null);

  const navigate = (delta: number) => {
    const next = new Date(cursor);
    if (mode === 'month') next.setMonth(next.getMonth() + delta);
    else if (mode === 'week') next.setDate(next.getDate() + delta * 7);
    else next.setDate(next.getDate() + delta);
    setCursor(next);
  };

  const monthCells = useMemo(() => {
    const first = new Date(cursor.getFullYear(), cursor.getMonth(), 1);
    const start = startOfWeekMonday(first);
    return Array.from({ length: 42 }, (_, i) => {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      return d;
    });
  }, [cursor]);

  const weekDays = useMemo(() => {
    const start = startOfWeekMonday(cursor);
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      return d;
    });
  }, [cursor]);

  const headerLabel = useMemo(() => {
    if (mode === 'month') {
      return cursor.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
    }
    if (mode === 'week') {
      return `${formatDate(weekDays[0].toISOString())} – ${formatDate(weekDays[6].toISOString())}`;
    }
    return cursor.toLocaleDateString('en-IN', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
  }, [mode, cursor, weekDays]);

  const eventsOnDay = (day: Date) =>
    events
      .filter((ev) => sameDay(new Date(ev.startAt), day))
      .sort((a, b) => new Date(a.startAt).getTime() - new Date(b.startAt).getTime());

  const today = new Date();

  return (
    <div className="rounded-xl border border-hairline bg-surface overflow-hidden">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-hairline p-4 sm:p-5 bg-surface-soft">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => navigate(-1)}
            aria-label="Previous period"
            className="p-2 rounded-lg border border-hairline bg-surface hover:bg-surface-muted transition-colors"
          >
            <ChevronLeft className="w-4 h-4 text-ink" />
          </button>
          <button
            type="button"
            onClick={() => setCursor(new Date())}
            className="px-3 py-1.5 rounded-lg border border-hairline bg-surface text-xs font-medium text-ink hover:bg-surface-muted transition-colors whitespace-nowrap"
          >
            Today
          </button>
          <button
            type="button"
            onClick={() => navigate(1)}
            aria-label="Next period"
            className="p-2 rounded-lg border border-hairline bg-surface hover:bg-surface-muted transition-colors"
          >
            <ChevronRight className="w-4 h-4 text-ink" />
          </button>
          <h2 className="ml-2 font-editorial text-lg sm:text-xl font-semibold text-ink whitespace-nowrap">
            {headerLabel}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 rounded-lg bg-surface-muted p-1">
            {(['month', 'week', 'day'] as CalendarMode[]).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setMode(m)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors capitalize whitespace-nowrap ${
                  mode === m
                    ? 'bg-[#6B0F1A] text-[#F8EFE6]'
                    : 'text-ink-secondary hover:text-ink'
                }`}
              >
                {m}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => exportEventsToIcs(events)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-hairline bg-surface px-3 py-1.5 text-xs font-semibold text-ink hover:bg-surface-muted transition-colors whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5 text-[#6B0F1A] dark:text-[#E7C9A9]" />
            Export .ics
          </button>
        </div>
      </div>

      {/* Category legend */}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-b border-hairline px-5 py-2.5 text-xs text-ink-secondary">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-sm bg-[#87202D]" aria-hidden="true" />
          Workshops
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-sm bg-[#6B0F1A]" aria-hidden="true" />
          Hackathons & Coding
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-sm bg-[#D17B8F]" aria-hidden="true" />
          Seminars & Career
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-sm bg-[#E7C9A9]" aria-hidden="true" />
          Cultural & Club
        </span>
      </div>

      {/* Month View */}
      {mode === 'month' && (
        <div className="overflow-x-auto">
          <div className="min-w-[680px]">
            <div className="grid grid-cols-7 border-b border-hairline bg-surface-soft">
              {WEEKDAYS.map((wd) => (
                <div key={wd} className="px-3 py-2 text-xs font-semibold text-ink-muted text-center">
                  {wd}
                </div>
              ))}
            </div>
            <div className="grid grid-cols-7">
              {monthCells.map((cell, idx) => {
                const inMonth = cell.getMonth() === cursor.getMonth();
                const isToday = sameDay(cell, today);
                const dayEvents = eventsOnDay(cell);
                return (
                  <div
                    key={idx}
                    className={`min-h-[104px] border-b border-r border-hairline p-2 transition-colors ${
                      inMonth ? 'bg-surface' : 'bg-surface-soft/70 opacity-60'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1.5">
                      <span
                        className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-xs tabular-nums ${
                          isToday
                            ? 'bg-[#6B0F1A] text-[#F8EFE6] font-semibold'
                            : 'text-ink-secondary font-medium'
                        }`}
                      >
                        {cell.getDate()}
                      </span>
                    </div>
                    <div className="space-y-1">
                      {dayEvents.slice(0, 3).map((ev) => (
                        <button
                          key={ev.id}
                          type="button"
                          onClick={() => setSelectedEvent(ev)}
                          className={`w-full text-left rounded px-1.5 py-1 text-[11px] font-medium truncate transition-opacity hover:opacity-90 ${categoryTone(ev.categoryName)}`}
                        >
                          {registeredEventIds.has(ev.id) ? '★ ' : ''}
                          {ev.title}
                        </button>
                      ))}
                      {dayEvents.length > 3 && (
                        <button
                          type="button"
                          onClick={() => {
                            setCursor(cell);
                            setMode('day');
                          }}
                          className="text-[11px] font-medium text-[#6B0F1A] dark:text-[#E7C9A9] pl-1"
                        >
                          +{dayEvents.length - 3} more
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Week View */}
      {mode === 'week' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-7 divide-y sm:divide-y-0 sm:divide-x divide-hairline">
          {weekDays.map((day, idx) => {
            const list = eventsOnDay(day);
            const isToday = sameDay(day, today);
            return (
              <div key={idx} className="min-h-[260px] p-3 flex flex-col gap-2">
                <div className="pb-2 border-b border-hairline flex items-center justify-between">
                  <span className="text-xs font-medium text-ink-muted">{WEEKDAYS[idx]}</span>
                  <span
                    className={`inline-flex h-7 w-7 items-center justify-center rounded-full text-xs font-semibold tabular-nums ${
                      isToday ? 'bg-[#6B0F1A] text-[#F8EFE6]' : 'text-ink'
                    }`}
                  >
                    {day.getDate()}
                  </span>
                </div>
                {list.length === 0 ? (
                  <p className="text-xs text-ink-muted mt-2">No events</p>
                ) : (
                  list.map((ev) => (
                    <button
                      key={ev.id}
                      type="button"
                      onClick={() => setSelectedEvent(ev)}
                      className={`text-left rounded-lg p-2.5 text-xs transition-opacity hover:opacity-90 ${categoryTone(ev.categoryName)}`}
                    >
                      <p className="font-semibold leading-snug">{ev.title}</p>
                      <p className="mt-1 opacity-85 tabular-nums">{formatTime(ev.startAt)}</p>
                    </button>
                  ))
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Day View */}
      {mode === 'day' && (
        <div className="p-5 sm:p-6">
          {eventsOnDay(cursor).length === 0 ? (
            <div className="py-12 text-center">
              <Calendar className="w-8 h-8 mx-auto text-[#AD586C] opacity-70" />
              <p className="mt-3 font-editorial text-lg text-ink">No student events scheduled for this day</p>
              <p className="mt-1 text-sm text-ink-muted">Use the arrows above or switch to Month view to explore upcoming dates.</p>
            </div>
          ) : (
            <div className="divide-y divide-hairline">
              {eventsOnDay(cursor).map((ev) => (
                <div key={ev.id} className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[#8C4152] dark:text-[#E5B2BE] tabular-nums">
                      {formatTime(ev.startAt)} – {formatTime(ev.endAt)} · {ev.categoryName}
                      {registeredEventIds.has(ev.id) ? ' · Registered' : ''}
                    </p>
                    <h3 className="mt-1 font-editorial text-xl font-semibold text-ink">{ev.title}</h3>
                    <p className="mt-1 text-sm text-ink-secondary flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-[#AD586C]" />
                      {ev.venue}
                    </p>
                  </div>
                  <Link
                    to={`${detailPathPrefix}/${ev.id}`}
                    className="inline-flex items-center justify-center rounded-lg bg-[#6B0F1A] px-4 py-2 text-xs font-semibold text-[#F8EFE6] hover:bg-[#530A13] transition-colors whitespace-nowrap shrink-0"
                  >
                    View Event
                  </Link>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Selected Event Popover Modal */}
      {selectedEvent && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#231010]/55 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-xl border border-hairline bg-surface p-6 shadow-xl">
            <div className="flex items-start justify-between gap-4">
              <p className="text-xs font-semibold text-[#8C4152] dark:text-[#E5B2BE]">
                {selectedEvent.categoryName} · {selectedEvent.department}
              </p>
              <button
                type="button"
                onClick={() => setSelectedEvent(null)}
                aria-label="Close event preview"
                className="text-ink-muted hover:text-ink"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <h3 className="mt-2 font-editorial text-2xl font-semibold text-ink leading-snug">
              {selectedEvent.title}
            </h3>
            <p className="mt-2 text-sm text-ink-secondary leading-relaxed line-clamp-3">
              {selectedEvent.description}
            </p>
            <div className="mt-4 space-y-1.5 text-xs text-ink-secondary tabular-nums border-t border-hairline pt-4">
              <p>Date: <span className="font-medium text-ink">{formatDate(selectedEvent.startAt)}</span></p>
              <p>Time: <span className="font-medium text-ink">{formatTime(selectedEvent.startAt)} – {formatTime(selectedEvent.endAt)}</span></p>
              <p>Venue: <span className="font-medium text-ink">{selectedEvent.venue}</span></p>
              <p>Availability: <span className="font-medium text-ink">{selectedEvent.remainingSeats ?? selectedEvent.capacity} seats left</span></p>
            </div>
            <div className="mt-6 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => exportEventsToIcs([selectedEvent], `${selectedEvent.slug}.ics`)}
                className="rounded-lg border border-hairline px-3.5 py-2 text-xs font-semibold text-ink hover:bg-surface-muted transition-colors"
              >
                Add to Calendar
              </button>
              <Link
                to={`${detailPathPrefix}/${selectedEvent.id}`}
                onClick={() => setSelectedEvent(null)}
                className="rounded-lg bg-[#6B0F1A] px-4 py-2 text-xs font-semibold text-[#F8EFE6] hover:bg-[#530A13] transition-colors"
              >
                View Details
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
