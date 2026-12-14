import { Award, Bell, Bookmark, Check, CheckCircle2, Moon, Sun } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CertificateCard } from '../../components/CertificateCard.tsx';
import { EventCard } from '../../components/EventCard.tsx';
import { PageSkeleton } from '../../components/LoadingSkeleton.tsx';
import { useAuth } from '../../context/AuthContext.tsx';
import { useTheme } from '../../context/ThemeContext.tsx';
import { useToast } from '../../context/ToastContext.tsx';
import { apiRequest } from '../../lib/api.ts';
import { formatDateTime } from '../../lib/format.ts';
import type { AcademicEvent, CertificateRecord, NotificationItem, UserProfile } from '../../types.ts';

export function MyCertificatesPage() {
  const [certs, setCerts] = useState<CertificateRecord[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiRequest<{ certificates: CertificateRecord[] }>('/api/certificates')
      .then((res) => setCerts(res.certificates))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <PageSkeleton />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-editorial text-3xl sm:text-4xl font-bold text-ink">My Certificates</h1>
        <p className="mt-1 text-sm text-ink-secondary">View and download verified completion certificates issued by organizers.</p>
      </div>
      {certs.length === 0 ? (
        <div className="rounded-xl border border-hairline bg-surface p-12 text-center">
          <Award className="w-9 h-9 mx-auto text-[#AD586C] opacity-70" />
          <p className="mt-3 font-editorial text-xl text-ink">No certificates issued yet</p>
          <p className="mt-1 text-sm text-ink-secondary">Attend a certificate-eligible event and check in using your QR pass to earn one.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-8">
          {certs.map((cert) => (
            <CertificateCard key={cert.id} cert={cert} compact />
          ))}
        </div>
      )}
    </div>
  );
}

