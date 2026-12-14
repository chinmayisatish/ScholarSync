import { Download, ExternalLink } from 'lucide-react';
import { Link } from 'react-router-dom';
import { downloadCertificatePdf, formatDate } from '../lib/format.ts';
import type { CertificateRecord } from '../types.ts';
import { QrCodeCanvas } from './QrCodeCanvas.tsx';
import { ScholarSyncLogo } from './ScholarSyncLogo.tsx';

export function CertificateCard({
  cert,
  compact = false,
}: {
  cert: CertificateRecord;
  compact?: boolean;
}) {
  const verifyUrl = `${window.location.origin}/verify/${cert.certificateCode}`;

  return (
    <div className="space-y-3">
      {/* Formal Certificate Canvas matching ScholarSync reference */}
      <div className="relative overflow-hidden rounded-xl border-2 border-[#6B0F1A] bg-[#FDF9F5] text-[#3E1F1F] shadow-sm">
        {/* Corner burgundy & rose ribbons */}
        <svg
          aria-hidden="true"
          className="pointer-events-none absolute top-0 left-0 w-24 h-20"
          viewBox="0 0 100 84"
        >
          <polygon points="0,0 100,0 0,84" fill="#6B0F1A" />
          <polygon points="0,0 64,0 0,52" fill="#D17B8F" opacity="0.65" />
        </svg>
        <svg
          aria-hidden="true"
          className="pointer-events-none absolute bottom-0 right-0 w-28 h-24"
          viewBox="0 0 112 96"
        >
          <polygon points="112,96 0,96 112,0" fill="#6B0F1A" />
          <polygon points="112,96 42,96 112,34" fill="#D17B8F" opacity="0.55" />
        </svg>

        <div className={`relative z-10 m-2.5 sm:m-3.5 border border-[#E7C9A9] text-center ${compact ? 'p-5 sm:p-6' : 'p-6 sm:p-10'}`}>
          <div className="flex justify-center">
            <ScholarSyncLogo compact />
          </div>

          <h3 className={`mt-4 font-editorial font-bold text-[#3E1F1F] ${compact ? 'text-2xl' : 'text-3xl sm:text-4xl'}`}>
            Certificate of Completion
          </h3>
          <p className="mt-2 text-xs sm:text-sm text-[#6B4A4A]">This is to certify that</p>
          <p className={`mt-2 font-editorial italic font-semibold text-[#6B0F1A] ${compact ? 'text-2xl' : 'text-3xl sm:text-4xl'}`}>
            {cert.studentName}
          </p>
          <div className="mx-auto mt-2 h-px w-48 bg-[#D17B8F]" />
          <p className="mt-2 text-xs text-[#6B4A4A] tabular-nums">ID: {cert.studentId}</p>

          <p className="mt-3 text-xs sm:text-sm text-[#6B4A4A]">has successfully completed</p>
          <p className={`mt-1 font-editorial font-semibold text-[#3E1F1F] ${compact ? 'text-lg' : 'text-xl sm:text-2xl'}`}>
            {cert.eventTitle}
          </p>
          <p className="mt-1 text-xs text-[#6B4A4A] tabular-nums">
            {cert.organizer} · {formatDate(cert.completionDate)}
          </p>

          <div className="mt-6 flex flex-wrap items-end justify-between gap-4 pt-4">
            <div className="text-left min-w-[140px]">
              <p className="font-editorial italic text-base text-[#3E1F1F]">{cert.issuedByName || 'Dr. Kavita Menon'}</p>
              <div className="h-px w-36 bg-[#3E1F1F]/60 my-1" />
              <p className="text-[11px] text-[#6B4A4A]">Event Organizer</p>
            </div>

            <div className="flex flex-col items-center">
              <div className="w-14 h-14 rounded-full bg-[#E7C9A9] border-2 border-[#9D764F] flex flex-col items-center justify-center text-[#6B0F1A] font-editorial font-bold text-[9px] leading-tight tracking-wider shadow-inner">
                <span>VERIFIED</span>
                <span>SEAL</span>
              </div>
            </div>

            <div className="flex flex-col items-end">
              <QrCodeCanvas value={verifyUrl} size={compact ? 58 : 72} />
              <span className="mt-1 font-mono text-[10px] text-[#6B4A4A] tabular-nums">
                {cert.certificateCode}
              </span>
            </div>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="text-xs text-ink-muted font-mono tabular-nums">
          {cert.status === 'revoked' ? `Revoked · ${cert.revokedReason || 'Invalidated'}` : `Issued ${formatDate(cert.issuedAt)}`}
        </span>
        <div className="flex items-center gap-2">
          <Link
            to={`/verify/${cert.certificateCode}`}
            className="inline-flex items-center gap-1.5 rounded-lg border border-hairline bg-surface px-3 py-1.5 text-xs font-medium text-ink hover:bg-surface-muted transition-colors"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            Verify
          </Link>
          {cert.status === 'issued' && (
            <button
              type="button"
              onClick={() => downloadCertificatePdf(cert)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#6B0F1A] px-3.5 py-1.5 text-xs font-semibold text-[#F8EFE6] hover:bg-[#530A13] transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              Download PDF
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
