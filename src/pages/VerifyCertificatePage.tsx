import { AlertCircle, CheckCircle2, Search, ShieldAlert } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { apiRequest } from '../lib/api.ts';
import { formatDate } from '../lib/format.ts';

interface VerifyResponse {
  verified: boolean;
  certificate?: {
    certificateCode: string;
    eventId?: string;
    studentName: string;
    studentId: string;
    eventTitle: string;
    organizer: string;
    completionDate: string;
    issuedAt: string;
    status: 'issued' | 'revoked';
    revokedReason?: string;
  };
  error?: string;
}

export function VerifyCertificatePage() {
  const { code: routeCode } = useParams();
  const navigate = useNavigate();
  const [query, setQuery] = useState(routeCode || '');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<VerifyResponse | null>(null);

  const runVerify = async (targetCode: string) => {
    const clean = targetCode.trim().toUpperCase();
    if (!clean) return;
    setLoading(true);
    setResult(null);
    try {
      const res = await apiRequest<VerifyResponse>(`/api/certificates/verify/${encodeURIComponent(clean)}`);
      setResult(res);
    } catch (err) {
      setResult({
        verified: false,
        error: err instanceof Error ? err.message : 'No certificate matches this code.',
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (routeCode) {
      setQuery(routeCode);
      runVerify(routeCode);
    }
  }, [routeCode]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = query.trim().toUpperCase();
    if (!clean) return;
    navigate(`/verify/${encodeURIComponent(clean)}`);
    runVerify(clean);
  };

  return (
    <div className="mx-auto max-w-2xl px-4 sm:px-6 py-14 sm:py-20 space-y-8">
      <div className="text-center space-y-3">
        <h1 className="font-editorial text-3xl sm:text-4xl font-bold text-ink">
          Verify Certificate
        </h1>
        <p className="text-sm sm:text-base text-ink-secondary">
          Enter the unique ScholarSync certificate code printed beside the QR code to confirm authenticity.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="rounded-xl border border-hairline bg-surface p-5 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="e.g. CERT-SS-2026-PY01"
            className="w-full rounded-lg border border-hairline bg-surface-soft pl-9 pr-3 py-2.5 text-sm font-mono text-ink placeholder:text-ink-muted focus:border-[#6B0F1A] focus:outline-none"
          />
        </div>
        <button
          type="submit"
          disabled={loading}
          className="rounded-lg bg-[#6B0F1A] px-5 py-2.5 text-sm font-semibold text-[#F8EFE6] hover:bg-[#530A13] transition-colors whitespace-nowrap disabled:opacity-60"
        >
          {loading ? 'Checking...' : 'Verify Code'}
        </button>
      </form>

      <p className="text-center text-xs text-ink-muted">
        Demo sample code:{' '}
        <button
          type="button"
          onClick={() => {
            setQuery('CERT-SS-2026-PY01');
            navigate('/verify/CERT-SS-2026-PY01');
          }}
          className="font-mono font-semibold text-[#6B0F1A] dark:text-[#E7C9A9] underline"
        >
          CERT-SS-2026-PY01
        </button>
      </p>

      {result && result.certificate && result.verified && (
        <div className="rounded-2xl border-2 border-[#6B0F1A] bg-surface p-6 sm:p-8 space-y-5">
          <div className="flex items-center gap-3 text-[#6B0F1A] dark:text-[#E7C9A9]">
            <CheckCircle2 className="w-6 h-6 shrink-0" />
            <div>
              <h2 className="font-editorial text-xl font-bold">Authentic Certificate Verified</h2>
              <p className="text-xs text-ink-muted font-mono">{result.certificate.certificateCode}</p>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-hairline text-sm">
            <div>
              <p className="text-xs text-ink-muted">Recipient</p>
              <p className="font-semibold text-ink">{result.certificate.studentName}</p>
            </div>
            <div>
              <p className="text-xs text-ink-muted">Student ID / USN</p>
              <p className="font-mono text-ink">{result.certificate.studentId}</p>
            </div>
            <div>
              <p className="text-xs text-ink-muted">Event Completed</p>
              {result.certificate.eventId ? (
                <Link
                  to={`/events/${result.certificate.eventId}`}
                  className="font-semibold text-[#6B0F1A] dark:text-[#E7C9A9] hover:underline"
                >
                  {result.certificate.eventTitle}
                </Link>
              ) : (
                <p className="font-semibold text-ink">{result.certificate.eventTitle}</p>
              )}
            </div>
            <div>
              <p className="text-xs text-ink-muted">Organizer</p>
              <p className="text-ink">{result.certificate.organizer}</p>
            </div>
            <div>
              <p className="text-xs text-ink-muted">Completion Date</p>
              <p className="text-ink tabular-nums">{formatDate(result.certificate.completionDate)}</p>
            </div>
            <div>
              <p className="text-xs text-ink-muted">Issued On</p>
              <p className="text-ink tabular-nums">{formatDate(result.certificate.issuedAt)}</p>
            </div>
          </div>
        </div>
      )}

      {result && result.certificate && !result.verified && (
        <div className="rounded-xl border border-[#D17B8F] bg-[#FAF0F1] dark:bg-[#0E0E0E] p-6 space-y-2">
          <div className="flex items-center gap-2.5 text-[#6B0F1A] dark:text-[#E5B2BE]">
            <ShieldAlert className="w-5 h-5" />
            <h2 className="font-editorial text-lg font-semibold">Certificate Revoked</h2>
          </div>
          <p className="text-sm text-ink-secondary">
            Code <span className="font-mono">{result.certificate.certificateCode}</span> was revoked by the issuing administrator.
            {result.certificate.revokedReason ? ` Reason: ${result.certificate.revokedReason}` : ''}
          </p>
        </div>
      )}

      {result && !result.certificate && (
        <div className="rounded-xl border border-hairline bg-surface p-6 flex items-center gap-3 text-ink-secondary">
          <AlertCircle className="w-5 h-5 text-[#6B0F1A] dark:text-[#E5B2BE] shrink-0" />
          <p className="text-sm">{result.error || 'No certificate record found for this code.'}</p>
        </div>
      )}

      <div className="text-center">
        <Link to="/" className="text-xs font-medium text-ink-muted hover:text-ink underline">
          Return to ScholarSync Home
        </Link>
      </div>
    </div>
  );
}