export function SavedEventsPage() {
  const { showToast } = useToast();
  const [items, setItems] = useState<Array<{ id: string; eventId: string; event: AcademicEvent }>>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiRequest<{ savedEvents: Array<{ id: string; eventId: string; event: AcademicEvent }> }>('/api/saved-events')
      .then((res) => setItems(res.savedEvents))
      .finally(() => setLoading(false));
  }, []);

  const removeSave = async (eventId: string) => {
    try {
      await apiRequest(`/api/saved-events/${eventId}`, { method: 'DELETE' });
      setItems((prev) => prev.filter((i) => i.eventId !== eventId));
      showToast('Removed from bookmarks.', 'info');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to remove bookmark.', 'error');
    }
  };

  if (loading) return <PageSkeleton />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-editorial text-3xl sm:text-4xl font-bold text-ink">Saved Events</h1>
        <p className="mt-1 text-sm text-ink-secondary">Bookmarked academic opportunities to revisit or register later.</p>
      </div>
      {items.length === 0 ? (
        <div className="rounded-xl border border-hairline bg-surface p-12 text-center">
          <Bookmark className="w-8 h-8 mx-auto text-[#AD586C] opacity-70" />
          <p className="mt-3 font-editorial text-xl text-ink">No saved events yet</p>
          <Link to="/student/events" className="mt-4 inline-flex rounded-lg bg-[#6B0F1A] px-4 py-2 text-xs font-semibold text-[#F8EFE6]">
            Explore Events
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {items.map((item) => (
            <EventCard
              key={item.id}
              event={item.event}
              to={`/student/events/${item.event.id}`}
              isSaved
              onToggleSave={removeSave}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export function NotificationsPage() {
  const { showToast } = useToast();
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiRequest<{ notifications: NotificationItem[] }>('/api/notifications')
      .then((res) => setItems(res.notifications))
      .finally(() => setLoading(false));
  }, []);

  const markRead = async (id: string) => {
    await apiRequest(`/api/notifications/${id}/read`, { method: 'PATCH' });
    setItems((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
  };

  const markAllRead = async () => {
    await apiRequest('/api/notifications/read-all', { method: 'POST' });
    setItems((prev) => prev.map((n) => ({ ...n, isRead: true })));
    showToast('All notifications marked as read.', 'info');
  };

  if (loading) return <PageSkeleton />;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-editorial text-3xl sm:text-4xl font-bold text-ink">Notifications</h1>
          <p className="mt-1 text-sm text-ink-secondary">Registration confirmations, reminders, waitlist updates, and announcements.</p>
        </div>
        {items.some((n) => !n.isRead) && (
          <button
            type="button"
            onClick={markAllRead}
            className="inline-flex items-center gap-1.5 rounded-lg border border-hairline bg-surface px-3.5 py-2 text-xs font-semibold text-ink hover:bg-surface-muted"
          >
            <Check className="w-3.5 h-3.5" /> Mark all read
          </button>
        )}
      </div>

      <div className="rounded-xl border border-hairline bg-surface divide-y divide-hairline overflow-hidden">
        {items.length === 0 ? (
          <div className="p-12 text-center">
            <Bell className="w-8 h-8 mx-auto text-[#AD586C] opacity-70" />
            <p className="mt-2 font-editorial text-lg text-ink">You are all caught up</p>
          </div>
        ) : (
          items.map((n) => (
            <div
              key={n.id}
              className={`p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                n.isRead ? 'bg-surface' : 'bg-[#FAF0F1]/70 dark:bg-[#361A1F]/60'
              }`}
            >
              <div className="min-w-0 space-y-1">
                <p className="text-sm font-semibold text-ink">
                  {n.title}
                  {!n.isRead && <span className="ml-2 text-[11px] font-medium text-[#6B0F1A] dark:text-[#E7C9A9]">· Unread</span>}
                </p>
                <p className="text-sm text-ink-secondary leading-relaxed">{n.message}</p>
                <p className="text-[11px] text-ink-muted tabular-nums capitalize">
                  {n.type} · {formatDateTime(n.createdAt)}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {n.link && (
                  <Link
                    to={n.link}
                    onClick={() => !n.isRead && markRead(n.id)}
                    className="rounded-lg bg-[#6B0F1A] px-3 py-1.5 text-xs font-semibold text-[#F8EFE6]"
                  >
                    Open
                  </Link>
                )}
                {!n.isRead && (
                  <button
                    type="button"
                    onClick={() => markRead(n.id)}
                    className="rounded-lg border border-hairline px-3 py-1.5 text-xs font-medium text-ink-secondary hover:bg-surface-muted"
                  >
                    Mark Read
                  </button>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

export function StudentProfilePage() {
  const { user, setUser } = useAuth();
  const { showToast } = useToast();
  const [form, setForm] = useState({
    fullName: user?.fullName || '',
    collegeName: user?.collegeName || '',
    department: user?.department || '',
    semester: String(user?.semester || 4),
    phone: user?.phone || '',
  });
  const [busy, setBusy] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await apiRequest<{ profile: UserProfile }>('/api/profile', {
        method: 'PATCH',
        body: JSON.stringify({ ...form, semester: Number(form.semester) }),
      });
      setUser(res.profile);
      showToast('Profile updated successfully.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to save profile.', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h1 className="font-editorial text-3xl sm:text-4xl font-bold text-ink">Student Profile</h1>
        <p className="mt-1 text-sm text-ink-secondary">Keep your academic details up to date for event passes and certificates.</p>
      </div>

      <form onSubmit={handleSave} className="rounded-xl border border-hairline bg-surface p-6 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-ink-secondary mb-1">Full Name</label>
            <input
              required
              value={form.fullName}
              onChange={(e) => setForm((p) => ({ ...p, fullName: e.target.value }))}
              className="w-full rounded-lg border border-hairline bg-surface-soft px-3.5 py-2 text-sm text-ink focus:border-[#6B0F1A] focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-ink-secondary mb-1">USN / Student ID (Read-only)</label>
            <input
              readOnly
              value={user?.studentId || ''}
              className="w-full rounded-lg border border-hairline bg-surface-muted px-3.5 py-2 text-sm font-mono text-ink-muted"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-ink-secondary mb-1">Email (Read-only)</label>
            <input
              readOnly
              value={user?.email || ''}
              className="w-full rounded-lg border border-hairline bg-surface-muted px-3.5 py-2 text-sm text-ink-muted"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-ink-secondary mb-1">Role (Protected)</label>
            <input
              readOnly
              value={user?.role === 'admin' ? 'Administrator' : 'Student'}
              className="w-full rounded-lg border border-hairline bg-surface-muted px-3.5 py-2 text-sm text-ink-muted"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-ink-secondary mb-1">College Name</label>
          <input
            required
            value={form.collegeName}
            onChange={(e) => setForm((p) => ({ ...p, collegeName: e.target.value }))}
            className="w-full rounded-lg border border-hairline bg-surface-soft px-3.5 py-2 text-sm text-ink focus:border-[#6B0F1A] focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-ink-secondary mb-1">Department</label>
            <input
              required
              value={form.department}
              onChange={(e) => setForm((p) => ({ ...p, department: e.target.value }))}
              className="w-full rounded-lg border border-hairline bg-surface-soft px-3.5 py-2 text-sm text-ink focus:border-[#6B0F1A] focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-ink-secondary mb-1">Semester</label>
            <select
              value={form.semester}
              onChange={(e) => setForm((p) => ({ ...p, semester: e.target.value }))}
              className="w-full rounded-lg border border-hairline bg-surface-soft px-3 py-2 text-sm text-ink focus:border-[#6B0F1A] focus:outline-none"
            >
              {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                <option key={s} value={s}>Semester {s}</option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-ink-secondary mb-1">Phone Number</label>
          <input
            value={form.phone}
            onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))}
            className="w-full rounded-lg border border-hairline bg-surface-soft px-3.5 py-2 text-sm text-ink focus:border-[#6B0F1A] focus:outline-none"
          />
        </div>

        <div className="pt-2">
          <button
            type="submit"
            disabled={busy}
            className="inline-flex items-center gap-2 rounded-lg bg-[#6B0F1A] px-5 py-2.5 text-sm font-semibold text-[#F8EFE6] hover:bg-[#530A13] disabled:opacity-60"
          >
            <CheckCircle2 className="w-4 h-4" />
            {busy ? 'Saving...' : 'Save Changes'}
          </button>
        </div>
      </form>
    </div>
  );
}

export function StudentSettingsPage() {
  const { user, setUser } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { showToast } = useToast();

  const [prefs, setPrefs] = useState(
    user?.notificationPrefs || {
      eventReminders: true,
      announcements: true,
      certificates: true,
      waitlistUpdates: true,
    },
  );
  const [newPassword, setNewPassword] = useState('');
  const [busy, setBusy] = useState(false);

  const savePrefs = async () => {
    setBusy(true);
    try {
      const res = await apiRequest<{ profile: UserProfile }>('/api/profile', {
        method: 'PATCH',
        body: JSON.stringify({ notificationPrefs: prefs }),
      });
      setUser(res.profile);
      showToast('Notification preferences updated.', 'success');
    } finally {
      setBusy(false);
    }
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/api/auth/change-password', {
        method: 'POST',
        body: JSON.stringify({ newPassword }),
      });
      setNewPassword('');
      showToast('Password updated successfully.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to update password.', 'error');
    }
  };

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h1 className="font-editorial text-3xl sm:text-4xl font-bold text-ink">Account Settings</h1>
        <p className="mt-1 text-sm text-ink-secondary">Manage appearance, notifications, and account security.</p>
      </div>

      {/* Appearance */}
      <div className="rounded-xl border border-hairline bg-surface p-6 flex items-center justify-between gap-4">
        <div>
          <h2 className="font-editorial text-lg font-semibold text-ink">Theme Preference</h2>
          <p className="text-xs text-ink-secondary">Switch between warm ivory light mode and deep burgundy dark mode.</p>
        </div>
        <button
          type="button"
          onClick={toggleTheme}
          className="inline-flex items-center gap-2 rounded-lg border border-hairline bg-surface-soft px-4 py-2 text-xs font-semibold text-ink hover:bg-surface-muted"
        >
          {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
          {theme === 'light' ? 'Dark Mode' : 'Light Mode'}
        </button>
      </div>

      {/* Notifications */}
      <div className="rounded-xl border border-hairline bg-surface p-6 space-y-4">
        <h2 className="font-editorial text-lg font-semibold text-ink">Notification Preferences</h2>
        <div className="space-y-3 text-sm">
          {([
            ['eventReminders', 'Upcoming event reminders'],
            ['announcements', 'Department & campus announcements'],
            ['certificates', 'Certificate issuance alerts'],
            ['waitlistUpdates', 'Waitlist promotion notifications'],
          ] as const).map(([key, label]) => (
            <label key={key} className="flex items-center justify-between gap-4 cursor-pointer">
              <span className="text-ink-secondary">{label}</span>
              <input
                type="checkbox"
                checked={prefs[key]}
                onChange={(e) => setPrefs((p) => ({ ...p, [key]: e.target.checked }))}
                className="w-4 h-4 accent-[#6B0F1A]"
              />
            </label>
          ))}
        </div>
        <button
          type="button"
          disabled={busy}
          onClick={savePrefs}
          className="rounded-lg bg-[#6B0F1A] px-4 py-2 text-xs font-semibold text-[#F8EFE6]"
        >
          Save Preferences
        </button>
      </div>

      {/* Password */}
      <form onSubmit={handlePasswordChange} className="rounded-xl border border-hairline bg-surface p-6 space-y-4">
        <h2 className="font-editorial text-lg font-semibold text-ink">Change Password</h2>
        <input
          type="password"
          required
          minLength={6}
          value={newPassword}
          onChange={(e) => setNewPassword(e.target.value)}
          placeholder="New password (min. 6 characters)"
          className="w-full rounded-lg border border-hairline bg-surface-soft px-3.5 py-2 text-sm text-ink focus:border-[#6B0F1A] focus:outline-none"
        />
        <button type="submit" className="rounded-lg border border-[#6B0F1A] px-4 py-2 text-xs font-semibold text-[#6B0F1A] dark:text-[#E7C9A9]">
          Update Password
        </button>
      </form>
    </div>
  );
}
