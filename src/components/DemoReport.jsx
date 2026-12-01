import {
  FileText,
  Fingerprint,
  Calendar,
  Hash,
  CheckCircle2,
  AlertTriangle,
  ShieldCheck,
  Image as ImageIcon,
} from 'lucide-react';
import { PROTOTYPE_DISCLAIMER } from '../utils/cryptoRecords.js';

export default function DemoReport({
  record,
  onVerifyRecord,
  onBackToHistory,
}) {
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
            Digital Demonstration Report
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
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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
              <span>Demonstration Workflow Status</span>
            </div>
            <p className="mt-1.5 text-sm font-semibold text-emerald-700">
              {record.workflowStatus}
            </p>
          </div>
        </div>

        <div className="space-y-2.5">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-800">
            <ImageIcon className="h-4 w-4 text-purple-600" />
            <span>Uploaded Image Preview</span>
          </div>

          {record.imagePreviewUrl ? (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 flex items-center justify-center">
              <img
                src={record.imagePreviewUrl}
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

        <div className="rounded-xl border border-blue-200 bg-blue-50/50 p-4 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-blue-900">
              <Fingerprint className="h-4 w-4 text-purple-700" />
              <span>SHA-256 Fingerprint</span>
            </div>
            <span className="text-xs font-medium text-slate-600">
              Verification: {record.verificationStatus || 'Pending Verification'}
            </span>
          </div>

          {record.originalHash ? (
            <p className="font-mono text-xs sm:text-sm break-all text-[#0B1D3A] bg-white border border-blue-100 rounded-lg p-3">
              {record.originalHash}
            </p>
          ) : (
            <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg p-3">
              SHA-256 fingerprint unavailable (browser Web Crypto API unsupported in this context).
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
