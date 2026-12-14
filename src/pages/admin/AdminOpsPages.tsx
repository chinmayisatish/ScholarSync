import { Award, Download, Megaphone, Moon, Printer, Sun } from 'lucide-react';
import React, { useCallback, useEffect, useState } from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { ConfirmDialog } from '../../components/ConfirmDialog.tsx';
import { PageSkeleton } from '../../components/LoadingSkeleton.tsx';
import { useAuth } from '../../context/AuthContext.tsx';
import { useTheme } from '../../context/ThemeContext.tsx';
import { useToast } from '../../context/ToastContext.tsx';
import { apiRequest } from '../../lib/api.ts';
import { downloadAdminReportPdf, downloadCsv, formatDateTime } from '../../lib/format.ts';
import type { AcademicEvent, AnnouncementItem, AuditLogItem, CertificateRecord, PlatformStats } from '../../types.ts';

interface EligibleAttendee {
  registrationId: string;
  registrationCode: string;
  eventId: string;
  eventTitle: string;
  studentId: string;
  studentName: string;
  department: string;
  checkedInAt: string;
  alreadyIssued: boolean;
  certificateCode?: string;
}

export function AdminCertificatesPage() {
  const { showToast } = useToast();
  const [events, setEvents] = useState<AcademicEvent[]>([]);
  const [eventId, setEventId] = useState('all');
  const [eligible, setEligible] = useState<EligibleAttendee[]>([]);
  const [certificates, setCertificates] = useState<CertificateRecord[]>([]);
  const [revokeTarget, setRevokeTarget] = useState<CertificateRecord | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async (evId: string) => {
    const q = evId !== 'all' ? `?eventId=${encodeURIComponent(evId)}` : '';
    const [evRes, cRes] = await Promise.all([
      apiRequest<{ events: AcademicEvent[] }>('/api/admin/events'),
      apiRequest<{ eligible: EligibleAttendee[]; certificates: CertificateRecord[] }>(`/api/admin/certificates${q}`),
    ]);
    setEvents(evRes.events);
    setEligible(cRes.eligible);
    setCertificates(cRes.certificates);
  }, []);

  useEffect(() => {
    load(eventId);
  }, [eventId, load]);

  const issue = async (regIds: string[]) => {
    setBusy(true);
    try {
      const res = await apiRequest<{ issued: CertificateRecord[] }>('/api/admin/certificates/issue', {
        method: 'POST',
        body: JSON.stringify({ registrationIds: regIds }),
      });
      showToast(`Issued ${res.issued.length} certificate(s).`, 'success');
      await load(eventId);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to issue certificates.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const revoke = async (reason?: string) => {
    if (!revokeTarget) return;
    setBusy(true);
    try {
      await apiRequest(`/api/admin/certificates/${revokeTarget.id}/revoke`, {
        method: 'POST',
        body: JSON.stringify({ reason }),
      });
      setRevokeTarget(null);
      showToast('Certificate revoked and logged.', 'info');
      await load(eventId);
    } finally {
      setBusy(false);
    }
  };

  const pendingEligible = eligible.filter((e) => !e.alreadyIssued);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-editorial text-3xl sm:text-4xl font-bold text-ink">Certificate Management</h1>
          <p className="mt-1 text-sm text-ink-secondary">Issue certificates strictly to verified attendees or revoke existing records.</p>
        </div>
        {pendingEligible.length > 0 && (
          <button
            type="button"
            disabled={busy}
            onClick={() => issue(pendingEligible.map((p) => p.registrationId))}
            className="inline-flex items-center gap-2 rounded-lg bg-[#6B0F1A] px-4 py-2.5 text-sm font-semibold text-[#F8EFE6]"
          >
            <Award className="w-4 h-4" /> Issue All Eligible ({pendingEligible.length})
          </button>
        )}
      </div>

      <select
        value={eventId}
        onChange={(e) => setEventId(e.target.value)}
        className="w-full max-w-md rounded-lg border border-hairline bg-surface px-3.5 py-2.5 text-sm text-ink"
      >
        <option value="all">All Certificate-Enabled Events</option>
        {events.filter((e) => e.certificateEnabled).map((ev) => (
          <option key={ev.id} value={ev.id}>{ev.title}</option>
        ))}
      </select>

      <div className="rounded-xl border border-hairline bg-surface overflow-x-auto">
        <div className="px-5 py-4 border-b border-hairline">
          <h2 className="font-editorial text-xl font-semibold text-ink">Eligible Verified Attendees</h2>
        </div>
        <table className="w-full text-left text-sm min-w-[680px]">
          <thead className="border-b border-hairline bg-surface-soft text-xs font-semibold text-ink-muted">
            <tr>
              <th className="px-5 py-3">Student</th>
              <th className="px-4 py-3">Event</th>
              <th className="px-4 py-3">Checked In</th>
              <th className="px-5 py-3 text-right">Status / Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-hairline">
            {eligible.length === 0 ? (
              <tr>
                <td colSpan={4} className="px-5 py-8 text-center text-ink-muted">No verified attendees found.</td>
              </tr>
            ) : (
              eligible.map((item) => (
                <tr key={item.registrationId}>
                  <td className="px-5 py-3">
                    <p className="font-semibold text-ink">{item.studentName}</p>
                    <p className="text-xs font-mono text-ink-muted">{item.studentId}</p>
                  </td>
                  <td className="px-4 py-3 text-xs text-ink-secondary">{item.eventTitle}</td>
                  <td className="px-4 py-3 text-xs text-ink-secondary tabular-nums">{formatDateTime(item.checkedInAt)}</td>
                  <td className="px-5 py-3 text-right">
                    {item.alreadyIssued ? (
                      <span className="text-xs font-mono text-[#6B0F1A] dark:text-[#E7C9A9]">Issued · {item.certificateCode}</span>
                    ) : (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => issue([item.registrationId])}
                        className="rounded-lg bg-[#6B0F1A] px-3 py-1.5 text-xs font-semibold text-[#F8EFE6]"
                      >
                        Issue Certificate
                      </button>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <div className="rounded-xl border border-hairline bg-surface overflow-x-auto">
        <div className="px-5 py-4 border-b border-hairline">
          <h2 className="font-editorial text-xl font-semibold text-ink">Issuance History</h2>
        </div>
        <table className="w-full text-left text-sm min-w-[700px]">
          <thead className="border-b border-hairline bg-surface-soft text-xs font-semibold text-ink-muted">
            <tr>
              <th className="px-5 py-3">Code</th>
              <th className="px-4 py-3">Recipient</th>
              <th className="px-4 py-3">Event</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-5 py-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-hairline">
            {certificates.map((c) => (
              <tr key={c.id}>
                <td className="px-5 py-3 font-mono text-xs text-[#6B0F1A] dark:text-[#E7C9A9]">{c.certificateCode}</td>
                <td className="px-4 py-3 text-sm font-medium text-ink">{c.studentName}</td>
                <td className="px-4 py-3 text-xs text-ink-secondary">{c.eventTitle}</td>
                <td className="px-4 py-3 text-xs font-semibold capitalize text-ink">{c.status}</td>
                <td className="px-5 py-3 text-right">
                  {c.status === 'issued' ? (
                    <button
                      type="button"
                      onClick={() => setRevokeTarget(c)}
                      className="rounded-lg border border-hairline px-3 py-1 text-xs font-medium text-ink-secondary hover:bg-surface-muted"
                    >
                      Revoke
                    </button>
                  ) : (
                    <span className="text-xs text-ink-muted">Revoked</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ConfirmDialog
        open={Boolean(revokeTarget)}
        title="Revoke Certificate?"
        description={`Revoking ${revokeTarget?.certificateCode} will mark it invalid on the public verification portal.`}
        confirmLabel="Revoke Certificate"
        requireReason
        busy={busy}
        onCancel={() => setRevokeTarget(null)}
        onConfirm={revoke}
      />
    </div>
  );
}

export function AdminAnnouncementsPage() {
  const { showToast } = useToast();
  const [announcements, setAnnouncements] = useState<AnnouncementItem[]>([]);
  const [events, setEvents] = useState<AcademicEvent[]>([]);
  const [form, setForm] = useState({
    title: '',
    content: '',
    targetType: 'all' as 'all' | 'department' | 'event',
    targetId: 'Computer Science',
  });
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const [aRes, eRes] = await Promise.all([
      apiRequest<{ announcements: AnnouncementItem[] }>('/api/admin/announcements'),
      apiRequest<{ events: AcademicEvent[] }>('/api/admin/events'),
    ]);
    setAnnouncements(aRes.announcements);
    setEvents(eRes.events);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await apiRequest<{ recipientCount: number }>('/api/admin/announcements', {
        method: 'POST',
        body: JSON.stringify({
          title: form.title,
          content: form.content,
          targetType: form.targetType,
          targetId: form.targetType === 'all' ? undefined : form.targetId,
        }),
      });
      showToast(`Announcement delivered to ${res.recipientCount} student(s).`, 'success');
      setForm({ title: '', content: '', targetType: 'all', targetId: 'Computer Science' });
      await load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to publish announcement.', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-editorial text-3xl sm:text-4xl font-bold text-ink">Announcements</h1>
        <p className="mt-1 text-sm text-ink-secondary">Broadcast targeted updates to all students, specific departments, or event attendees.</p>
      </div>

      <form onSubmit={handleSubmit} className="rounded-xl border border-hairline bg-surface p-6 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-ink-secondary mb-1">Title *</label>
            <input
              required
              value={form.title}
              onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
              placeholder="Schedule update or reminder"
              className="w-full rounded-lg border border-hairline bg-surface-soft px-3.5 py-2 text-sm text-ink"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-ink-secondary mb-1">Target Audience</label>
              <select
                value={form.targetType}
                onChange={(e) =>
                  setForm((p) => ({
                    ...p,
                    targetType: e.target.value as 'all' | 'department' | 'event',
                    targetId: e.target.value === 'event' ? events[0]?.id || '' : 'Computer Science',
                  }))
                }
                className="w-full rounded-lg border border-hairline bg-surface-soft px-3 py-2 text-sm text-ink"
              >
                <option value="all">All Students</option>
                <option value="department">Department</option>
                <option value="event">Event Participants</option>
              </select>
            </div>
            {form.targetType === 'department' && (
              <div>
                <label className="block text-xs font-semibold text-ink-secondary mb-1">Department</label>
                <select
                  value={form.targetId}
                  onChange={(e) => setForm((p) => ({ ...p, targetId: e.target.value }))}
                  className="w-full rounded-lg border border-hairline bg-surface-soft px-3 py-2 text-sm text-ink"
                >
                  {['Computer Science', 'Information Science', 'Electronics', 'Data Science', 'Mechanical'].map((d) => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </select>
              </div>
            )}
            {form.targetType === 'event' && (
              <div>
                <label className="block text-xs font-semibold text-ink-secondary mb-1">Event</label>
                <select
                  value={form.targetId}
                  onChange={(e) => setForm((p) => ({ ...p, targetId: e.target.value }))}
                  className="w-full rounded-lg border border-hairline bg-surface-soft px-3 py-2 text-sm text-ink"
                >
                  {events.map((ev) => <option key={ev.id} value={ev.id}>{ev.title}</option>)}
                </select>
              </div>
            )}
          </div>
        </div>
        <textarea
          required
          rows={3}
          value={form.content}
          onChange={(e) => setForm((p) => ({ ...p, content: e.target.value }))}
          placeholder="Write your announcement message..."
          className="w-full rounded-lg border border-hairline bg-surface-soft px-3.5 py-2 text-sm text-ink"
        />
        <button
          type="submit"
          disabled={busy}
          className="inline-flex items-center gap-2 rounded-lg bg-[#6B0F1A] px-5 py-2.5 text-sm font-semibold text-[#F8EFE6]"
        >
          <Megaphone className="w-4 h-4" />
          {busy ? 'Publishing...' : 'Publish Announcement'}
        </button>
      </form>

      <div className="rounded-xl border border-hairline bg-surface divide-y divide-hairline">
        {announcements.map((a) => (
          <div key={a.id} className="p-5 space-y-1">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-semibold text-ink">{a.title}</h3>
              <span className="text-xs text-[#8C4152] dark:text-[#E5B2BE]">
                {a.targetLabel} · {formatDateTime(a.createdAt)}
              </span>
            </div>
            <p className="text-sm text-ink-secondary leading-relaxed">{a.content}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

interface ReportPayload {
  stats: PlatformStats;
  eventSummary: Array<{
    id: string;
    title: string;
    category: string;
    department: string;
    status: string;
    capacity: number;
    confirmed: number;
    waitlisted: number;
    attended: number;
    attendanceRate: number;
    certificatesIssued: number;
  }>;
  departmentReport: Array<{ department: string; students: number; registrations: number; attendance: number }>;
  categoryReport: Array<{ category: string; events: number; registrations: number }>;
}

export function AdminReportsPage() {
  const [report, setReport] = useState<ReportPayload | null>(null);

  useEffect(() => {
    apiRequest<ReportPayload>('/api/admin/reports').then(setReport);
  }, []);

  if (!report) return <PageSkeleton />;

  const exportCsv = () => {
    downloadCsv(
      'scholarsync-event-report.csv',
      ['Event', 'Category', 'Department', 'Status', 'Capacity', 'Confirmed', 'Waitlisted', 'Attended', 'Attendance %', 'Certificates'],
      report.eventSummary.map((r) => [
        r.title,
        r.category,
        r.department,
        r.status,
        r.capacity,
        r.confirmed,
        r.waitlisted,
        r.attended,
        `${r.attendanceRate}%`,
        r.certificatesIssued,
      ]),
    );
  };

  const exportPdf = () => {
    downloadAdminReportPdf(
      'Academic Event Participation & Attendance Report',
      `Generated ${new Date().toLocaleDateString('en-IN')} · Demonstration preview records`,
      [
        { label: 'Total Events', value: String(report.stats.totalEvents) },
        { label: 'Registered Students', value: String(report.stats.registeredStudents) },
        { label: 'Active Registrations', value: String(report.stats.totalRegistrations) },
        { label: 'Certificates Issued', value: String(report.stats.certificatesIssued) },
      ],
      ['Event', 'Dept', 'Seats', 'Attended', 'Certs'],
      report.eventSummary.map((r) => [r.title, r.department, `${r.confirmed}/${r.capacity}`, r.attended, r.certificatesIssued]),
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-editorial text-3xl sm:text-4xl font-bold text-ink">Reports & Analytics</h1>
          <p className="mt-1 text-sm text-ink-secondary">Department-wise participation, attendance rates, and exportable summaries.</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={exportCsv}
            className="inline-flex items-center gap-1.5 rounded-lg border border-hairline bg-surface px-3.5 py-2 text-xs font-semibold text-ink hover:bg-surface-muted"
          >
            <Download className="w-3.5 h-3.5" /> Export CSV
          </button>
          <button
            type="button"
            onClick={exportPdf}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#6B0F1A] px-3.5 py-2 text-xs font-semibold text-[#F8EFE6]"
          >
            <Printer className="w-3.5 h-3.5" /> Printable PDF
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-xl border border-hairline bg-surface p-5 sm:p-6">
          <h2 className="font-editorial text-xl font-semibold text-ink mb-4">Department Participation</h2>
          <div className="h-[240px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={report.departmentReport} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E5D4C5" vertical={false} />
                <XAxis dataKey="department" tick={{ fill: '#846464', fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fill: '#846464', fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip />
                <Bar dataKey="registrations" name="Registrations" fill="#6B0F1A" radius={[4, 4, 0, 0]} />
                <Bar dataKey="attendance" name="Attendance" fill="#D17B8F" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl border border-hairline bg-surface p-5 sm:p-6">
          <h2 className="font-editorial text-xl font-semibold text-ink mb-4">Category Demand</h2>
          <div className="h-[240px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={report.categoryReport} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E5D4C5" vertical={false} />
                <XAxis dataKey="category" tick={{ fill: '#846464', fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fill: '#846464', fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip />
                <Bar dataKey="registrations" name="Registrations" fill="#87202D" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="rounded-xl border border-hairline bg-surface overflow-x-auto">
        <table className="w-full text-left text-sm min-w-[780px]">
          <thead className="border-b border-hairline bg-surface-soft text-xs font-semibold text-ink-muted">
            <tr>
              <th className="px-5 py-3">Event</th>
              <th className="px-4 py-3">Category</th>
              <th className="px-4 py-3 text-right">Confirmed</th>
              <th className="px-4 py-3 text-right">Attended</th>
              <th className="px-4 py-3 text-right">Rate</th>
              <th className="px-5 py-3 text-right">Certificates</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-hairline">
            {report.eventSummary.map((r) => (
              <tr key={r.id}>
                <td className="px-5 py-3 font-medium text-ink">{r.title}</td>
                <td className="px-4 py-3 text-xs text-ink-secondary">{r.category}</td>
                <td className="px-4 py-3 text-right text-xs tabular-nums">{r.confirmed} / {r.capacity}</td>
                <td className="px-4 py-3 text-right text-xs tabular-nums">{r.attended}</td>
                <td className="px-4 py-3 text-right text-xs tabular-nums font-semibold text-[#6B0F1A] dark:text-[#E7C9A9]">{r.attendanceRate}%</td>
                <td className="px-5 py-3 text-right text-xs tabular-nums">{r.certificatesIssued}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function AdminAuditLogsPage() {
  const [logs, setLogs] = useState<AuditLogItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiRequest<{ logs: AuditLogItem[] }>('/api/admin/audit-logs')
      .then((res) => setLogs(res.logs))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <PageSkeleton />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-editorial text-3xl sm:text-4xl font-bold text-ink">Audit Logs</h1>
        <p className="mt-1 text-sm text-ink-secondary">Immutable chronological record of administrative actions.</p>
      </div>
      <div className="rounded-xl border border-hairline bg-surface overflow-x-auto">
        <table className="w-full text-left text-sm min-w-[740px]">
          <thead className="border-b border-hairline bg-surface-soft text-xs font-semibold text-ink-muted">
            <tr>
              <th className="px-5 py-3">Timestamp</th>
              <th className="px-4 py-3">Actor</th>
              <th className="px-4 py-3">Action</th>
              <th className="px-5 py-3">Details</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-hairline">
            {logs.map((log) => (
              <tr key={log.id}>
                <td className="px-5 py-3 text-xs tabular-nums text-ink-muted whitespace-nowrap">
                  {formatDateTime(log.createdAt)}
                </td>
                <td className="px-4 py-3 text-xs font-semibold text-ink whitespace-nowrap">{log.actorName}</td>
                <td className="px-4 py-3 font-mono text-[11px] text-[#6B0F1A] dark:text-[#E7C9A9] whitespace-nowrap">
                  {log.action}
                </td>
                <td className="px-5 py-3 text-xs text-ink-secondary">{log.summary}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function AdminSettingsPage() {
  const { user } = useAuth();
  const { theme, toggleTheme } = useTheme();

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h1 className="font-editorial text-3xl sm:text-4xl font-bold text-ink">Administrator Settings</h1>
        <p className="mt-1 text-sm text-ink-secondary">Account overview and workspace display preferences.</p>
      </div>

      <div className="rounded-xl border border-hairline bg-surface p-6 space-y-3 text-sm">
        <h2 className="font-editorial text-lg font-semibold text-ink">Administrator Account</h2>
        <p><span className="text-ink-muted">Name:</span> <span className="font-semibold text-ink">{user?.fullName}</span></p>
        <p><span className="text-ink-muted">Email:</span> <span className="text-ink">{user?.email}</span></p>
        <p><span className="text-ink-muted">Staff ID:</span> <span className="font-mono text-ink">{user?.studentId}</span></p>
        <p><span className="text-ink-muted">Access Level:</span> <span className="font-semibold text-[#6B0F1A] dark:text-[#E7C9A9]">Verified Administrator</span></p>
      </div>

      <div className="rounded-xl border border-hairline bg-surface p-6 flex items-center justify-between gap-4">
        <div>
          <h2 className="font-editorial text-lg font-semibold text-ink">Theme Preference</h2>
          <p className="text-xs text-ink-secondary">Toggle warm ivory light mode or deep burgundy dark mode.</p>
        </div>
        <button
          type="button"
          onClick={toggleTheme}
          className="inline-flex items-center gap-2 rounded-lg border border-hairline bg-surface-soft px-4 py-2 text-xs font-semibold text-ink"
        >
          {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
          {theme === 'light' ? 'Dark Mode' : 'Light Mode'}
        </button>
      </div>

      <div className="rounded-xl border border-[#E7C9A9] dark:border-[#61333A] bg-[#F9F0E5] dark:bg-[#361A1F] p-5 text-xs text-ink-secondary leading-relaxed">
        <p className="font-semibold text-ink mb-1">Storage Notice</p>
        This preview persists records to a local file-backed JSON store (`data/store.json`) with salted scrypt password hashing and HTTP-only signed session cookies. To deploy against production PostgreSQL, configure external credentials in `.env` as documented in `/docs`.
      </div>
    </div>
  );
}
