import { Check, Plus, Trash2, X } from 'lucide-react';
import React, { useCallback, useEffect, useState } from 'react';
import { Cell, Pie, PieChart, ResponsiveContainer } from 'recharts';
import { PageSkeleton } from '../../components/LoadingSkeleton.tsx';
import { useToast } from '../../context/ToastContext.tsx';
import { apiRequest } from '../../lib/api.ts';
import { formatDate } from '../../lib/format.ts';
import type { AcademicEvent, StudyTask, TaskPriority } from '../../types.ts';

const PRIORITY_STYLE: Record<TaskPriority, string> = {
  high: 'bg-[#6B0F1A] text-[#F8EFE6]',
  medium: 'bg-[#D17B8F] text-[#3E1F1F]',
  low: 'bg-[#E7C9A9] text-[#3E1F1F]',
};

export function StudyPlannerPage() {
  const { showToast } = useToast();
  const [tasks, setTasks] = useState<StudyTask[]>([]);
  const [events, setEvents] = useState<AcademicEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [filter, setFilter] = useState<'all' | 'pending' | 'completed'>('all');

  const [form, setForm] = useState({
    title: '',
    description: '',
    deadline: new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10),
    priority: 'medium' as TaskPriority,
    eventId: '',
  });

  const load = useCallback(async () => {
    try {
      const [tRes, eRes] = await Promise.all([
        apiRequest<{ tasks: StudyTask[] }>('/api/study-tasks'),
        apiRequest<{ events: AcademicEvent[] }>('/api/events'),
      ]);
      setTasks(tRes.tasks);
      setEvents(eRes.events.filter((e) => e.status === 'published'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleToggle = async (task: StudyTask) => {
    const nextStatus = task.status === 'completed' ? 'pending' : 'completed';
    try {
      await apiRequest(`/api/study-tasks/${task.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus }),
      });
      setTasks((prev) => prev.map((t) => (t.id === task.id ? { ...t, status: nextStatus } : t)));
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to update task.', 'error');
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await apiRequest(`/api/study-tasks/${id}`, { method: 'DELETE' });
      setTasks((prev) => prev.filter((t) => t.id !== id));
      showToast('Task removed.', 'info');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to delete task.', 'error');
    }
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/api/study-tasks', {
        method: 'POST',
        body: JSON.stringify({
          ...form,
          deadline: new Date(`${form.deadline}T18:00:00`).toISOString(),
          eventId: form.eventId || null,
        }),
      });
      showToast('Event task added.', 'success');
      setForm({
        title: '',
        description: '',
        deadline: new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10),
        priority: 'medium',
        eventId: '',
      });
      setModalOpen(false);
      await load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to add task.', 'error');
    }
  };

  if (loading) return <PageSkeleton />;

  const completed = tasks.filter((t) => t.status === 'completed').length;
  const pct = tasks.length > 0 ? Math.round((completed / tasks.length) * 100) : 0;
  const donutData = [
    { name: 'Completed', value: completed },
    { name: 'Remaining', value: Math.max(0, tasks.length - completed) || (completed === 0 ? 1 : 0) },
  ];

  const visibleTasks = tasks.filter((t) =>
    filter === 'all' ? true : filter === 'completed' ? t.status === 'completed' : t.status !== 'completed',
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-editorial text-3xl sm:text-4xl font-bold text-ink">Event Planner</h1>
          <p className="mt-1 text-sm text-ink-secondary">Organize your student event prep tasks, team deadlines, and priorities.</p>
        </div>
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="inline-flex items-center gap-2 rounded-lg bg-[#6B0F1A] px-4 py-2.5 text-sm font-semibold text-[#F8EFE6] hover:bg-[#530A13] transition-colors"
        >
          <Plus className="w-4 h-4" /> Add Task
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Progress Ring Card matching reference showcase */}
        <div className="lg:col-span-4 rounded-xl border border-hairline bg-surface p-6 text-center space-y-3">
          <div className="relative h-48 w-48 mx-auto">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={donutData}
                  dataKey="value"
                  innerRadius={62}
                  outerRadius={78}
                  startAngle={90}
                  endAngle={-270}
                  stroke="none"
                >
                  <Cell fill="#6B0F1A" />
                  <Cell fill="#E7C9A9" />
                </Pie>
              </PieChart>
            </ResponsiveContainer>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="font-editorial text-4xl font-bold text-ink tabular-nums">{pct}%</span>
            </div>
          </div>
          <p className="text-sm font-semibold text-ink">Overall Progress</p>
          <p className="text-xs text-ink-muted tabular-nums">
            {completed} of {tasks.length} tasks completed
          </p>
          <div className="mt-3 rounded-lg bg-[#F9F0E5] dark:bg-[#181818] border border-[#E7C9A9] dark:border-[#363636] p-3 text-xs text-ink-secondary">
            {pct === 100
              ? 'All event prep goals completed. You are all set for your upcoming campus events!'
              : pct >= 50
                ? 'Keep going! You are well on track for your upcoming student events.'
                : 'Break your event preparation into smaller tasks ahead of each deadline.'}
          </div>
        </div>

        {/* Checklist Panel */}
        <div className="lg:col-span-8 rounded-xl border border-hairline bg-surface p-5 sm:p-6 space-y-4">
          <div className="flex items-center gap-1.5 pb-3 border-b border-hairline">
            {(['all', 'pending', 'completed'] as const).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setFilter(f)}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold capitalize transition-colors ${
                  filter === f ? 'bg-[#6B0F1A] text-[#F8EFE6]' : 'text-ink-secondary hover:bg-surface-muted'
                }`}
              >
                {f}
              </button>
            ))}
          </div>

          {visibleTasks.length === 0 ? (
            <p className="py-10 text-center text-sm text-ink-secondary">No tasks in this view yet.</p>
          ) : (
            <div className="divide-y divide-hairline">
              {visibleTasks.map((task) => {
                const done = task.status === 'completed';
                return (
                  <div key={task.id} className="py-3.5 flex items-start gap-3.5">
                    <button
                      type="button"
                      onClick={() => handleToggle(task)}
                      aria-label={done ? 'Mark incomplete' : 'Mark complete'}
                      className={`mt-0.5 w-5 h-5 rounded border flex items-center justify-center shrink-0 transition-colors ${
                        done
                          ? 'bg-[#6B0F1A] border-[#6B0F1A] text-[#F8EFE6]'
                          : 'border-strong bg-surface-soft hover:border-[#6B0F1A]'
                      }`}
                    >
                      {done && <Check className="w-3.5 h-3.5" />}
                    </button>
                    <div className="min-w-0 flex-1">
                      <p className={`text-sm font-semibold ${done ? 'line-through text-ink-muted' : 'text-ink'}`}>
                        {task.title}
                      </p>
                      {task.description && <p className="text-xs text-ink-secondary mt-0.5">{task.description}</p>}
                      <p className="text-[11px] text-ink-muted mt-1 tabular-nums">
                        Due {formatDate(task.deadline)}
                        {task.eventTitle ? ` · Linked: ${task.eventTitle}` : ''}
                      </p>
                    </div>
                    <span className={`px-2 py-0.5 rounded text-[11px] font-semibold capitalize shrink-0 ${PRIORITY_STYLE[task.priority]}`}>
                      {task.priority}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleDelete(task.id)}
                      aria-label="Delete task"
                      className="p-1 text-ink-muted hover:text-[#6B0F1A] dark:hover:text-[#E5B2BE] shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Add Task Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#231010]/60 p-4" role="dialog" aria-modal="true">
          <div className="w-full max-w-md rounded-xl border border-hairline bg-surface p-6 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-editorial text-xl font-semibold text-ink">New Event Prep Task</h2>
              <button type="button" onClick={() => setModalOpen(false)} aria-label="Close modal" className="text-ink-muted hover:text-ink">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleAdd} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-ink-secondary mb-1">Task Title *</label>
                <input
                  required
                  value={form.title}
                  onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
                  placeholder="Review lecture slides"
                  className="w-full rounded-lg border border-hairline bg-surface-soft px-3 py-2 text-sm text-ink focus:border-[#6B0F1A] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-ink-secondary mb-1">Notes</label>
                <textarea
                  rows={2}
                  value={form.description}
                  onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
                  className="w-full rounded-lg border border-hairline bg-surface-soft px-3 py-2 text-sm text-ink focus:border-[#6B0F1A] focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-ink-secondary mb-1">Deadline *</label>
                  <input
                    type="date"
                    required
                    value={form.deadline}
                    onChange={(e) => setForm((p) => ({ ...p, deadline: e.target.value }))}
                    className="w-full rounded-lg border border-hairline bg-surface-soft px-3 py-2 text-sm text-ink focus:border-[#6B0F1A] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-ink-secondary mb-1">Priority</label>
                  <select
                    value={form.priority}
                    onChange={(e) => setForm((p) => ({ ...p, priority: e.target.value as TaskPriority }))}
                    className="w-full rounded-lg border border-hairline bg-surface-soft px-3 py-2 text-sm text-ink focus:border-[#6B0F1A] focus:outline-none"
                  >
                    <option value="high">High</option>
                    <option value="medium">Medium</option>
                    <option value="low">Low</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-ink-secondary mb-1">Link to Event (Optional)</label>
                <select
                  value={form.eventId}
                  onChange={(e) => setForm((p) => ({ ...p, eventId: e.target.value }))}
                  className="w-full rounded-lg border border-hairline bg-surface-soft px-3 py-2 text-sm text-ink focus:border-[#6B0F1A] focus:outline-none"
                >
                  <option value="">None</option>
                  {events.map((ev) => (
                    <option key={ev.id} value={ev.id}>{ev.title}</option>
                  ))}
                </select>
              </div>
              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-lg border border-hairline px-4 py-2 text-sm font-medium text-ink"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-[#6B0F1A] px-4 py-2 text-sm font-semibold text-[#F8EFE6]"
                >
                  Save Task
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
