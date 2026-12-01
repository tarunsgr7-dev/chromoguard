import { useEffect, useState } from 'react';
import { jsPDF } from 'jspdf';
import QRCode from 'qrcode';
import {
  FileText,
  Lock,
  Calendar,
  Hash,
  CheckCircle2,
  AlertTriangle,
  ShieldCheck,
  Image as ImageIcon,
  Palette,
  Download,
  Loader2,
  MapPin,
} from 'lucide-react';
import { PROTOTYPE_DISCLAIMER, maskSha256 } from '../utils/cryptoRecords.js';

function getClassificationStyle(classification) {
  switch (classification) {
    case 'POSITIVE':
      return 'bg-emerald-100 text-emerald-900 border-emerald-300';
    case 'NEGATIVE':
      return 'bg-blue-100 text-blue-900 border-blue-300';
    case 'INCONCLUSIVE':
      return 'bg-amber-100 text-amber-900 border-amber-300';
    default:
      return 'bg-red-100 text-red-900 border-red-300';
  }
}

async function imageUrlToDataUrl(url) {
  if (!url) return null;
  if (url.startsWith('data:image/')) return url;
  try {
    const res = await fetch(url, { mode: 'cors' });
    if (!res.ok) return null;
    const blob = await res.blob();
    return await new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : null);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

export default function DemoReport({
  record,
  onVerifyRecord,
  onBackToHistory,
}) {
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [generatingPdf, setGeneratingPdf] = useState(false);
  const [gpsCoords, setGpsCoords] = useState('Unavailable (Browser Location Not Granted)');

  const summary = record?.latestAnalysis?.summary || null;
  const cielab = summary?.cielab || null;
  const panels = Array.isArray(cielab?.panels) ? cielab.panels : [];
  const annotatedUrl =
    summary?.annotatedImageUrl || record?.imageUrl || record?.imagePreviewUrl || '';
  const maskedSeal = record?.originalHash
    ? `Server-Sealed Integrity • ${maskSha256(record.originalHash)}`
    : 'Unavailable';

  useEffect(() => {
    if (!record?.recordId) {
      setQrDataUrl('');
      return;
    }

    const qrPayload = JSON.stringify({
      recordId: record.recordId,
      sampleId: record.sampleId,
      classification: cielab?.classification || 'PENDING',
      calibrationMode: cielab?.calibration?.mode || 'N/A',
      integritySeal: maskedSeal,
      verifiedAt: record.createdAt,
    });

    QRCode.toDataURL(qrPayload, { width: 160, margin: 1 })
      .then((url) => setQrDataUrl(url))
      .catch(() => setQrDataUrl(''));
  }, [record?.recordId, record?.sampleId, record?.createdAt, cielab?.classification, cielab?.calibration?.mode, maskedSeal]);

  useEffect(() => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGpsCoords(
          `${pos.coords.latitude.toFixed(5)}, ${pos.coords.longitude.toFixed(5)}`
        );
      },
      () => {
        setGpsCoords('Unavailable (Field Device GPS Disabled)');
      },
      { timeout: 2500 }
    );
  }, [record?.recordId]);

  const handleDownloadForensicPdf = async () => {
    if (!record || generatingPdf) return;
    setGeneratingPdf(true);

    try {
      const doc = new jsPDF({ unit: 'pt', format: 'a4' });
      const pageWidth = doc.internal.pageSize.getWidth();
      let y = 40;

      // Header Banner
      doc.setFillColor(11, 29, 58);
      doc.rect(0, 0, pageWidth, 68, 'F');
      doc.setTextColor(255, 255, 255);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(16);
      doc.text('ChromaGuard Forensic Demonstration Report', 40, 34);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      doc.text(PROTOTYPE_DISCLAIMER, 40, 52);

      y = 92;
      doc.setTextColor(15, 23, 42);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(11);
      doc.text(`Test / Record ID: ${record.recordId}`, 40, y);
      doc.text(`Sample ID: ${record.sampleId}`, 310, y);

      y += 18;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9.5);
      doc.text(`Timestamp: ${new Date(record.createdAt).toLocaleString()}`, 40, y);
      doc.text(`GPS: ${gpsCoords}`, 310, y);

      y += 18;
      doc.text(
        `Calibration Mode: ${cielab?.calibration?.mode || 'Cassette White-Point Fallback'}`,
        40,
        y
      );
      doc.setFont('helvetica', 'bold');
      doc.text(
        `Presumptive Result: ${cielab?.classification || 'PENDING ANALYSIS'}`,
        310,
        y
      );

      y += 18;
      doc.setFont('courier', 'bold');
      doc.setFontSize(9);
      doc.text(maskedSeal, 40, y);

      // QR Code on top right
      if (qrDataUrl) {
        doc.addImage(qrDataUrl, 'PNG', pageWidth - 116, 76, 76, 76);
      }

      // Annotated Image
      y += 24;
      const imgDataUrl = await imageUrlToDataUrl(annotatedUrl);
      if (imgDataUrl) {
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(10);
        doc.text('Annotated OpenCV Strip & Reference Card Overlay:', 40, y);
        y += 10;
        doc.addImage(imgDataUrl, 'PNG', 40, y, 250, 175);
        y += 192;
      } else {
        y += 10;
      }

      // L*a*b* & Delta-E Table
      if (panels.length > 0) {
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(10.5);
        doc.text('Multi-Panel CIELAB (L*a*b*) & Delta-E Table', 40, y);
        y += 14;

        doc.setFillColor(241, 245, 249);
        doc.rect(40, y, pageWidth - 80, 20, 'F');
        doc.setFontSize(9);
        doc.text('Panel', 50, y + 13);
        doc.text('L*', 130, y + 13);
        doc.text('a*', 195, y + 13);
        doc.text('b*', 260, y + 13);
        doc.text('Delta-E', 325, y + 13);
        doc.text('Classification', 410, y + 13);
        y += 22;

        doc.setFont('helvetica', 'normal');
        panels.forEach((p) => {
          doc.text(String(p.panel), 50, y + 12);
          doc.text(String(p.L), 130, y + 12);
          doc.text(String(p.a), 195, y + 12);
          doc.text(String(p.b), 260, y + 12);
          doc.text(String(p.deltaE), 325, y + 12);
          doc.text(String(p.status), 410, y + 12);
          doc.line(40, y + 18, pageWidth - 40, y + 18);
          y += 20;
        });
      }

      doc.save(`${record.recordId}-forensic-report.pdf`);
    } finally {
      setGeneratingPdf(false);
    }
  };

  if (!record) {
    return (
      <div className="max-w-3xl mx-auto bg-white rounded-2xl border border-slate-200 p-8 text-center space-y-4">
        <div className="mx-auto h-12 w-12 rounded-xl bg-purple-50 text-purple-700 flex items-center justify-center">
          <FileText className="h-6 w-6" />
        </div>
        <h2 className="text-xl font-bold text-[#0B1D3A]">
          No Demonstration Report Selected
        </h2>
        <p className="text-sm text-slate-600 max-w-md mx-auto">
          Complete a <strong>New Examination</strong> workflow or choose a saved demonstration
          record from <strong>Record History</strong> to view its report.
        </p>
        {onBackToHistory && (
          <button
            type="button"
            onClick={onBackToHistory}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0B1D3A] text-white text-sm font-semibold hover:bg-blue-900 transition"
          >
            <span>Open Record History</span>
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-purple-100 text-purple-800">
            Demonstration Record Report
          </span>
          <h1 className="text-2xl font-bold text-[#0B1D3A] mt-1.5">
            Digital Forensic Demonstration Report
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {onBackToHistory && (
            <button
              type="button"
              onClick={onBackToHistory}
              className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-sm font-medium text-slate-700 hover:bg-slate-50 transition"
            >
              Record History
            </button>
          )}
          <button
            type="button"
            onClick={handleDownloadForensicPdf}
            disabled={generatingPdf}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-blue-200 bg-blue-50 text-blue-800 text-sm font-semibold hover:bg-blue-100 disabled:opacity-50 transition"
          >
            {generatingPdf ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Download className="h-4 w-4" />
            )}
            <span>Download Forensic PDF Report</span>
          </button>
          {onVerifyRecord && (
            <button
              type="button"
              onClick={() => onVerifyRecord(record)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-blue-700 to-purple-700 text-white text-sm font-semibold hover:opacity-95 transition"
            >
              <ShieldCheck className="h-4 w-4" />
              <span>Verify Integrity</span>
            </button>
          )}
        </div>
      </div>

      <div className="rounded-2xl border-2 border-amber-300 bg-amber-50 px-5 py-4 flex items-start gap-3">
        <AlertTriangle className="h-5 w-5 text-amber-700 shrink-0 mt-0.5" />
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-amber-900">
            Prototype Disclaimer
          </p>
          <p className="text-sm font-semibold text-amber-900 mt-0.5">
            {PROTOTYPE_DISCLAIMER} All fields below belong to a non-clinical demonstration record.
          </p>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 sm:p-8 space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-4">
            <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
              <FileText className="h-3.5 w-3.5 text-blue-600" />
              <span>Demonstration Record ID</span>
            </div>
            <p className="mt-1.5 text-base font-bold text-[#0B1D3A] font-mono">
              {record.recordId}
            </p>
          </div>

          <div className="rounded-xl bg-slate-50 border border-slate-200 p-4">
            <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
              <Hash className="h-3.5 w-3.5 text-purple-600" />
              <span>Sample ID</span>
            </div>
            <p className="mt-1.5 text-base font-bold text-[#0B1D3A]">
              {record.sampleId}
            </p>
          </div>

          <div className="rounded-xl bg-slate-50 border border-slate-200 p-4">
            <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
              <Calendar className="h-3.5 w-3.5 text-blue-600" />
              <span>Date and Time</span>
            </div>
            <p className="mt-1.5 text-sm font-semibold text-slate-800">
              {new Date(record.createdAt).toLocaleString()}
            </p>
          </div>

          <div className="rounded-xl bg-slate-50 border border-slate-200 p-4">
            <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
              <span>Presumptive Classification</span>
            </div>
            <div className="mt-1.5">
              <span
                className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-bold border ${getClassificationStyle(
                  cielab?.classification
                )}`}
              >
                {cielab?.classification || record.workflowStatus}
              </span>
            </div>
          </div>

          <div className="rounded-xl bg-slate-50 border border-slate-200 p-4">
            <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
              <Palette className="h-3.5 w-3.5 text-purple-600" />
              <span>Calibration Mode</span>
            </div>
            <p className="mt-1.5 text-xs font-semibold text-slate-800">
              {cielab?.calibration?.mode || 'Cassette White-Point Fallback'}
            </p>
          </div>

          <div className="rounded-xl bg-slate-50 border border-slate-200 p-4">
            <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
              <MapPin className="h-3.5 w-3.5 text-blue-600" />
              <span>GPS Coordinates</span>
            </div>
            <p className="mt-1.5 text-xs font-medium text-slate-700 truncate">
              {gpsCoords}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-start">
          <div className="lg:col-span-2 space-y-2.5">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-800">
              <ImageIcon className="h-4 w-4 text-purple-600" />
              <span>
                {summary?.annotatedImageUrl
                  ? 'Annotated OpenCV Strip & Reference Card Image'
                  : 'Uploaded Image Preview'}
              </span>
            </div>

            {annotatedUrl ? (
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 flex items-center justify-center">
                <img
                  src={annotatedUrl}
                  alt={`Demonstration image for ${record.sampleId}`}
                  className="max-h-72 w-auto object-contain rounded-lg"
                />
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-6 text-center text-xs text-slate-500">
                No image preview stored for this demonstration record.
              </div>
            )}
          </div>

          {qrDataUrl && (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 flex flex-col items-center text-center space-y-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-600">
                Verification QR
              </span>
              <img
                src={qrDataUrl}
                alt={`Verification QR for ${record.recordId}`}
                className="h-36 w-36 rounded-lg border border-slate-200 bg-white p-1.5"
              />
              <span className="text-[11px] text-slate-500">
                Embedded in Forensic PDF Report
              </span>
            </div>
          )}
        </div>

        {panels.length > 0 && (
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-3">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-700">
              <Palette className="h-4 w-4 text-purple-600" />
              <span>Multi-Panel CIELAB (L*a*b*) & ΔE Table</span>
            </div>

            <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
              <table className="min-w-full divide-y divide-slate-200 text-xs sm:text-sm">
                <thead className="bg-slate-50 text-slate-600">
                  <tr>
                    <th className="px-4 py-2 text-left font-semibold">Panel</th>
                    <th className="px-4 py-2 text-left font-semibold">L*</th>
                    <th className="px-4 py-2 text-left font-semibold">a*</th>
                    <th className="px-4 py-2 text-left font-semibold">b*</th>
                    <th className="px-4 py-2 text-left font-semibold">ΔE</th>
                    <th className="px-4 py-2 text-left font-semibold">Result</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {panels.map((p) => (
                    <tr key={p.panel}>
                      <td className="px-4 py-2 font-bold text-[#0B1D3A]">{p.panel}</td>
                      <td className="px-4 py-2 font-mono">{p.L}</td>
                      <td className="px-4 py-2 font-mono">{p.a}</td>
                      <td className="px-4 py-2 font-mono">{p.b}</td>
                      <td className="px-4 py-2 font-mono font-semibold">{p.deltaE}</td>
                      <td className="px-4 py-2">
                        <span
                          className={`inline-flex px-2 py-0.5 rounded-full text-xs font-bold border ${getClassificationStyle(
                            p.status
                          )}`}
                        >
                          {p.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        <div className="rounded-xl border border-blue-200 bg-blue-50/50 p-4 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-blue-900">
              <Lock className="h-4 w-4 text-purple-700" />
              <span>Private Server-Sealed Integrity</span>
            </div>
            <span className="text-xs font-medium text-slate-600">
              Verification: {record.verificationStatus || 'Pending Verification'}
            </span>
          </div>

          {record.originalHash ? (
            <div className="flex flex-wrap items-center justify-between gap-2 bg-white border border-blue-100 rounded-lg px-3.5 py-2.5">
              <span className="inline-flex items-center gap-2 font-mono text-xs sm:text-sm font-semibold text-[#0B1D3A]">
                <Lock className="h-3.5 w-3.5 text-purple-700" />
                {maskedSeal}
              </span>
              <span className="text-[11px] text-slate-500">
                Full SHA-256 digest retained privately on backend
              </span>
            </div>
          ) : (
            <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg p-3">
              Server-sealed integrity fingerprint unavailable for this record.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
