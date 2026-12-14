import {
  ArrowRight,
  Award,
  Bell,
  Calendar,
  CheckCircle2,
  CheckSquare,
  Compass,
  Megaphone,
  Ticket,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { EventCover } from '../../components/EventCover.tsx';
import { PageSkeleton } from '../../components/LoadingSkeleton.tsx';
import { useAuth } from '../../context/AuthContext.tsx';
import { apiRequest } from '../../lib/api.ts';
import { formatDate, formatTime } from '../../lib/format.ts';
import type { AcademicEvent, AnnouncementItem, RegistrationRecord, StudyTask } from '../../types.ts';

interface DashboardData {
  stats: {
    registeredEvents: number;
    completedEvents: number;
    certificatesEarned: number;
    unreadNotifications: number;
    savedCount: number;
    pendingTasks: number;
  };
  upcomingEvents: Array<{ registration: RegistrationRecord; event: AcademicEvent }>;
  recommendedEvents: AcademicEvent[];
  announcements: AnnouncementItem[];
  weeklyActivity: Array<{ day: string; count: number; tasks: number; registrations: number }>;
  upcomingDeadlines: StudyTask[];
}

export function StudentDashboardPage() {
  const { user } = useAuth();
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiRequest<DashboardData>('/api/dashboard')
      .then(setData)
      .finally(() => setLoading(false));
  }, []);

  if (loading || !data) return <PageSkeleton />;

  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good Morning' : hour < 17 ? 'Good Afternoon' : 'Good Evening';
  const firstName = user?.fullName.split(' ')[0] || 'Scholar';

  const kpis = [
    { label: 'Registered Events', value: data.stats.registeredEvents, icon: Ticket, to: '/student/registrations' },
    { label: 'Completed Events', value: data.stats.completedEvents, icon: CheckCircle2, to: '/student/registrations' },
    { label: 'Certificates Earned', value: data.stats.certificatesEarned, icon: Award, to: '/student/certificates' },
    { label: 'New Notifications', value: data.stats.unreadNotifications, icon: Bell, to: '/student/notifications' },
  ];

  return (
    <div className="space-y-7">
      {/* Greeting Banner matching ScholarSync reference */}
      <div className="relative overflow-hidden rounded-2xl border border-hairline bg-surface-soft px-6 py-6 sm:px-8 sm:py-7 flex items-center justify-between gap-6">
        <div className="space-y-1.5 relative z-10">
          <h1 className="font-editorial text-3xl sm:text-4xl font-bold text-ink">
            {greeting}, {firstName}!
          </h1>
          <p className="text-sm text-ink-secondary">
            Discover, connect, and participate. Here is your campus event schedule at a glance.
          </p>
        </div>
        {/* Subtle burgundy graduation-cap & books editorial vector */}
        <svg
          aria-hidden="true"
          viewBox="0 0 180 110"
          className="hidden sm:block w-36 h-24 shrink-0"
          fill="none"
        >
          <rect x="30" y="72" width="116" height="16" rx="3" fill="#E7C9A9" />
          <rect x="42" y="56" width="96" height="16" rx="3" fill="#D17B8F" />
          <rect x="52" y="42" width="76" height="14" rx="3" fill="#87202D" />
          <path d="M90 12L42 29L90 45L138 29L90 12Z" fill="#6B0F1A" />
          <path d="M64 36V44C64 49 76 53 90 53C104 53 116 49 116 44V36L90 45L64 36Z" fill="#460911" />
          <path d="M132 32V54" stroke="#E7C9A9" strokeWidth="2.5" strokeLinecap="round" />
          <circle cx="132" cy="56" r="3" fill="#C8A27B" />
        </svg>
      </div>

      {/* 4 KPI cards with tabular numerals */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {kpis.map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.label}
              to={item.to}
              className="rounded-xl border border-hairline bg-surface p-5 transition-colors hover:border-[#6B0F1A]/45"
            >
              <Icon className="w-5 h-5 text-[#6B0F1A] dark:text-[#E7C9A9]" />
              <p className="mt-3 font-editorial text-3xl font-bold text-ink tabular-nums">{item.value}</p>
              <p className="mt-0.5 text-xs text-ink-muted">{item.label}</p>
            </Link>
          );
        })}
      </div>

      {/* Main Split: Upcoming Events + Quick Actions */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 rounded-xl border border-hairline bg-surface p-5 sm:p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-editorial text-xl font-semibold text-ink">Upcoming Registered Events</h2>
            <Link
              to="/student/registrations"
              className="text-xs font-semibold text-[#6B0F1A] dark:text-[#E7C9A9] inline-flex items-center gap-1 hover:underline"
            >
              View All <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          {data.upcomingEvents.length === 0 ? (
            <div className="py-10 text-center">
              <p className="text-sm text-ink-secondary">You have no upcoming registered events yet.</p>
              <Link
                to="/student/events"
                className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-[#6B0F1A] px-4 py-2 text-xs font-semibold text-[#F8EFE6]"
              >
                Explore Events
              </Link>
            </div>
          ) : (
            <div className="divide-y divide-hairline">
              {data.upcomingEvents.slice(0, 4).map(({ registration, event }) => (
                <div key={registration.id} className="py-3.5 flex flex-col sm:flex-row sm:items-center gap-4">
                  <div className="w-full sm:w-28 h-16 rounded-lg overflow-hidden shrink-0">
                    <EventCover event={event} className="w-full h-full" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <Link
                      to={`/student/events/${event.id}`}
                      className="text-sm font-semibold text-ink hover:text-[#6B0F1A] dark:hover:text-[#E7C9A9] line-clamp-1"
                    >
                      {event.title}
                    </Link>
                    <p className="text-xs text-ink-muted tabular-nums mt-0.5">
                      {formatDate(event.startAt)} · {formatTime(event.startAt)} · {event.venue}
                    </p>
                    <p className="text-[11px] font-mono text-[#8C4152] dark:text-[#E5B2BE] mt-0.5">
                      Pass: {registration.registrationCode}
                    </p>
                  </div>
                  <Link
                    to={`/student/registrations/${registration.id}/pass`}
                    className="rounded-lg border border-hairline bg-surface-soft px-3 py-1.5 text-xs font-semibold text-[#6B0F1A] dark:text-[#E7C9A9] hover:bg-surface-muted whitespace-nowrap shrink-0 self-start sm:self-center"
                  >
                    QR Pass
                  </Link>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-4 space-y-6">
          <div className="rounded-xl border border-hairline bg-surface p-5 sm:p-6 space-y-3">
            <h2 className="font-editorial text-xl font-semibold text-ink">Quick Actions</h2>
            <div className="space-y-2.5">
              {[
                { label: 'Explore Events', to: '/student/events', icon: Compass },
                { label: 'View Calendar', to: '/student/calendar', icon: Calendar },
                { label: 'Event Planner', to: '/student/planner', icon: CheckSquare },
                { label: 'My Certificates', to: '/student/certificates', icon: Award },
              ].map((a) => {
                const Icon = a.icon;
                return (
                  <Link
                    key={a.to}
                    to={a.to}
                    className="flex items-center gap-3 rounded-lg border border-hairline bg-surface-soft px-4 py-2.5 text-sm font-medium text-ink hover:border-[#6B0F1A]/45 transition-colors"
                  >
                    <Icon className="w-4 h-4 text-[#6B0F1A] dark:text-[#E7C9A9]" />
                    <span>{a.label}</span>
                  </Link>
                );
              })}
            </div>
          </div>

          {data.announcements.length > 0 && (
            <div className="rounded-xl border border-hairline bg-surface p-5 space-y-3">
              <div className="flex items-center gap-2 text-[#6B0F1A] dark:text-[#E7C9A9]">
                <Megaphone className="w-4 h-4" />
                <h2 className="font-editorial text-lg font-semibold text-ink">Announcements</h2>
              </div>
              <div className="divide-y divide-hairline">
                {data.announcements.slice(0, 2).map((ann) => (
                  <div key={ann.id} className="py-2.5">
                    <p className="text-xs font-semibold text-ink">{ann.title}</p>
                    <p className="text-xs text-ink-muted mt-0.5 line-clamp-2">{ann.content}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Bottom Split: Weekly Activity Chart + Deadlines */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 rounded-xl border border-hairline bg-surface p-5 sm:p-6">
          <div className="mb-4">
            <h2 className="font-editorial text-xl font-semibold text-ink">Weekly Activity</h2>
            <p className="text-xs text-ink-muted">Event registrations and prep tasks updated across the week</p>
          </div>
          <div className="h-[220px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.weeklyActivity} margin={{ top: 8, right: 8, left: -24, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E5D4C5" vertical={false} />
                <XAxis dataKey="day" tick={{ fill: '#846464', fontSize: 12 }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fill: '#846464', fontSize: 12 }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#FDF9F5',
                    borderColor: '#E5D4C5',
                    borderRadius: '8px',
                    color: '#3E1F1F',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="registrations" name="Registrations" stackId="a" fill="#6B0F1A" radius={[0, 0, 0, 0]} />
                <Bar dataKey="tasks" name="Prep Tasks" stackId="a" fill="#D17B8F" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-5 rounded-xl border border-hairline bg-surface p-5 sm:p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-editorial text-xl font-semibold text-ink">Upcoming Deadlines</h2>
            <Link to="/student/planner" className="text-xs font-semibold text-[#6B0F1A] dark:text-[#E7C9A9] hover:underline">
              Open Planner
            </Link>
          </div>
          {data.upcomingDeadlines.length === 0 ? (
            <p className="text-sm text-ink-secondary py-6">All event prep tasks are completed.</p>
          ) : (
            <div className="divide-y divide-hairline">
              {data.upcomingDeadlines.map((t) => (
                <div key={t.id} className="py-3 flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-ink truncate">{t.title}</p>
                    <p className="text-xs text-ink-muted tabular-nums mt-0.5">
                      Due {formatDate(t.deadline)} · {t.priority} priority
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
