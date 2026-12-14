import jsQR from 'jsqr';
import { AlertCircle, Camera, CameraOff, CheckCircle2, QrCode, ShieldAlert } from 'lucide-react';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { apiRequest } from '../../lib/api.ts';
import { formatDateTime } from '../../lib/format.ts';
import type { AcademicEvent } from '../../types.ts';

interface CheckInRow {
  id: string;
  registrationCode?: string;
  eventTitle?: string;
  studentName?: string;
  studentId?: string;
  department?: string;
  checkedInAt: string;
  checkedInByName?: string;
}

interface ScanFeedback {
  type: 'success' | 'duplicate' | 'error';
  message: string;
  detail?: string;
}

export function AdminAttendancePage() {
  const [events, setEvents] = useState<AcademicEvent[]>([]);
  const [selectedEventId, setSelectedEventId] = useState('');
  const [history, setHistory] = useState<CheckInRow[]>([]);
  const [manualCode, setManualCode] = useState('');
  const [feedback, setFeedback] = useState<ScanFeedback | null>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [busy, setBusy] = useState(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const lastScannedRef = useRef<string>('');

  const loadHistory = useCallback(async (evId: string) => {
    const query = evId ? `?eventId=${encodeURIComponent(evId)}` : '';
    const res = await apiRequest<{ attendance: CheckInRow[] }>(`/api/admin/attendance${query}`);
    setHistory(res.attendance);
  }, []);

  useEffect(() => {
    apiRequest<{ events: AcademicEvent[] }>('/api/admin/events').then((res) => {
      setEvents(res.events);
      const firstPublished = res.events.find((e) => e.status === 'published') || res.events[0];
      if (firstPublished) {
        setSelectedEventId(firstPublished.id);
        loadHistory(firstPublished.id);
      }
    });
  }, [loadHistory]);

  const stopCamera = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setCameraActive(false);
  }, []);

  useEffect(() => {
    return () => stopCamera();
  }, [stopCamera]);

  const performCheckIn = useCallback(
    async (code: string) => {
      if (!selectedEventId) {
        setFeedback({ type: 'error', message: 'Select an event before checking in attendees.' });
        return;
      }
      setBusy(true);
      try {
        const res = await apiRequest<{
          registrationCode: string;
          student: { fullName: string; studentId: string; department: string } | null;
        }>('/api/admin/attendance/check-in', {
          method: 'POST',
          body: JSON.stringify({ eventId: selectedEventId, registrationCode: code.trim() }),
        });
        setFeedback({
          type: 'success',
          message: `Checked in ${res.student?.fullName || res.registrationCode}`,
          detail: `${res.student?.studentId || ''} · ${res.student?.department || ''} · Pass ${res.registrationCode}`,
        });
        setManualCode('');
        await loadHistory(selectedEventId);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Check-in failed.';
        const isDup = msg.toLowerCase().includes('already recorded');
        setFeedback({
          type: isDup ? 'duplicate' : 'error',
          message: msg,
        });
      } finally {
        setBusy(false);
      }
    },
    [selectedEventId, loadHistory],
  );

  const startCamera = async () => {
    setFeedback(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setFeedback({ type: 'error', message: 'Camera access is not supported in this browser. Use manual code entry.' });
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      streamRef.current = stream;
      setCameraActive(true);
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
    } catch {
      setFeedback({
        type: 'error',
        message: 'Camera permission declined or unavailable. You can verify passes using manual registration ID entry.',
      });
    }
  };

  useEffect(() => {
    if (!cameraActive) return;
    let rafId = 0;
    const scan = () => {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      if (video && canvas && video.readyState === video.HAVE_ENOUGH_DATA) {
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
          const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
          const result = jsQR(imageData.data, imageData.width, imageData.height);
          if (result?.data && result.data !== lastScannedRef.current) {
            lastScannedRef.current = result.data;
            performCheckIn(result.data);
            window.setTimeout(() => {
              lastScannedRef.current = '';
            }, 3500);
          }
        }
      }
      rafId = window.requestAnimationFrame(scan);
    };
    rafId = window.requestAnimationFrame(scan);
    return () => window.cancelAnimationFrame(rafId);
  }, [cameraActive, performCheckIn]);

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualCode.trim()) return;
    performCheckIn(manualCode.trim());
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-editorial text-3xl sm:text-4xl font-bold text-ink">QR Attendance Scanner</h1>
        <p className="mt-1 text-sm text-ink-secondary">Verify student digital passes by camera scan or manual registration ID entry.</p>
      </div>

      {/* Event Selector */}
      <div className="rounded-xl border border-hairline bg-surface p-5">
        <label htmlFor="att-event" className="block text-xs font-semibold text-ink-secondary mb-1.5">
          Active Event for Check-In
        </label>
        <select
          id="att-event"
          value={selectedEventId}
          onChange={(e) => {
            setSelectedEventId(e.target.value);
            loadHistory(e.target.value);
            setFeedback(null);
          }}
          className="w-full max-w-lg rounded-lg border border-hairline bg-surface-soft px-3.5 py-2.5 text-sm text-ink focus:border-[#6B0F1A] focus:outline-none"
        >
          {events.map((ev) => (
            <option key={ev.id} value={ev.id}>
              {ev.title} ({ev.status})
            </option>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Camera Scanner */}
        <div className="lg:col-span-6 rounded-xl border border-hairline bg-surface p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-editorial text-xl font-semibold text-ink">Camera QR Scanner</h2>
            {cameraActive ? (
              <button
                type="button"
                onClick={stopCamera}
                className="inline-flex items-center gap-1.5 rounded-lg border border-hairline px-3 py-1.5 text-xs font-semibold text-ink"
              >
                <CameraOff className="w-4 h-4" /> Stop Camera
              </button>
            ) : (
              <button
                type="button"
                onClick={startCamera}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#6B0F1A] px-3.5 py-1.5 text-xs font-semibold text-[#F8EFE6]"
              >
                <Camera className="w-4 h-4" /> Start Camera
              </button>
            )}
          </div>
          <div className="relative aspect-[4/3] rounded-xl overflow-hidden border border-hairline bg-[#231010] flex items-center justify-center">
            <video ref={videoRef} playsInline muted className={`w-full h-full object-cover ${cameraActive ? 'block' : 'hidden'}`} />
            <canvas ref={canvasRef} className="hidden" />
            {!cameraActive && (
              <div className="text-center text-[#F8EFE6]/75 p-6 space-y-2">
                <QrCode className="w-10 h-10 mx-auto text-[#E7C9A9]" />
                <p className="text-sm font-medium">Camera inactive</p>
                <p className="text-xs opacity-80">Start camera to scan a student’s ScholarSync QR pass directly.</p>
              </div>
            )}
          </div>
        </div>

        {/* Manual Check-In */}
        <div className="lg:col-span-6 rounded-xl border border-hairline bg-surface p-6 space-y-5 flex flex-col justify-between">
          <div className="space-y-4">
            <h2 className="font-editorial text-xl font-semibold text-ink">Manual Registration ID Entry</h2>
            <p className="text-sm text-ink-secondary">
              Enter the code shown beneath a student’s QR pass. Duplicate check-ins and mismatched event passes are automatically rejected.
            </p>
            <form onSubmit={handleManualSubmit} className="flex flex-col sm:flex-row gap-3">
              <input
                value={manualCode}
                onChange={(e) => setManualCode(e.target.value)}
                placeholder="e.g. SS-AI26-1041"
                className="flex-1 rounded-lg border border-hairline bg-surface-soft px-3.5 py-2.5 text-sm font-mono text-ink uppercase focus:border-[#6B0F1A] focus:outline-none"
              />
              <button
                type="submit"
                disabled={busy}
                className="rounded-lg bg-[#6B0F1A] px-5 py-2.5 text-sm font-semibold text-[#F8EFE6] hover:bg-[#530A13] disabled:opacity-60"
              >
                Verify & Check In
              </button>
            </form>
            <p className="text-xs text-ink-muted">
              Sample code for AI Workshop:{' '}
              <button
                type="button"
                onClick={() => setManualCode('SS-AI26-1041')}
                className="font-mono font-semibold text-[#6B0F1A] dark:text-[#E7C9A9] underline"
              >
                SS-AI26-1041
              </button>
            </p>
          </div>

          {feedback && (
            <div
              className={`rounded-xl border p-4 flex items-start gap-3 ${
                feedback.type === 'success'
                  ? 'border-[#6B0F1A] bg-[#FAF0F1] dark:bg-[#361A1F] text-[#6B0F1A] dark:text-[#E7C9A9]'
                  : feedback.type === 'duplicate'
                    ? 'border-[#C8A27B] bg-[#F9F0E5] dark:bg-[#35191D] text-[#3E1F1F] dark:text-[#E7C9A9]'
                    : 'border-[#D17B8F] bg-[#530A13] text-[#F8EFE6]'
              }`}
            >
              {feedback.type === 'success' ? (
                <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" />
              ) : feedback.type === 'duplicate' ? (
                <ShieldAlert className="w-5 h-5 shrink-0 mt-0.5" />
              ) : (
                <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
              )}
              <div>
                <p className="text-sm font-semibold">{feedback.message}</p>
                {feedback.detail && <p className="text-xs opacity-85 mt-0.5">{feedback.detail}</p>}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Attendance History */}
      <div className="rounded-xl border border-hairline bg-surface overflow-x-auto">
        <div className="px-5 py-4 border-b border-hairline flex items-center justify-between">
          <h2 className="font-editorial text-xl font-semibold text-ink">Attendance History</h2>
          <span className="text-xs text-ink-muted tabular-nums">{history.length} check-ins recorded</span>
        </div>
        <table className="w-full text-left text-sm min-w-[680px]">
          <thead className="border-b border-hairline bg-surface-soft text-xs font-semibold text-ink-muted">
            <tr>
              <th className="px-5 py-3">Student</th>
              <th className="px-4 py-3">Pass Code</th>
              <th className="px-4 py-3">Department</th>
              <th className="px-4 py-3">Checked In At</th>
              <th className="px-5 py-3">Verified By</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-hairline">
            {history.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-5 py-8 text-center text-ink-muted text-sm">
                  No attendance records recorded for this event yet.
                </td>
              </tr>
            ) : (
              history.map((row) => (
                <tr key={row.id}>
                  <td className="px-5 py-3">
                    <p className="font-semibold text-ink">{row.studentName}</p>
                    <p className="text-xs font-mono text-ink-muted">{row.studentId}</p>
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-[#6B0F1A] dark:text-[#E7C9A9]">{row.registrationCode}</td>
                  <td className="px-4 py-3 text-xs text-ink-secondary">{row.department}</td>
                  <td className="px-4 py-3 text-xs text-ink-secondary tabular-nums">{formatDateTime(row.checkedInAt)}</td>
                  <td className="px-5 py-3 text-xs text-ink-muted">{row.checkedInByName}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
