import { Award, Calendar, CheckSquare, PlusCircle, ScrollText, Users } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { PageSkeleton } from '../../components/LoadingSkeleton.tsx';
import { apiRequest } from '../../lib/api.ts';
import { formatDateTime } from '../../lib/format.ts';
import type { AuditLogItem } from '../../types.ts';

interface AdminDashboardData {
  stats: {
    registeredStudents: number;
    totalEvents: number;
    upcomingEvents: number;
    completedEvents: number;
    totalRegistrations: number;
    attendanceRate: number;
    certificatesIssued: number;
    draftEvents: number;
  };
  categoryDistribution: Array<{ name: string; count: number }>;
  registrationTrend: Array<{ month: string; registrations: number }>;
  recentAuditLogs: AuditLogItem[];
}

const CHART_PALETTE = ['#6B0F1A', '#D17B8F', '#E7C9A9', '#87202D', '#3E1F1F', '#AD586C'];

export function AdminDashboardPage() {
  const [data, setData] = useState<AdminDashboardData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiRequest<AdminDashboardData>('/api/admin/dashboard')
      .then(setData)
      .finally(() => setLoading(false));
  }, []);

  if (loading || !data) return <PageSkeleton />;

  const totalCat = data.categoryDistribution.reduce((acc, c) => acc + c.count, 0) || 1;

  return (
    <div className="space-y-7">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-editorial text-3xl sm:text-4xl font-bold text-ink">Admin Dashboard</h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Real-time overview derived from demonstration student event records.
          </p>
        </div>
        <Link
          to="/admin/events/new"
          className="inline-flex items-center gap-2 rounded-lg bg-[#6B0F1A] px-4 py-2.5 text-sm font-semibold text-[#F8EFE6] hover:bg-[#530A13] transition-colors"
        >
          <PlusCircle className="w-4 h-4" /> Create Event
        </Link>
      </div>

      {/* 4 Primary KPI Cards matching reference */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Total Students', value: data.stats.registeredStudents, icon: Users, to: '/admin/students' },
          { label: 'Total Events', value: data.stats.totalEvents, icon: Calendar, to: '/admin/events' },
          { label: 'Attendance Rate', value: `${data.stats.attendanceRate}%`, icon: CheckSquare, to: '/admin/attendance' },
          { label: 'Certificates Issued', value: data.stats.certificatesIssued, icon: Award, to: '/admin/certificates' },
        ].map((kpi) => {
          const Icon = kpi.icon;
          return (
            <Link
              key={kpi.label}
              to={kpi.to}
              className="rounded-xl border border-hairline bg-surface p-5 hover:border-[#6B0F1A]/45 transition-colors"
            >
              <Icon className="w-5 h-5 text-[#6B0F1A] dark:text-[#E7C9A9]" />
              <p className="mt-3 font-editorial text-3xl font-bold text-ink tabular-nums">{kpi.value}</p>
              <p className="mt-0.5 text-xs text-ink-muted">{kpi.label}</p>
            </Link>
          );
        })}
      </div>

      {/* Charts Split matching reference showcase */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 rounded-xl border border-hairline bg-surface p-5 sm:p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-editorial text-xl font-semibold text-ink">Registration Trends</h2>
            <span className="text-xs text-ink-muted">Last 5 Months</span>
          </div>
          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={data.registrationTrend} margin={{ top: 10, right: 16, left: -18, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E5D4C5" vertical={false} />
                <XAxis dataKey="month" tick={{ fill: '#846464', fontSize: 12 }} axisLine={false} tickLine={false} />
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
                <Line
                  type="monotone"
                  dataKey="registrations"
                  name="Registrations"
                  stroke="#6B0F1A"
                  strokeWidth={2.5}
                  dot={{ fill: '#FDF9F5', stroke: '#6B0F1A', strokeWidth: 2, r: 4 }}
                  activeDot={{ r: 6, fill: '#D17B8F' }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-5 rounded-xl border border-hairline bg-surface p-5 sm:p-6">
          <h2 className="font-editorial text-xl font-semibold text-ink mb-4">Event Categories</h2>
          <div className="flex flex-col sm:flex-row items-center gap-6">
            <div className="h-[200px] w-[200px] shrink-0">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={data.categoryDistribution}
                    dataKey="count"
                    nameKey="name"
                    innerRadius={52}
                    outerRadius={82}
                    paddingAngle={2}
                    stroke="none"
                  >
                    {data.categoryDistribution.map((_, i) => (
                      <Cell key={i} fill={CHART_PALETTE[i % CHART_PALETTE.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <ul className="space-y-2.5 text-xs flex-1 w-full">
              {data.categoryDistribution.map((c, i) => (
                <li key={c.name} className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 text-ink-secondary">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: CHART_PALETTE[i % CHART_PALETTE.length] }}
                    />
                    {c.name}
                  </span>
                  <span className="font-semibold text-ink tabular-nums">
                    {Math.round((c.count / totalCat) * 100)}%
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      {/* Secondary Stats & Recent Audit Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 rounded-xl border border-hairline bg-surface p-5 sm:p-6">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <ScrollText className="w-4 h-4 text-[#6B0F1A] dark:text-[#E7C9A9]" />
              <h2 className="font-editorial text-xl font-semibold text-ink">Recent Administrative Activity</h2>
            </div>
            <Link to="/admin/audit-logs" className="text-xs font-semibold text-[#6B0F1A] dark:text-[#E7C9A9] hover:underline">
              View Audit Logs
            </Link>
          </div>
          <div className="divide-y divide-hairline">
            {data.recentAuditLogs.map((log) => (
              <div key={log.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                <p className="text-sm text-ink">{log.summary}</p>
                <span className="text-[11px] text-ink-muted tabular-nums whitespace-nowrap shrink-0">
                  {formatDateTime(log.createdAt)}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-4 rounded-xl border border-hairline bg-surface p-5 sm:p-6 space-y-3">
          <h2 className="font-editorial text-xl font-semibold text-ink">Operations Snapshot</h2>
          <div className="divide-y divide-hairline text-sm">
            <div className="py-2.5 flex justify-between">
              <span className="text-ink-secondary">Upcoming Published</span>
              <span className="font-semibold text-ink tabular-nums">{data.stats.upcomingEvents}</span>
            </div>
            <div className="py-2.5 flex justify-between">
              <span className="text-ink-secondary">Draft Events</span>
              <span className="font-semibold text-ink tabular-nums">{data.stats.draftEvents}</span>
            </div>
            <div className="py-2.5 flex justify-between">
              <span className="text-ink-secondary">Completed Events</span>
              <span className="font-semibold text-ink tabular-nums">{data.stats.completedEvents}</span>
            </div>
            <div className="py-2.5 flex justify-between">
              <span className="text-ink-secondary">Active Registrations</span>
              <span className="font-semibold text-ink tabular-nums">{data.stats.totalRegistrations}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
