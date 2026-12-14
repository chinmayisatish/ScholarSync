import { Download, Search } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { ConfirmDialog } from '../../components/ConfirmDialog.tsx';
import { PageSkeleton } from '../../components/LoadingSkeleton.tsx';
import { useToast } from '../../context/ToastContext.tsx';
import { apiRequest } from '../../lib/api.ts';
import { downloadCsv, formatDateTime } from '../../lib/format.ts';
import type { AcademicEvent, RegistrationRecord, UserProfile } from '../../types.ts';

interface AdminStudentRow extends UserProfile {
  registrationCount: number;
  attendedCount: number;
  certificatesCount: number;
}

export function AdminStudentsPage() {
  const { showToast } = useToast();
  const [students, setStudents] = useState<AdminStudentRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [department, setDepartment] = useState('all');
  const [semester, setSemester] = useState('all');
  const [toggleTarget, setToggleTarget] = useState<AdminStudentRow | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const p = new URLSearchParams();
      if (search.trim()) p.set('search', search.trim());
      if (department !== 'all') p.set('department', department);
      if (semester !== 'all') p.set('semester', semester);
      const res = await apiRequest<{ students: AdminStudentRow[] }>(`/api/admin/students?${p}`);
      setStudents(res.students);
    } finally {
      setLoading(false);
    }
  }, [search, department, semester]);

  useEffect(() => {
    const t = window.setTimeout(load, 180);
    return () => window.clearTimeout(t);
  }, [load]);

  const handleToggleStatus = async () => {
    if (!toggleTarget) return;
    setBusy(true);
    const nextStatus = toggleTarget.accountStatus === 'active' ? 'suspended' : 'active';
    try {
      await apiRequest(`/api/admin/students/${toggleTarget.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ accountStatus: nextStatus }),
      });
      showToast(`${toggleTarget.fullName} is now ${nextStatus}.`, 'info');
      setToggleTarget(null);
      await load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to update status.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleExport = () => {
    downloadCsv(
      'scholarsync-students.csv',
      ['Full Name', 'USN', 'Email', 'Department', 'Semester', 'Status', 'Registrations', 'Attended', 'Certificates'],
      students.map((s) => [
        s.fullName,
        s.studentId,
        s.email,
        s.department,
        s.semester,
        s.accountStatus,
        s.registrationCount,
        s.attendedCount,
        s.certificatesCount,
      ]),
    );
  };

  const depts = ['Computer Science', 'Information Science', 'Electronics', 'Data Science', 'Mechanical'];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-editorial text-3xl sm:text-4xl font-bold text-ink">Manage Students</h1>
          <p className="mt-1 text-sm text-ink-secondary">View student profiles, participation totals, and account access status.</p>
        </div>
        <button
          type="button"
          onClick={handleExport}
          className="inline-flex items-center gap-1.5 rounded-lg border border-hairline bg-surface px-4 py-2 text-xs font-semibold text-ink hover:bg-surface-muted"
        >
          <Download className="w-3.5 h-3.5" /> Export CSV
        </button>
      </div>

      <div className="rounded-xl border border-hairline bg-surface p-4 grid grid-cols-1 sm:grid-cols-4 gap-3">
        <div className="relative sm:col-span-2">
          <Search className="w-4 h-4 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, USN, email..."
            className="w-full rounded-lg border border-hairline bg-surface-soft pl-9 pr-3 py-2 text-sm text-ink"
          />
        </div>
        <select
          value={department}
          onChange={(e) => setDepartment(e.target.value)}
          className="rounded-lg border border-hairline bg-surface-soft px-3 py-2 text-sm text-ink"
        >
          <option value="all">All Departments</option>
          {depts.map((d) => <option key={d} value={d}>{d}</option>)}
        </select>
        <select
          value={semester}
          onChange={(e) => setSemester(e.target.value)}
          className="rounded-lg border border-hairline bg-surface-soft px-3 py-2 text-sm text-ink"
        >
          <option value="all">All Semesters</option>
          {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => <option key={s} value={s}>Semester {s}</option>)}
        </select>
      </div>

      {loading ? (
        <PageSkeleton />
      ) : (
        <div className="rounded-xl border border-hairline bg-surface overflow-x-auto">
          <table className="w-full text-left text-sm min-w-[780px]">
            <thead className="border-b border-hairline bg-surface-soft text-xs font-semibold text-ink-muted">
              <tr>
                <th className="px-5 py-3">Student</th>
                <th className="px-4 py-3">Department</th>
                <th className="px-4 py-3 text-right">Registered</th>
                <th className="px-4 py-3 text-right">Attended</th>
                <th className="px-4 py-3 text-right">Certificates</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-5 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-hairline">
              {students.map((s) => (
                <tr key={s.id}>
                  <td className="px-5 py-3.5">
                    <p className="font-semibold text-ink">{s.fullName}</p>
                    <p className="text-xs text-ink-muted font-mono">{s.studentId} · {s.email}</p>
                  </td>
                  <td className="px-4 py-3.5 text-xs text-ink-secondary">{s.department} · Sem {s.semester}</td>
                  <td className="px-4 py-3.5 text-right text-xs tabular-nums text-ink">{s.registrationCount}</td>
                  <td className="px-4 py-3.5 text-right text-xs tabular-nums text-ink">{s.attendedCount}</td>
                  <td className="px-4 py-3.5 text-right text-xs tabular-nums text-ink">{s.certificatesCount}</td>
                  <td className="px-4 py-3.5 text-xs font-semibold capitalize text-[#6B0F1A] dark:text-[#E7C9A9]">
                    {s.accountStatus}
                  </td>
                  <td className="px-5 py-3.5 text-right">
                    <button
                      type="button"
                      onClick={() => setToggleTarget(s)}
                      className="rounded-lg border border-hairline px-3 py-1.5 text-xs font-semibold text-ink hover:bg-surface-muted"
                    >
                      {s.accountStatus === 'active' ? 'Suspend' : 'Reactivate'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(toggleTarget)}
        title={toggleTarget?.accountStatus === 'active' ? 'Suspend Student Account?' : 'Reactivate Account?'}
        description={
          toggleTarget?.accountStatus === 'active'
            ? `Suspending ${toggleTarget.fullName} will block portal access until reactivated.`
            : `Restore access for ${toggleTarget?.fullName}.`
        }
        confirmLabel={toggleTarget?.accountStatus === 'active' ? 'Suspend' : 'Reactivate'}
        busy={busy}
        onCancel={() => setToggleTarget(null)}
        onConfirm={handleToggleStatus}
      />
    </div>
  );
}

export function AdminRegistrationsPage() {
  const { showToast } = useToast();
  const [events, setEvents] = useState<AcademicEvent[]>([]);
  const [registrations, setRegistrations] = useState<RegistrationRecord[]>([]);
  const [eventId, setEventId] = useState('all');
  const [status, setStatus] = useState('all');
  const [search, setSearch] = useState('');
  const [cancelTarget, setCancelTarget] = useState<RegistrationRecord | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const p = new URLSearchParams();
    if (eventId !== 'all') p.set('eventId', eventId);
    if (status !== 'all') p.set('status', status);
    if (search.trim()) p.set('search', search.trim());
    const [evRes, regRes] = await Promise.all([
      apiRequest<{ events: AcademicEvent[] }>('/api/admin/events'),
      apiRequest<{ registrations: RegistrationRecord[] }>(`/api/admin/registrations?${p}`),
    ]);
    setEvents(evRes.events);
    setRegistrations(regRes.registrations);
  }, [eventId, status, search]);

  useEffect(() => {
    load();
  }, [load]);

  const handleCancel = async (reason?: string) => {
    if (!cancelTarget) return;
    setBusy(true);
    try {
      await apiRequest(`/api/admin/registrations/${cancelTarget.id}/cancel`, {
        method: 'POST',
        body: JSON.stringify({ reason }),
      });
      setCancelTarget(null);
      showToast('Registration cancelled and student notified.', 'info');
      await load();
    } finally {
      setBusy(false);
    }
  };

  const handlePromote = async (regId: string) => {
    setBusy(true);
    try {
      await apiRequest(`/api/admin/registrations/${regId}/promote`, { method: 'POST' });
      showToast('Waitlisted student promoted to confirmed!', 'success');
      await load();
    } finally {
      setBusy(false);
    }
  };

  const handleExport = () => {
    downloadCsv(
      'scholarsync-registrations.csv',
      ['Registration Code', 'Student', 'USN', 'Event', 'Status', 'Registered At', 'Attendance'],
      registrations.map((r) => [
        r.registrationCode,
        r.student?.fullName || '',
        r.student?.studentId || '',
        r.event?.title || '',
        r.status,
        formatDateTime(r.registeredAt),
        r.attendance ? 'Present' : 'Not recorded',
      ]),
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-editorial text-3xl sm:text-4xl font-bold text-ink">Registrations</h1>
          <p className="mt-1 text-sm text-ink-secondary">Manage event-wise participants, promote waitlists, and export rosters.</p>
        </div>
        <button
          type="button"
          onClick={handleExport}
          className="inline-flex items-center gap-1.5 rounded-lg border border-hairline bg-surface px-4 py-2 text-xs font-semibold text-ink hover:bg-surface-muted"
        >
          <Download className="w-3.5 h-3.5" /> Export CSV
        </button>
      </div>

      <div className="rounded-xl border border-hairline bg-surface p-4 grid grid-cols-1 md:grid-cols-4 gap-3">
        <div className="relative">
          <Search className="w-4 h-4 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Code, student, event..."
            className="w-full rounded-lg border border-hairline bg-surface-soft pl-9 pr-3 py-2 text-sm text-ink"
          />
        </div>
        <select
          value={eventId}
          onChange={(e) => setEventId(e.target.value)}
          className="md:col-span-2 rounded-lg border border-hairline bg-surface-soft px-3 py-2 text-sm text-ink"
        >
          <option value="all">All Events</option>
          {events.map((ev) => <option key={ev.id} value={ev.id}>{ev.title}</option>)}
        </select>
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className="rounded-lg border border-hairline bg-surface-soft px-3 py-2 text-sm text-ink"
        >
          <option value="all">All Statuses</option>
          <option value="confirmed">Confirmed</option>
          <option value="waitlisted">Waitlisted</option>
          <option value="completed">Completed</option>
          <option value="cancelled">Cancelled</option>
        </select>
      </div>

      <div className="rounded-xl border border-hairline bg-surface overflow-x-auto">
        <table className="w-full text-left text-sm min-w-[820px]">
          <thead className="border-b border-hairline bg-surface-soft text-xs font-semibold text-ink-muted">
            <tr>
              <th className="px-5 py-3">Pass Code</th>
              <th className="px-4 py-3">Student</th>
              <th className="px-4 py-3">Event</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Attendance</th>
              <th className="px-5 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-hairline">
            {registrations.map((r) => (
              <tr key={r.id}>
                <td className="px-5 py-3 font-mono text-xs text-[#6B0F1A] dark:text-[#E7C9A9]">{r.registrationCode}</td>
                <td className="px-4 py-3">
                  <p className="font-semibold text-ink">{r.student?.fullName}</p>
                  <p className="text-xs font-mono text-ink-muted">{r.student?.studentId}</p>
                </td>
                <td className="px-4 py-3 text-xs text-ink-secondary">{r.event?.title}</td>
                <td className="px-4 py-3 text-xs font-semibold capitalize text-ink">{r.status}</td>
                <td className="px-4 py-3 text-xs text-ink-muted">{r.attendance ? 'Present' : '—'}</td>
                <td className="px-5 py-3 text-right space-x-2">
                  {r.status === 'waitlisted' && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handlePromote(r.id)}
                      className="rounded-lg bg-[#6B0F1A] px-2.5 py-1 text-[11px] font-semibold text-[#F8EFE6]"
                    >
                      Promote
                    </button>
                  )}
                  {(r.status === 'confirmed' || r.status === 'waitlisted') && (
                    <button
                      type="button"
                      onClick={() => setCancelTarget(r)}
                      className="rounded-lg border border-hairline px-2.5 py-1 text-[11px] font-medium text-ink-secondary hover:bg-surface-muted"
                    >
                      Cancel
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ConfirmDialog
        open={Boolean(cancelTarget)}
        title="Cancel Registration?"
        description={`Cancel ${cancelTarget?.registrationCode} for ${cancelTarget?.student?.fullName}?`}
        confirmLabel="Cancel Registration"
        requireReason
        busy={busy}
        onCancel={() => setCancelTarget(null)}
        onConfirm={handleCancel}
      />
    </div>
  );
}
