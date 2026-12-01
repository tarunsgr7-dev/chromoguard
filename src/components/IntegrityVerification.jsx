import { useEffect, useState } from 'react';
import {
  ShieldCheck,
  ShieldAlert,
  Lock,
  AlertTriangle,
  RefreshCw,
  Bug,
  RotateCcw,
} from 'lucide-react';
import { buildDeterministicPayload, maskSha256 } from '../utils/cryptoRecords.js';
import { tamperExamination, verifyExamination } from '../utils/api.js';

export default function IntegrityVerification({
  records = [],
  selectedRecord,
  onSelectRecord,
  onRecordVerified,
  onRecordTampered,
}) {
  const activeRecord = selectedRecord || records[0] || null;
  const [verificationResult, setVerificationResult] = useState(null);
  const [verifyError, setVerifyError] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [tamperSimulated, setTamperSimulated] = useState(false);

  useEffect(() => {
    setVerificationResult(null);
    setVerifyError('');
    setTamperSimulated(false);
  }, [activeRecord?.recordId]);

  const handleVerifyRecord = async () => {
    if (!activeRecord || verifying) return;
    setVerifying(true);
    setVerifyError('');
    setVerificationResult(null);

    try {
      const verification = await verifyExamination(activeRecord.recordId);
      setVerificationResult(verification);

      if (typeof onRecordVerified === 'function' && verification?.verificationStatus) {
        onRecordVerified(activeRecord.recordId, verification.verificationStatus);
      }
    } catch (err) {
      setVerifyError(err?.message || 'Unable to verify record integrity with the backend API.');
    } finally {
      setVerifying(false);
    }
  };

  const handleSimulateTamper = async (action) => {
    if (!activeRecord || verifying) return;
    setVerifying(true);
    setVerifyError('');

    try {
      const tamperRes = await tamperExamination(activeRecord.recordId, action);
      setTamperSimulated(Boolean(tamperRes?.tampered));

      if (typeof onRecordTampered === 'function' && tamperRes?.sampleId) {
        onRecordTampered(activeRecord.recordId, tamperRes.sampleId);
      }

      const verification = await verifyExamination(activeRecord.recordId);
      setVerificationResult(verification);

      if (typeof onRecordVerified === 'function' && verification?.verificationStatus) {
        onRecordVerified(activeRecord.recordId, verification.verificationStatus);
      }
    } catch (err) {
      setVerifyError(err?.message || 'Unable to run tamper simulation on the backend API.');
    } finally {
      setVerifying(false);
    }
  };

  const comparisonResult = verificationResult
    ? verificationResult.isMatch
      ? 'match'
      : 'mismatch'
    : null;

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div>
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-100 text-blue-800">
          Private Server-Sealed SHA-256 Check
        </span>
        <h1 className="text-2xl font-bold text-[#0B1D3A] mt-1.5">
          Demonstration Record Integrity Verification
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          Recalculates the canonical SHA-256 digest privately on the ChromaGuard backend and
          compares it against the sealed record hash.
        </p>
      </div>

      <div className="rounded-2xl border border-amber-300 bg-amber-50 px-5 py-4 flex items-start gap-3">
        <AlertTriangle className="h-5 w-5 text-amber-700 shrink-0 mt-0.5" />
        <div className="text-xs sm:text-sm text-amber-900 space-y-1">
          <p className="font-semibold">Private Server-Sealed Security</p>
          <p>
            Full SHA-256 fingerprints remain private on the backend server. Only masked integrity
            badges are exposed in the UI, and every verification is logged to the audit trail.
          </p>
        </div>
      </div>

      {records.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
          No demonstration records are available to verify yet.
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 sm:p-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="flex-1">
              <label
                htmlFor="integrity-record-select"
                className="block text-sm font-semibold text-slate-800 mb-2"
              >
                Select Demonstration Record
              </label>
              <select
                id="integrity-record-select"
                value={activeRecord?.recordId || ''}
                onChange={(e) => {
                  const found = records.find((r) => r.recordId === e.target.value);
                  if (found && typeof onSelectRecord === 'function') {
                    onSelectRecord(found);
                  }
                }}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
              >
                {records.map((rec) => (
                  <option key={rec.recordId} value={rec.recordId}>
                    {rec.recordId} — {rec.sampleId} (Demo Record)
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={handleVerifyRecord}
                disabled={!activeRecord || verifying}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#0B1D3A] via-blue-700 to-purple-700 text-white text-sm font-semibold hover:opacity-95 disabled:opacity-50 transition"
              >
                <RefreshCw className={`h-4 w-4 ${verifying ? 'animate-spin' : ''}`} />
                <span>{verifying ? 'Verifying...' : 'Verify Record'}</span>
              </button>

              {!tamperSimulated ? (
                <button
                  type="button"
                  onClick={() => handleSimulateTamper('tamper')}
                  disabled={!activeRecord || verifying}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-red-300 bg-red-50 text-red-700 text-sm font-semibold hover:bg-red-100 disabled:opacity-50 transition"
                >
                  <Bug className="h-4 w-4" />
                  <span>Simulate 1-Byte Record Tamper</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => handleSimulateTamper('reset')}
                  disabled={!activeRecord || verifying}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-emerald-300 bg-emerald-50 text-emerald-800 text-sm font-semibold hover:bg-emerald-100 disabled:opacity-50 transition"
                >
                  <RotateCcw className="h-4 w-4" />
                  <span>Reset Tamper Simulation</span>
                </button>
              )}
            </div>
          </div>

          {activeRecord && (
            <>
              {verifyError && (
                <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                  {verifyError}
                </div>
              )}

              {comparisonResult === 'match' && (
                <div
                  role="status"
                  className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3.5 flex items-center gap-3 text-emerald-900"
                >
                  <ShieldCheck className="h-5 w-5 text-emerald-600 shrink-0" />
                  <span className="text-sm font-semibold">
                    Hash matches — no change detected in this server-sealed verification.
                  </span>
                </div>
              )}

              {comparisonResult === 'mismatch' && (
                <div
                  role="alert"
                  className="rounded-xl border-2 border-red-500 bg-red-600 px-5 py-4 flex items-center justify-between gap-3 text-white shadow-md"
                >
                  <div className="flex items-center gap-3">
                    <ShieldAlert className="h-6 w-6 text-white shrink-0" />
                    <div>
                      <p className="text-sm sm:text-base font-extrabold tracking-wide uppercase">
                        TAMPERING DETECTED — HASH MISMATCH
                      </p>
                      <p className="text-xs text-red-100 mt-0.5">
                        Record payload no longer matches its private server-sealed SHA-256 signature.
                      </p>
                    </div>
                  </div>

                  {tamperSimulated && (
                    <button
                      type="button"
                      onClick={() => handleSimulateTamper('reset')}
                      className="shrink-0 px-3 py-1.5 rounded-lg bg-white text-red-700 text-xs font-bold hover:bg-red-50 transition"
                    >
                      Reset
                    </button>
                  )}
                </div>
              )}

              <div className="grid grid-cols-1 gap-4">
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-1.5">
                  <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
                    <Lock className="h-4 w-4 text-blue-700" />
                    <span>Saved Server-Sealed Integrity</span>
                  </div>
                  <p className="font-mono text-xs text-slate-900 bg-white border border-slate-200 rounded-lg p-3">
                    {verificationResult?.expectedHash || activeRecord.originalHash
                      ? `Server-Sealed Integrity • ${maskSha256(
                          verificationResult?.expectedHash || activeRecord.originalHash
                        )}`
                      : 'Not available'}
                  </p>
                </div>

                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-1.5">
                  <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
                    <Lock className="h-4 w-4 text-purple-700" />
                    <span>Recalculated Server-Side Digest</span>
                  </div>
                  <p className="font-mono text-xs text-slate-900 bg-white border border-slate-200 rounded-lg p-3">
                    {verificationResult?.recalculatedHash
                      ? `Server-Sealed Integrity • ${maskSha256(
                          verificationResult.recalculatedHash
                        )}`
                      : 'Click "Verify Record" to verify the sealed SHA-256 hash on the backend.'}
                  </p>
                </div>

                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-1.5">
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Deterministic Record Representation
                  </p>
                  <pre className="font-mono text-xs overflow-x-auto text-slate-700 bg-white border border-slate-200 rounded-lg p-3">
                    {verificationResult?.canonicalPayload || buildDeterministicPayload(activeRecord)}
                  </pre>
                </div>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
