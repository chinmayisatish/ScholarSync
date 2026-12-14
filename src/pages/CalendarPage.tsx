import { useEffect, useState } from 'react';
import { CalendarView } from '../components/CalendarView.tsx';
import { PageSkeleton } from '../components/LoadingSkeleton.tsx';
import { apiRequest } from '../lib/api.ts';
import type { AcademicEvent } from '../types.ts';

export function CalendarPage({
  inPortal = false,
  role = 'public',
}: {
  inPortal?: boolean;
  role?: 'public' | 'student' | 'admin';
}) {
  const [events, setEvents] = useState<AcademicEvent[]>([]);
  const [registeredIds, setRegisteredIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const endpoint = role === 'admin' ? '/api/admin/events' : '/api/events';
    const tasks: Array<Promise<unknown>> = [
      apiRequest<{ events: AcademicEvent[] }>(endpoint).then((res) => setEvents(res.events)),
    ];
    if (role === 'student') {
      tasks.push(
        apiRequest<{ registrations: Array<{ eventId: string; status: string }> }>('/api/registrations')
          .then((res) =>
            setRegisteredIds(
              new Set(
                res.registrations
                  .filter((r) => r.status === 'confirmed' || r.status === 'completed')
                  .map((r) => r.eventId),
              ),
            ),
          )
          .catch(() => {}),
      );
    }
    Promise.all(tasks).finally(() => setLoading(false));
  }, [role]);

  const prefix = role === 'student' ? '/student/events' : role === 'admin' ? '/admin/events' : '/events';

  return (
    <div className={inPortal ? 'space-y-6' : 'mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8 py-10 space-y-6'}>
      <div>
        <h1 className="font-editorial text-3xl sm:text-4xl font-bold text-ink">Academic Event Calendar</h1>
        <p className="mt-1.5 text-sm text-ink-secondary">
          Explore upcoming sessions across month, week, and day views and export directly to your calendar.
        </p>
      </div>
      {loading ? (
        <PageSkeleton />
      ) : (
        <CalendarView
          events={events}
          registeredEventIds={registeredIds}
          detailPathPrefix={role === 'admin' ? '/events' : prefix}
        />
      )}
    </div>
  );
}
