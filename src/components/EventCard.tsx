import { ArrowRight, Bookmark, Calendar, MapPin, Users } from 'lucide-react';
import { Link } from 'react-router-dom';
import { formatDate, formatTime } from '../lib/format.ts';
import type { AcademicEvent } from '../types.ts';
import { EventCover } from './EventCover.tsx';

interface EventCardProps {
  event: AcademicEvent;
  to: string;
  isSaved?: boolean;
  onToggleSave?: (eventId: string) => void;
  view?: 'grid' | 'list';
}

export function EventCard({ event, to, isSaved = false, onToggleSave, view = 'grid' }: EventCardProps) {
  const remaining = event.remainingSeats ?? event.capacity;
  const seatLabel =
    event.status === 'completed'
      ? 'Completed'
      : event.status === 'cancelled'
        ? 'Cancelled'
        : remaining === 0
          ? event.waitlistEnabled
            ? 'Waitlist open'
            : 'Full'
          : `${remaining} seats left`;

  if (view === 'list') {
    return (
      <article className="group flex flex-col sm:flex-row bg-surface border border-hairline rounded-xl overflow-hidden transition-colors hover:border-strong">
        <Link to={to} className="sm:w-64 shrink-0 block">
          <EventCover event={event} className="aspect-[16/10] sm:aspect-auto sm:h-full w-full" />
        </Link>
        <div className="flex flex-1 flex-col justify-between p-5 gap-4 min-w-0">
          <div>
            <div className="flex items-center justify-between gap-3">
              <p className="text-xs font-medium text-[#8C4152] dark:text-[#E5B2BE]">
                {event.categoryName || 'Student Event'} <span aria-hidden="true">·</span> {event.department}{' '}
                <span aria-hidden="true">·</span> {event.isPaid ? `₹${event.priceInr}` : 'Free'}
              </p>
              {onToggleSave && (
                <button
                  type="button"
                  onClick={() => onToggleSave(event.id)}
                  aria-label={isSaved ? 'Remove bookmark' : 'Save event'}
                  className="p-1.5 rounded-md text-ink-muted hover:text-[#6B0F1A] dark:hover:text-[#E7C9A9] transition-colors shrink-0"
                >
                  <Bookmark className="w-4 h-4" fill={isSaved ? 'currentColor' : 'none'} />
                </button>
              )}
            </div>
            <Link to={to}>
              <h3 className="mt-1.5 font-editorial text-xl font-semibold text-ink group-hover:text-[#6B0F1A] dark:group-hover:text-[#E5B2BE] transition-colors">
                {event.title}
              </h3>
            </Link>
            <p className="mt-1.5 text-sm text-ink-secondary line-clamp-2">{event.description}</p>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-hairline">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-muted tabular-nums">
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-[#AD586C]" />
                {formatDate(event.startAt)} · {formatTime(event.startAt)}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-[#AD586C]" />
                {event.venue}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 text-[#9D764F] dark:text-[#E7C9A9]" />
                {seatLabel}
              </span>
            </div>
            <Link
              to={to}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#6B0F1A] dark:text-[#E7C9A9] hover:gap-2 transition-all whitespace-nowrap shrink-0"
            >
              View Details <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </article>
    );
  }

  return (
    <article className="group flex flex-col h-full bg-surface border border-hairline rounded-xl overflow-hidden transition-all duration-200 hover:border-strong hover:-translate-y-0.5">
      <Link to={to} className="block relative">
        <EventCover event={event} className="aspect-[16/10] w-full" />
      </Link>
      <div className="flex flex-1 flex-col p-5 gap-3">
        <div className="flex items-center justify-between gap-2 text-xs">
          <span className="font-semibold text-[#6B0F1A] dark:text-[#E5B2BE] truncate">
            {event.categoryName || 'Student Event'}
            <span className="mx-1.5 text-ink-muted font-normal" aria-hidden="true">·</span>
            <span className="font-normal text-ink-muted">{event.eventMode === 'online' ? 'Online' : event.eventMode === 'hybrid' ? 'Hybrid' : 'In Person'}</span>
          </span>
          <span className="text-ink-muted font-medium shrink-0 tabular-nums">
            {event.isPaid ? `₹${event.priceInr}` : 'Free'}
          </span>
        </div>

        <Link to={to} className="block">
          <h3 className="font-editorial text-[1.2rem] font-semibold leading-snug text-ink group-hover:text-[#6B0F1A] dark:group-hover:text-[#E5B2BE] transition-colors line-clamp-2">
            {event.title}
          </h3>
        </Link>

        <div className="space-y-1.5 text-xs text-ink-secondary tabular-nums mt-auto pt-1">
          <p className="flex items-center gap-2">
            <Calendar className="w-3.5 h-3.5 text-[#AD586C] shrink-0" />
            <span>{formatDate(event.startAt)} · {formatTime(event.startAt)}</span>
          </p>
          <p className="flex items-center gap-2 truncate">
            <MapPin className="w-3.5 h-3.5 text-[#AD586C] shrink-0" />
            <span className="truncate">{event.venue}</span>
          </p>
          <p className="flex items-center gap-2">
            <Users className="w-3.5 h-3.5 text-[#9D764F] dark:text-[#E7C9A9] shrink-0" />
            <span>{seatLabel}</span>
          </p>
        </div>

        <div className="flex items-center justify-between pt-3 mt-1 border-t border-hairline">
          {onToggleSave ? (
            <button
              type="button"
              onClick={() => onToggleSave(event.id)}
              className={`inline-flex items-center gap-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                isSaved
                  ? 'text-[#6B0F1A] dark:text-[#E7C9A9]'
                  : 'text-ink-muted hover:text-[#6B0F1A] dark:hover:text-[#E7C9A9]'
              }`}
            >
              <Bookmark className="w-3.5 h-3.5" fill={isSaved ? 'currentColor' : 'none'} />
              {isSaved ? 'Saved' : 'Save'}
            </button>
          ) : (
            <Link
              to={`/events?q=${encodeURIComponent(event.organizer)}`}
              className="text-xs text-ink-muted hover:text-[#6B0F1A] dark:hover:text-[#E7C9A9] hover:underline truncate max-w-[140px]"
            >
              {event.organizer}
            </Link>
          )}
          <Link
            to={to}
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#6B0F1A] dark:text-[#E7C9A9] hover:gap-2 transition-all whitespace-nowrap shrink-0"
          >
            View Details <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>
    </article>
  );
}
