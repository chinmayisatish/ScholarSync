import { ArrowLeft, Calendar, CheckCircle2, MapPin, Printer } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { PageSkeleton } from '../../components/LoadingSkeleton.tsx';
import { QrCodeCanvas } from '../../components/QrCodeCanvas.tsx';
import { ScholarSyncLogo } from '../../components/ScholarSyncLogo.tsx';
import { apiRequest } from '../../lib/api.ts';
import { formatDate, formatTime } from '../../lib/format.ts';
import type { RegistrationRecord } from '../../types.ts';

export function DigitalPassPage() {
  const { id } = useParams();
  const [pass, setPass] = useState<RegistrationRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!id) return;
    apiRequest<{ pass: RegistrationRecord }>(`/api/registrations/${id}/pass`)
      .then((res) => setPass(res.pass))
      .catch((err) => setError(err instanceof Error ? err.message : 'Pass not available.'))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) return <PageSkeleton />;

  if (error || !pass || !pass.event) {
    return (
      <div className="max-w-md mx-auto py-16 text-center space-y-4">
        <p className="font-editorial text-2xl text-ink">{error || 'Digital Pass Not Found'}</p>
        <Link to="/student/registrations" className="inline-flex rounded-lg bg-[#6B0F1A] px-4 py-2 text-xs font-semibold text-[#F8EFE6]">
          Back to My Registrations
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-xl mx-auto space-y-6">
      <div className="flex items-center justify-between no-print">
        <Link to="/student/registrations" className="inline-flex items-center gap-1.5 text-sm font-medium text-ink-secondary hover:text-ink">
          <ArrowLeft className="w-4 h-4" /> Back to Registrations
        </Link>
        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center gap-1.5 rounded-lg border border-hairline bg-surface px-3.5 py-2 text-xs font-semibold text-ink hover:bg-surface-muted"
        >
          <Printer className="w-3.5 h-3.5" /> Print Pass
        </button>
      </div>

      {/* Formal Burgundy & Ivory Digital Ticket Pass */}
      <div className="rounded-2xl overflow-hidden border border-[#6B0F1A]/30 bg-surface shadow-sm">
        <div className="bg-[#6B0F1A] text-[#F8EFE6] px-6 py-5 flex items-center justify-between">
          <ScholarSyncLogo variant="dark" compact />
          <span className="text-xs font-semibold tracking-wide text-[#E7C9A9]">
            Digital Event Pass
          </span>
        </div>

        <div className="p-6 sm:p-8 space-y-6">
          <div>
            <p className="text-xs font-semibold text-[#8C4152] dark:text-[#E5B2BE]">
              {pass.event.categoryName} · {pass.event.organizer}
            </p>
            <h1 className="mt-1 font-editorial text-2xl sm:text-3xl font-bold text-ink leading-tight">
              {pass.event.title}
            </h1>
          </div>

          <div className="flex flex-col sm:flex-row items-center gap-6 py-5 border-y border-dashed border-strong">
            <div className="shrink-0">
              <QrCodeCanvas value={pass.registrationCode} size={156} />
            </div>
            <div className="space-y-2.5 text-sm text-ink-secondary flex-1 text-center sm:text-left">
              <div>
                <p className="text-[11px] text-ink-muted">Registration Code</p>
                <p className="font-mono text-lg font-bold text-[#6B0F1A] dark:text-[#E7C9A9] tracking-wide">
                  {pass.registrationCode}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-ink-muted">Status</p>
                <p className="font-semibold text-ink capitalize inline-flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-[#6B0F1A] dark:text-[#E7C9A9]" />
                  {pass.attendance ? 'Checked In · Verified' : pass.status}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-ink-muted">Attendee</p>
                <p className="font-semibold text-ink">{pass.student?.fullName}</p>
                <p className="text-xs font-mono text-ink-muted">
                  {pass.student?.studentId} · {pass.student?.department}
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs text-ink-secondary tabular-nums">
            <p className="flex items-center gap-2">
              <Calendar className="w-4 h-4 text-[#AD586C]" />
              <span>{formatDate(pass.event.startAt)} · {formatTime(pass.event.startAt)}</span>
            </p>
            <p className="flex items-center gap-2">
              <MapPin className="w-4 h-4 text-[#AD586C]" />
              <span>{pass.event.venue}</span>
            </p>
          </div>
          <p className="text-[11px] text-ink-muted leading-relaxed">
            Present this QR code to the event coordinator at the registration desk for attendance check-in. Passes are personal and single-use per session.
          </p>
        </div>
      </div>
    </div>
  );
}
