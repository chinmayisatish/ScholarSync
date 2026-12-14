import { ArrowLeft, Eye, Plus, Trash2 } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { EventCover } from '../../components/EventCover.tsx';
import { useToast } from '../../context/ToastContext.tsx';
import { apiRequest } from '../../lib/api.ts';
import { MEDIA_ASSETS } from '../../lib/assets.ts';
import { formatDate, formatTime, toInputDateTime } from '../../lib/format.ts';
import type { AcademicEvent, AgendaItem, EventCategory, EventMode, SpeakerInfo } from '../../types.ts';

const COVER_PRESETS = [
  { label: 'Editorial Burgundy Card', url: '' },
  { label: 'AI Lecture Hall', url: MEDIA_ASSETS.eventAiWorkshop },
  { label: 'Hackathon Studio', url: MEDIA_ASSETS.eventHackathonSprint },
  { label: 'Research Seminar Hall', url: MEDIA_ASSETS.eventResearchSeminar },
  { label: 'Coding Masterclass', url: MEDIA_ASSETS.eventWebMasterclass },
  { label: 'Campus Courtyard', url: MEDIA_ASSETS.campusPortalBanner },
];

export function AdminEventFormPage() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [categories, setCategories] = useState<EventCategory[]>([]);
  const [preview, setPreview] = useState(false);
  const [busy, setBusy] = useState(false);

  const defaultStart = new Date(Date.now() + 7 * 86400000);
  defaultStart.setHours(10, 0, 0, 0);
  const defaultEnd = new Date(defaultStart.getTime() + 2 * 3600000);
  const defaultDeadline = new Date(defaultStart.getTime() - 86400000);

  const [form, setForm] = useState({
    title: '',
    categoryId: 'cat_workshop',
    department: 'Computer Science',
    organizer: '',
    description: '',
    objectivesText: '',
    coverImageUrl: MEDIA_ASSETS.eventAiWorkshop as string,
    startAt: toInputDateTime(defaultStart.toISOString()),
    endAt: toInputDateTime(defaultEnd.toISOString()),
    registrationDeadline: toInputDateTime(defaultDeadline.toISOString()),
    venue: '',
    eventMode: 'offline' as EventMode,
    meetingLink: '',
    capacity: '80',
    eligibility: 'Open to all enrolled students.',
    isPaid: false,
    priceInr: '0',
    waitlistEnabled: true,
    certificateEnabled: true,
    cancellationPolicy: 'Free cancellation up to 24 hours before event start.',
    featured: false,
  });
  const [speakers, setSpeakers] = useState<SpeakerInfo[]>([]);
  const [agenda, setAgenda] = useState<AgendaItem[]>([]);

  useEffect(() => {
    apiRequest<{ categories: EventCategory[] }>('/api/categories').then((r) => setCategories(r.categories));
    if (id) {
      apiRequest<{ event: AcademicEvent }>(`/api/events/${id}`).then((res) => {
        const ev = res.event;
        setForm({
          title: ev.title,
          categoryId: ev.categoryId,
          department: ev.department,
          organizer: ev.organizer,
          description: ev.description,
          objectivesText: ev.objectives.join('\n'),
          coverImageUrl: ev.coverImageUrl || '',
          startAt: toInputDateTime(ev.startAt),
          endAt: toInputDateTime(ev.endAt),
          registrationDeadline: toInputDateTime(ev.registrationDeadline),
          venue: ev.venue,
          eventMode: ev.eventMode,
          meetingLink: ev.meetingLink || '',
          capacity: String(ev.capacity),
          eligibility: ev.eligibility,
          isPaid: ev.isPaid,
          priceInr: String(ev.priceInr || 0),
          waitlistEnabled: ev.waitlistEnabled,
          certificateEnabled: ev.certificateEnabled,
          cancellationPolicy: ev.cancellationPolicy,
          featured: ev.featured,
        });
        setSpeakers(ev.speakers || []);
        setAgenda(ev.agenda || []);
      });
    }
  }, [id]);

  const submit = async (targetStatus: 'draft' | 'published') => {
    setBusy(true);
    try {
      const payload = {
        title: form.title,
        categoryId: form.categoryId,
        department: form.department,
        organizer: form.organizer,
        description: form.description,
        objectives: form.objectivesText
          .split('\n')
          .map((s) => s.trim())
          .filter(Boolean),
        speakers: speakers.filter((s) => s.name.trim()),
        agenda: agenda.filter((a) => a.time.trim() && a.title.trim()),
        coverImageUrl: form.coverImageUrl,
        startAt: new Date(form.startAt).toISOString(),
        endAt: new Date(form.endAt).toISOString(),
        registrationDeadline: new Date(form.registrationDeadline).toISOString(),
        venue: form.venue,
        eventMode: form.eventMode,
        meetingLink: form.meetingLink,
        capacity: Number(form.capacity),
        eligibility: form.eligibility,
        isPaid: form.isPaid,
        priceInr: form.isPaid ? Number(form.priceInr) : 0,
        status: targetStatus,
        waitlistEnabled: form.waitlistEnabled,
        certificateEnabled: form.certificateEnabled,
        cancellationPolicy: form.cancellationPolicy,
        featured: form.featured,
      };

      if (isEdit) {
        await apiRequest(`/api/admin/events/${id}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
        showToast('Event changes saved.', 'success');
      } else {
        await apiRequest('/api/admin/events', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        showToast(targetStatus === 'published' ? 'Event published!' : 'Event saved as draft.', 'success');
      }
      navigate('/admin/events');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to save event.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const selectedCatName = categories.find((c) => c.id === form.categoryId)?.name || 'Student Event';

  return (
    <div className="max-w-4xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Link to="/admin/events" className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-muted hover:text-ink mb-1">
            <ArrowLeft className="w-3.5 h-3.5" /> Back to Manage Events
          </Link>
          <h1 className="font-editorial text-3xl sm:text-4xl font-bold text-ink">
            {isEdit ? 'Edit Student Event' : 'Create Student Event'}
          </h1>
        </div>
        <button
          type="button"
          onClick={() => setPreview((p) => !p)}
          className="inline-flex items-center gap-2 rounded-lg border border-hairline bg-surface px-4 py-2 text-xs font-semibold text-ink hover:bg-surface-muted"
        >
          <Eye className="w-4 h-4" />
          {preview ? 'Back to Editor' : 'Preview Event'}
        </button>
      </div>

      {preview ? (
        <div className="rounded-2xl border border-hairline bg-surface overflow-hidden">
          <EventCover
            event={{
              title: form.title || 'Untitled Event',
              coverImageUrl: form.coverImageUrl,
              categoryName: selectedCatName,
              department: form.department,
            }}
            className="aspect-[16/7] w-full"
          />
          <div className="p-6 sm:p-8 space-y-4">
            <p className="text-xs font-semibold text-[#8C4152] dark:text-[#E5B2BE]">
              {selectedCatName} · {form.department} · {form.isPaid ? `₹${form.priceInr}` : 'Free'}
            </p>
            <h2 className="font-editorial text-3xl font-bold text-ink">{form.title || 'Untitled Event'}</h2>
            <p className="text-sm text-ink-secondary tabular-nums">
              {formatDate(form.startAt)} · {formatTime(form.startAt)} – {formatTime(form.endAt)} · {form.venue || 'Venue TBD'} · Capacity {form.capacity}
            </p>
            <p className="text-sm text-ink-secondary leading-relaxed whitespace-pre-line">{form.description}</p>
          </div>
        </div>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            submit('published');
          }}
          className="rounded-2xl border border-hairline bg-surface p-6 sm:p-8 space-y-6"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-ink-secondary mb-1">Event Title *</label>
              <input
                required
                value={form.title}
                onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
                placeholder="e.g. Introduction to Distributed Systems"
                className="w-full rounded-lg border border-hairline bg-surface-soft px-3.5 py-2.5 text-sm text-ink focus:border-[#6B0F1A] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-ink-secondary mb-1">Category *</label>
              <select
                value={form.categoryId}
                onChange={(e) => setForm((p) => ({ ...p, categoryId: e.target.value }))}
                className="w-full rounded-lg border border-hairline bg-surface-soft px-3 py-2 text-sm text-ink"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-ink-secondary mb-1">Department *</label>
              <input
                required
                value={form.department}
                onChange={(e) => setForm((p) => ({ ...p, department: e.target.value }))}
                className="w-full rounded-lg border border-hairline bg-surface-soft px-3.5 py-2 text-sm text-ink"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-ink-secondary mb-1">Organizer *</label>
              <input
                required
                value={form.organizer}
                onChange={(e) => setForm((p) => ({ ...p, organizer: e.target.value }))}
                placeholder="e.g. Systems Engineering Club"
                className="w-full rounded-lg border border-hairline bg-surface-soft px-3.5 py-2 text-sm text-ink"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-ink-secondary mb-1">Cover Image Style</label>
              <select
                value={form.coverImageUrl}
                onChange={(e) => setForm((p) => ({ ...p, coverImageUrl: e.target.value }))}
                className="w-full rounded-lg border border-hairline bg-surface-soft px-3 py-2 text-sm text-ink"
              >
                {COVER_PRESETS.map((cp) => (
                  <option key={cp.label} value={cp.url}>{cp.label}</option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-ink-secondary mb-1">Description *</label>
            <textarea
              required
              rows={4}
              value={form.description}
              onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
              className="w-full rounded-lg border border-hairline bg-surface-soft px-3.5 py-2 text-sm text-ink"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-ink-secondary mb-1">Objectives (one per line)</label>
            <textarea
              rows={3}
              value={form.objectivesText}
              onChange={(e) => setForm((p) => ({ ...p, objectivesText: e.target.value }))}
              placeholder="Understand core concepts&#10;Build a hands-on prototype"
              className="w-full rounded-lg border border-hairline bg-surface-soft px-3.5 py-2 text-sm text-ink"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-ink-secondary mb-1">Start Date & Time *</label>
              <input
                type="datetime-local"
                required
                value={form.startAt}
                onChange={(e) => setForm((p) => ({ ...p, startAt: e.target.value }))}
                className="w-full rounded-lg border border-hairline bg-surface-soft px-3 py-2 text-sm text-ink"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-ink-secondary mb-1">End Date & Time *</label>
              <input
                type="datetime-local"
                required
                value={form.endAt}
                onChange={(e) => setForm((p) => ({ ...p, endAt: e.target.value }))}
                className="w-full rounded-lg border border-hairline bg-surface-soft px-3 py-2 text-sm text-ink"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-ink-secondary mb-1">Registration Deadline *</label>
              <input
                type="datetime-local"
                required
                value={form.registrationDeadline}
                onChange={(e) => setForm((p) => ({ ...p, registrationDeadline: e.target.value }))}
                className="w-full rounded-lg border border-hairline bg-surface-soft px-3 py-2 text-sm text-ink"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-ink-secondary mb-1">Venue *</label>
              <input
                required
                value={form.venue}
                onChange={(e) => setForm((p) => ({ ...p, venue: e.target.value }))}
                placeholder="Main Auditorium"
                className="w-full rounded-lg border border-hairline bg-surface-soft px-3.5 py-2 text-sm text-ink"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-ink-secondary mb-1">Mode</label>
              <select
                value={form.eventMode}
                onChange={(e) => setForm((p) => ({ ...p, eventMode: e.target.value as EventMode }))}
                className="w-full rounded-lg border border-hairline bg-surface-soft px-3 py-2 text-sm text-ink"
              >
                <option value="offline">In Person</option>
                <option value="online">Online</option>
                <option value="hybrid">Hybrid</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-ink-secondary mb-1">Max Capacity *</label>
              <input
                type="number"
                min={1}
                required
                value={form.capacity}
                onChange={(e) => setForm((p) => ({ ...p, capacity: e.target.value }))}
                className="w-full rounded-lg border border-hairline bg-surface-soft px-3.5 py-2 text-sm text-ink tabular-nums"
              />
            </div>
          </div>

          {form.eventMode !== 'offline' && (
            <div>
              <label className="block text-xs font-semibold text-ink-secondary mb-1">Protected Online Meeting Link</label>
              <input
                value={form.meetingLink}
                onChange={(e) => setForm((p) => ({ ...p, meetingLink: e.target.value }))}
                placeholder="https://meet.scholarsync.edu/..."
                className="w-full rounded-lg border border-hairline bg-surface-soft px-3.5 py-2 text-sm text-ink"
              />
            </div>
          )}

          {/* Speakers Builder */}
          <div className="space-y-3 pt-4 border-t border-hairline">
            <div className="flex items-center justify-between">
              <h2 className="font-editorial text-lg font-semibold text-ink">Speakers</h2>
              <button
                type="button"
                onClick={() => setSpeakers((p) => [...p, { name: '', role: '', organization: '' }])}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#6B0F1A] dark:text-[#E7C9A9]"
              >
                <Plus className="w-3.5 h-3.5" /> Add Speaker
              </button>
            </div>
            {speakers.map((sp, i) => (
              <div key={i} className="grid grid-cols-1 sm:grid-cols-10 gap-2 items-center">
                <input
                  value={sp.name}
                  onChange={(e) => setSpeakers((p) => p.map((x, idx) => (idx === i ? { ...x, name: e.target.value } : x)))}
                  placeholder="Speaker name"
                  className="sm:col-span-3 rounded-lg border border-hairline bg-surface-soft px-3 py-1.5 text-xs text-ink"
                />
                <input
                  value={sp.role}
                  onChange={(e) => setSpeakers((p) => p.map((x, idx) => (idx === i ? { ...x, role: e.target.value } : x)))}
                  placeholder="Role"
                  className="sm:col-span-3 rounded-lg border border-hairline bg-surface-soft px-3 py-1.5 text-xs text-ink"
                />
                <input
                  value={sp.organization}
                  onChange={(e) => setSpeakers((p) => p.map((x, idx) => (idx === i ? { ...x, organization: e.target.value } : x)))}
                  placeholder="Organization"
                  className="sm:col-span-3 rounded-lg border border-hairline bg-surface-soft px-3 py-1.5 text-xs text-ink"
                />
                <button
                  type="button"
                  onClick={() => setSpeakers((p) => p.filter((_, idx) => idx !== i))}
                  className="p-1.5 text-ink-muted hover:text-[#6B0F1A]"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>

          {/* Agenda Builder */}
          <div className="space-y-3 pt-4 border-t border-hairline">
            <div className="flex items-center justify-between">
              <h2 className="font-editorial text-lg font-semibold text-ink">Agenda</h2>
              <button
                type="button"
                onClick={() => setAgenda((p) => [...p, { time: '', title: '', speaker: '' }])}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#6B0F1A] dark:text-[#E7C9A9]"
              >
                <Plus className="w-3.5 h-3.5" /> Add Slot
              </button>
            </div>
            {agenda.map((ag, i) => (
              <div key={i} className="grid grid-cols-1 sm:grid-cols-10 gap-2 items-center">
                <input
                  value={ag.time}
                  onChange={(e) => setAgenda((p) => p.map((x, idx) => (idx === i ? { ...x, time: e.target.value } : x)))}
                  placeholder="10:00 AM"
                  className="sm:col-span-2 rounded-lg border border-hairline bg-surface-soft px-3 py-1.5 text-xs text-ink"
                />
                <input
                  value={ag.title}
                  onChange={(e) => setAgenda((p) => p.map((x, idx) => (idx === i ? { ...x, title: e.target.value } : x)))}
                  placeholder="Session title"
                  className="sm:col-span-4 rounded-lg border border-hairline bg-surface-soft px-3 py-1.5 text-xs text-ink"
                />
                <input
                  value={ag.speaker || ''}
                  onChange={(e) => setAgenda((p) => p.map((x, idx) => (idx === i ? { ...x, speaker: e.target.value } : x)))}
                  placeholder="Speaker (opt.)"
                  className="sm:col-span-3 rounded-lg border border-hairline bg-surface-soft px-3 py-1.5 text-xs text-ink"
                />
                <button
                  type="button"
                  onClick={() => setAgenda((p) => p.filter((_, idx) => idx !== i))}
                  className="p-1.5 text-ink-muted hover:text-[#6B0F1A]"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>

          {/* Options & Pricing */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-hairline text-sm">
            <label className="flex items-center gap-2.5 text-ink-secondary cursor-pointer">
              <input
                type="checkbox"
                checked={form.isPaid}
                onChange={(e) => setForm((p) => ({ ...p, isPaid: e.target.checked }))}
                className="accent-[#6B0F1A]"
              />
              Paid Event (Display fee in INR)
            </label>
            {form.isPaid && (
              <input
                type="number"
                min={1}
                value={form.priceInr}
                onChange={(e) => setForm((p) => ({ ...p, priceInr: e.target.value }))}
                placeholder="Fee in INR"
                className="rounded-lg border border-hairline bg-surface-soft px-3 py-1.5 text-sm text-ink tabular-nums"
              />
            )}
            <label className="flex items-center gap-2.5 text-ink-secondary cursor-pointer">
              <input
                type="checkbox"
                checked={form.waitlistEnabled}
                onChange={(e) => setForm((p) => ({ ...p, waitlistEnabled: e.target.checked }))}
                className="accent-[#6B0F1A]"
              />
              Enable automatic waitlist
            </label>
            <label className="flex items-center gap-2.5 text-ink-secondary cursor-pointer">
              <input
                type="checkbox"
                checked={form.certificateEnabled}
                onChange={(e) => setForm((p) => ({ ...p, certificateEnabled: e.target.checked }))}
                className="accent-[#6B0F1A]"
              />
              Issue completion certificates
            </label>
            <label className="flex items-center gap-2.5 text-ink-secondary cursor-pointer">
              <input
                type="checkbox"
                checked={form.featured}
                onChange={(e) => setForm((p) => ({ ...p, featured: e.target.checked }))}
                className="accent-[#6B0F1A]"
              />
              Feature on landing page
            </label>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-3 pt-4 border-t border-hairline">
            <button
              type="button"
              disabled={busy}
              onClick={() => submit('draft')}
              className="rounded-lg border border-hairline bg-surface-soft px-5 py-2.5 text-sm font-semibold text-ink hover:bg-surface-muted disabled:opacity-60"
            >
              Save as Draft
            </button>
            <button
              type="submit"
              disabled={busy}
              className="rounded-lg bg-[#6B0F1A] px-6 py-2.5 text-sm font-semibold text-[#F8EFE6] hover:bg-[#530A13] disabled:opacity-60"
            >
              {busy ? 'Saving...' : isEdit ? 'Save & Publish' : 'Publish Event'}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
