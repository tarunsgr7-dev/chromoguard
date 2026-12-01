import { useEffect, useState } from 'react';
import {
  ShieldCheck,
  ShieldAlert,
  Fingerprint,
  AlertTriangle,
  RefreshCw,
} from 'lucide-react';
import {
  buildDeterministicPayload,
  computeRecordSha256,
  isWebCryptoSupported,
} from '../utils/cryptoRecords.js';

export default function IntegrityVerification({
  records = [],
  selectedRecord,
  onSelectRecord,
  onRecordVerified,
}) {
  const activeRecord = selectedRecord || records[0] || null;
  const [recalculatedHash, setRecalculatedHash] = useState('');
  const [comparisonResult, setComparisonResult] = useState(null);
  const [cryptoError, setCryptoError] = useState('');
  const [verifying, setVerifying] = useState(false);

  const webCryptoAvailable = isWebCryptoSupported();

  useEffect(() => {
    setRecalculatedHash('');
    setComparisonResult(null);
    setCryptoError('');
  }, [activeRecord?.recordId, activeRecord?.originalHash, activeRecord?.sampleId]);

  const handleVerifyRecord = async () => {
    if (!activeRecord) return;
    setVerifying(true);
    setCryptoError('');
    setComparisonResult(null);

    const res = await computeRecordSha256(activeRecord);
    setVerifying(false);

    if (!res.supported) {
      setCryptoError(
        res.error || 'Web Crypto API SHA-256 verification is not supported in this browser.'
      );
      return;
    }

    setRecalculatedHash(res.hash);

    if (!activeRecord.originalHash) {
      setComparisonResult('mismatch');
      if (typeof onRecordVerified === 'function') {
        onRecordVerified(activeRecord.recordId, 'Mismatch Detected');
      }
      return;
    }

    const isMatch = res.hash === activeRecord.originalHash;
    setComparisonResult(isMatch ? 'match' : 'mismatch');

    if (typeof onRecordVerified === 'function') {
      onRecordVerified(
        activeRecord.recordId,
        isMatch ? 'Verified (Match)' : 'Mismatch Detected'
      );
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div>
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-100 text-blue-800">
          SHA-256 Integrity Check
        </span>
        <h1 className="text-2xl font-bold text-[#0B1D3A] mt-1.5">
          Demonstration Record Integrity Verification
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          Recalculates a deterministic SHA-256 digest via <code>crypto.subtle.digest</code> and
          compares it against the saved demonstration record hash.
        </p>
      </div>

      <div className="rounded-2xl border border-amber-300 bg-amber-50 px-5 py-4 flex items-start gap-3">
        <AlertTriangle className="h-5 w-5 text-amber-700 shrink-0 mt-0.5" />
        <div className="text-xs sm:text-sm text-amber-900 space-y-1">
          <p className="font-semibold">Demonstration Scope Notice</p>
          <p>
            Browser LocalStorage is not tamper-proof and this client-side comparison does not
            provide complete security. Both record fields and hashes in LocalStorage can be modified
            by local scripts or browser tools.
          </p>
        </div>
      </div>

      {!webCryptoAvailable && (
        <div className="rounded-2xl border border-red-200 bg-red-50 px-5 py-4 text-sm text-red-800">
          Browser Web Crypto API (<code>crypto.subtle.digest</code>) is unavailable in this browser
          or insecure context. SHA-256 verification cannot run here.
        </div>
      )}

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

            <button
              type="button"
              onClick={handleVerifyRecord}
              disabled={!activeRecord || !webCryptoAvailable || verifying}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#0B1D3A] via-blue-700 to-purple-700 text-white text-sm font-semibold hover:opacity-95 disabled:opacity-50 transition"
            >
              <RefreshCw className={`h-4 w-4 ${verifying ? 'animate-spin' : ''}`} />
              <span>{verifying ? 'Verifying...' : 'Verify Record'}</span>
            </button>
          </div>

          {activeRecord && (
            <>
              {cryptoError && (
                <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                  {cryptoError}
                </div>
              )}

              {comparisonResult === 'match' && (
                <div
                  role="status"
                  className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3.5 flex items-center gap-3 text-emerald-900"
                >
                  <ShieldCheck className="h-5 w-5 text-emerald-600 shrink-0" />
                  <span className="text-sm font-semibold">
                    Hash matches — no change detected in this comparison.
                  </span>
                </div>
              )}

              {comparisonResult === 'mismatch' && (
                <div
                  role="status"
                  className="rounded-xl border border-red-200 bg-red-50 px-4 py-3.5 flex items-center gap-3 text-red-900"
                >
                  <ShieldAlert className="h-5 w-5 text-red-600 shrink-0" />
                  <span className="text-sm font-semibold">
                    Hash mismatch — record data has changed.
                  </span>
                </div>
              )}

              <div className="grid grid-cols-1 gap-4">
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-1.5">
                  <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
                    <Fingerprint className="h-4 w-4 text-blue-700" />
                    <span>Saved Original SHA-256 Hash</span>
                  </div>
                  <p className="font-mono text-xs break-all text-slate-900 bg-white border border-slate-200 rounded-lg p-3">
                    {activeRecord.originalHash || 'Not available'}
                  </p>
                </div>

                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-1.5">
                  <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
                    <Fingerprint className="h-4 w-4 text-purple-700" />
                    <span>Recalculated SHA-256 Hash</span>
                  </div>
                  <p className="font-mono text-xs break-all text-slate-900 bg-white border border-slate-200 rounded-lg p-3">
                    {recalculatedHash || 'Click "Verify Record" to compute current SHA-256 hash.'}
                  </p>
                </div>

                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-1.5">
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Deterministic Record Representation
                  </p>
                  <pre className="font-mono text-xs overflow-x-auto text-slate-700 bg-white border border-slate-200 rounded-lg p-3">
                    {buildDeterministicPayload(activeRecord)}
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
