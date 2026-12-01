import { History, FileText, ShieldCheck, CheckCircle2, AlertCircle, Clock } from 'lucide-react';
import { maskSha256 } from '../utils/cryptoRecords.js';

export default function RecordHistory({
  records = [],
  selectedRecordId,
  onSelectRecord,
  onOpenReport,
  onOpenVerification,
}) {
  const selectedRecord =
    records.find((r) => r.recordId === selectedRecordId) || records[0] || null;

  const renderVerificationBadge = (status) => {
    if (status === 'Verified (Match)') {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800">
          <CheckCircle2 className="h-3 w-3" />
          Verified (Match)
        </span>
      );
    }
    if (status === 'Mismatch Detected') {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-red-100 text-red-800">
          <AlertCircle className="h-3 w-3" />
          Mismatch Detected
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-slate-100 text-slate-700">
        <Clock className="h-3 w-3" />
        {status || 'Pending Verification'}
      </span>
    );
  };

  return (
    <div className="space-y-6">
      <div>
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-purple-100 text-purple-800">
          Demonstration Records Only
        </span>
        <h1 className="text-2xl font-bold text-[#0B1D3A] mt-1.5">
          Demonstration Record History
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          Saved demonstration records retrieved from the ChromaGuard backend API. Select any row to inspect details.
        </p>
      </div>

      {records.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
          <History className="h-8 w-8 mx-auto text-slate-400 mb-2" />
          No demonstration records saved yet.
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-4 py-3.5 text-left font-semibold">Record ID</th>
                  <th className="px-4 py-3.5 text-left font-semibold">Sample ID</th>
                  <th className="px-4 py-3.5 text-left font-semibold">Date</th>
                  <th className="px-4 py-3.5 text-left font-semibold">Workflow Status</th>
                  <th className="px-4 py-3.5 text-left font-semibold">Verification Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {records.map((rec) => {
                  const isSelected = selectedRecord?.recordId === rec.recordId;
                  return (
                    <tr
                      key={rec.recordId}
                      onClick={() => onSelectRecord && onSelectRecord(rec)}
                      className={`cursor-pointer transition ${
                        isSelected ? 'bg-blue-50/70' : 'hover:bg-slate-50'
                      }`}
                    >
                      <td className="px-4 py-3.5 font-mono text-xs font-semibold text-[#0B1D3A]">
                        <div>{rec.recordId}</div>
                        <span className="text-[11px] font-sans font-normal text-purple-700">
                          Demonstration Record
                        </span>
                      </td>
                      <td className="px-4 py-3.5 font-medium text-slate-900">
                        {rec.sampleId}
                      </td>
                      <td className="px-4 py-3.5 text-slate-600 text-xs">
                        {new Date(rec.createdAt).toLocaleString()}
                      </td>
                      <td className="px-4 py-3.5">
                        <span className="inline-flex px-2.5 py-0.5 rounded-lg bg-blue-50 text-blue-800 text-xs font-medium">
                          {rec.workflowStatus}
                        </span>
                      </td>
                      <td className="px-4 py-3.5">
                        {renderVerificationBadge(rec.verificationStatus)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {selectedRecord && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-purple-700">
                Selected Demonstration Record
              </p>
              <h2 className="text-lg font-bold text-[#0B1D3A] mt-0.5">
                {selectedRecord.recordId} — {selectedRecord.sampleId}
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {onOpenReport && (
                <button
                  type="button"
                  onClick={() => onOpenReport(selectedRecord)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-blue-200 bg-blue-50 text-blue-800 text-xs font-semibold hover:bg-blue-100 transition"
                >
                  <FileText className="h-3.5 w-3.5" />
                  <span>View Demonstration Report</span>
                </button>
              )}
              {onOpenVerification && (
                <button
                  type="button"
                  onClick={() => onOpenVerification(selectedRecord)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-purple-600 text-white text-xs font-semibold hover:bg-purple-700 transition"
                >
                  <ShieldCheck className="h-3.5 w-3.5" />
                  <span>Verify Record Hash</span>
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5">
              <span className="text-slate-500 block">Created</span>
              <span className="font-semibold text-slate-900 mt-1 block">
                {new Date(selectedRecord.createdAt).toLocaleString()}
              </span>
            </div>
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5">
              <span className="text-slate-500 block">Workflow Status</span>
              <span className="font-semibold text-slate-900 mt-1 block">
                {selectedRecord.workflowStatus}
              </span>
            </div>
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5">
              <span className="text-slate-500 block">Integrity Seal</span>
              <span className="font-mono font-semibold text-slate-900 mt-1 block truncate">
                {selectedRecord.originalHash
                  ? `Server-Sealed Integrity • ${maskSha256(selectedRecord.originalHash)}`
                  : 'Unavailable'}
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
