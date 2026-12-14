import { jsPDF } from 'jspdf';
import QRCode from 'qrcode';
import type { AcademicEvent, CertificateRecord } from '../types.ts';

export function formatDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function formatTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true });
}

export function formatDateTime(iso: string): string {
  return `${formatDate(iso)} · ${formatTime(iso)}`;
}

export function formatEventStatusLabel(status: string): string {
  return status
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

export function toInputDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function downloadCsv(filename: string, headers: string[], rows: Array<Array<string | number>>): void {
  const escape = (val: string | number) => {
    const str = String(val ?? '');
    if (/[",\n]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const csv = [headers.map(escape).join(','), ...rows.map((r) => r.map(escape).join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function toIcsTimestamp(iso: string): string {
  return new Date(iso).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
}

export function exportEventsToIcs(events: AcademicEvent[], filename = 'scholarsync-calendar.ics'): void {
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//ScholarSync//Student Event Calendar//EN',
    'CALSCALE:GREGORIAN',
  ];
  for (const ev of events) {
    lines.push('BEGIN:VEVENT');
    lines.push(`UID:${ev.id}@scholarsync.edu`);
    lines.push(`DTSTAMP:${toIcsTimestamp(new Date().toISOString())}`);
    lines.push(`DTSTART:${toIcsTimestamp(ev.startAt)}`);
    lines.push(`DTEND:${toIcsTimestamp(ev.endAt)}`);
    lines.push(`SUMMARY:${ev.title.replace(/[,;]/g, ' ')}`);
    lines.push(`DESCRIPTION:${ev.description.replace(/\r?\n/g, ' ').slice(0, 260)}`);
    lines.push(`LOCATION:${ev.venue.replace(/[,;]/g, ' ')}`);
    lines.push('END:VEVENT');
  }
  lines.push('END:VCALENDAR');
  const blob = new Blob([lines.join('\r\n')], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export async function downloadCertificatePdf(cert: CertificateRecord): Promise<void> {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const w = 297;
  const h = 210;

  // Ivory base canvas
  doc.setFillColor(248, 239, 230);
  doc.rect(0, 0, w, h, 'F');

  // Burgundy decorative corner ribbons
  doc.setFillColor(107, 15, 26);
  doc.triangle(0, 0, 56, 0, 0, 48, 'F');
  doc.triangle(w, h, w - 62, h, w, h - 54, 'F');

  // Dusty rose secondary accents
  doc.setFillColor(209, 123, 143);
  doc.triangle(0, 0, 34, 0, 0, 28, 'F');
  doc.triangle(w, h, w - 38, h, w, h - 32, 'F');

  // Champagne double hairline border
  doc.setDrawColor(107, 15, 26);
  doc.setLineWidth(1.2);
  doc.rect(10, 10, w - 20, h - 20);
  doc.setDrawColor(231, 201, 169);
  doc.setLineWidth(0.7);
  doc.rect(14, 14, w - 28, h - 28);

  // Wordmark
  doc.setFont('times', 'bold');
  doc.setFontSize(22);
  doc.setTextColor(107, 15, 26);
  doc.text('ScholarSync', w / 2, 34, { align: 'center' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(140, 65, 82);
  doc.text('LEARN. CONNECT. PARTICIPATE. GROW.', w / 2, 41, { align: 'center' });

  // Title
  doc.setFont('times', 'bold');
  doc.setFontSize(34);
  doc.setTextColor(62, 31, 31);
  doc.text('Certificate of Completion', w / 2, 66, { align: 'center' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(12);
  doc.setTextColor(107, 74, 74);
  doc.text('This is to certify that', w / 2, 81, { align: 'center' });

  // Recipient Name
  doc.setFont('times', 'italic');
  doc.setFontSize(32);
  doc.setTextColor(107, 15, 26);
  doc.text(cert.studentName, w / 2, 99, { align: 'center' });

  doc.setDrawColor(209, 123, 143);
  doc.setLineWidth(0.4);
  doc.line(78, 105, w - 78, 105);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(12);
  doc.setTextColor(107, 74, 74);
  doc.text(`Student ID: ${cert.studentId}`, w / 2, 114, { align: 'center' });
  doc.text('has successfully participated in the student event', w / 2, 124, { align: 'center' });

  // Event Title
  doc.setFont('times', 'bold');
  doc.setFontSize(20);
  doc.setTextColor(62, 31, 31);
  doc.text(cert.eventTitle, w / 2, 136, { align: 'center' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11);
  doc.setTextColor(107, 74, 74);
  doc.text(`Organized by ${cert.organizer}  ·  Completed on ${formatDate(cert.completionDate)}`, w / 2, 146, {
    align: 'center',
  });

  // Signature block
  doc.setDrawColor(62, 31, 31);
  doc.setLineWidth(0.4);
  doc.line(42, 174, 106, 174);
  doc.setFont('times', 'italic');
  doc.setFontSize(15);
  doc.setTextColor(62, 31, 31);
  doc.text(cert.issuedByName || 'Dr. Kavita Menon', 74, 169, { align: 'center' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(107, 74, 74);
  doc.text('Event Coordinator / Authorized Signatory', 74, 180, { align: 'center' });

  // Champagne embossed seal
  doc.setFillColor(231, 201, 169);
  doc.circle(168, 172, 16, 'F');
  doc.setDrawColor(157, 118, 79);
  doc.setLineWidth(0.7);
  doc.circle(168, 172, 13, 'S');
  doc.setFont('times', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(107, 15, 26);
  doc.text('VERIFIED', 168, 171, { align: 'center' });
  doc.text('SEAL', 168, 175.5, { align: 'center' });

  // Certificate Code + QR code
  const verifyUrl = `${window.location.origin}/verify/${cert.certificateCode}`;
  const qrDataUrl = await QRCode.toDataURL(verifyUrl, {
    margin: 1,
    width: 180,
    color: { dark: '#3E1F1F', light: '#FDF9F5' },
  });
  doc.addImage(qrDataUrl, 'PNG', 228, 150, 32, 32);

  doc.setFont('courier', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(62, 31, 31);
  doc.text(cert.certificateCode, 244, 186, { align: 'center' });

  doc.save(`${cert.certificateCode}.pdf`);
}

export function downloadAdminReportPdf(
  title: string,
  subtitle: string,
  rows: Array<{ label: string; value: string }>,
  tableHeaders: string[],
  tableRows: Array<Array<string | number>>,
): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  doc.setFillColor(107, 15, 26);
  doc.rect(0, 0, 210, 30, 'F');
  doc.setTextColor(248, 239, 230);
  doc.setFont('times', 'bold');
  doc.setFontSize(20);
  doc.text('ScholarSync', 16, 14);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text(title, 16, 22);

  doc.setTextColor(62, 31, 31);
  doc.setFontSize(9);
  doc.text(subtitle, 16, 38);

  let y = 48;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  rows.forEach((item, idx) => {
    const x = 16 + (idx % 2) * 92;
    if (idx > 0 && idx % 2 === 0) y += 14;
    doc.setFillColor(248, 239, 230);
    doc.rect(x, y - 5, 86, 12, 'F');
    doc.setTextColor(107, 74, 74);
    doc.setFontSize(8);
    doc.text(item.label, x + 3, y - 0.5);
    doc.setTextColor(107, 15, 26);
    doc.setFontSize(11);
    doc.text(item.value, x + 3, y + 4.5);
  });

  y += 22;
  doc.setFillColor(240, 227, 214);
  doc.rect(16, y - 5, 178, 8, 'F');
  doc.setTextColor(62, 31, 31);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  const colW = 178 / tableHeaders.length;
  tableHeaders.forEach((h, i) => {
    doc.text(h, 18 + i * colW, y);
  });

  y += 8;
  doc.setFont('helvetica', 'normal');
  tableRows.slice(0, 24).forEach((row) => {
    if (y > 275) return;
    row.forEach((cell, i) => {
      doc.text(String(cell).slice(0, 24), 18 + i * colW, y);
    });
    doc.setDrawColor(230, 211, 193);
    doc.line(16, y + 2, 194, y + 2);
    y += 7;
  });

  doc.save(`scholarsync-report-${new Date().toISOString().slice(0, 10)}.pdf`);
}
