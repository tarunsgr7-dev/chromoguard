import { useEffect, useState } from 'react';
import {
  Play,
  CheckCircle2,
  Loader2,
  AlertTriangle,
  AlertCircle,
  FileText,
  ArrowLeft,
  Image as ImageIcon,
  Palette,
  Lock,
  ScanSearch,
  Sparkles,
} from 'lucide-react';
import { PROTOTYPE_DISCLAIMER, maskSha256 } from '../utils/cryptoRecords.js';
import { analyzeExamination } from '../utils/api.js';

const DEFAULT_WORKFLOW_STEPS = [
  'Quality Check (Variance of Laplacian Blur & Brightness)',
  'Reference Card Detection & Lighting Calibration',
  'BGR -> CIELAB (L*a*b*) Color Space Transform',
  'Strip ROI & ΔE Color Distance Classification',
  'Private Server-Sealed SHA-256 Signing',
];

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

export default function DemoAnalysis({
  recordId,
  sampleId,
  imagePreviewUrl,
  onAnalysisCompleted,
  onViewReport,
  onBack,
}) {
  const [status, setStatus] = useState('idle');
  const [completedSteps, setCompletedSteps] = useState(0);
  const [workflowSteps, setWorkflowSteps] = useState(DEFAULT_WORKFLOW_STEPS);
  const [analysisData, setAnalysisData] = useState(null);
  const [sealedHash, setSealedHash] = useState('');
  const [showAnnotated, setShowAnnotated] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    setStatus('idle');
    setCompletedSteps(0);
    setWorkflowSteps(DEFAULT_WORKFLOW_STEPS);
    setAnalysisData(null);
    setSealedHash('');
    setShowAnnotated(true);
    setError('');
  }, [recordId, sampleId, imagePreviewUrl]);

  const handleStartAnalysis = async () => {
    if (!recordId || !sampleId || status === 'processing') return;

    setError('');
    setStatus('processing');
    setCompletedSteps(1);

    try {
      const result = await analyzeExamination(recordId);
      const apiSteps = Array.isArray(result?.analysis?.steps)
        ? result.analysis.steps.map((s) => s.step || String(s))
        : DEFAULT_WORKFLOW_STEPS;

      setWorkflowSteps(apiSteps);
      setCompletedSteps(apiSteps.length);
      setAnalysisData(result?.analysis || null);
      setSealedHash(result?.originalHash || '');
      setStatus('completed');

      if (typeof onAnalysisCompleted === 'function') {
        onAnalysisCompleted(result);
      }
    } catch (err) {
      setStatus('idle');
      setCompletedSteps(0);
      setError(err?.message || 'Failed to run demonstration analysis.');
    }
  };

  const handleProceedToReport = () => {
    if (typeof onViewReport === 'function') {
      onViewReport({
        recordId,
        sampleId,
        workflowStatus: 'Demonstration Workflow Completed',
        imagePreviewUrl,
      });
    }
  };

  if (!recordId || !sampleId) {
    return (
      <div className="max-w-3xl mx-auto bg-white rounded-2xl border border-slate-200 p-8 text-center space-y-4">
        <div className="mx-auto h-12 w-12 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center">
          <ImageIcon className="h-6 w-6" />
        </div>
        <h2 className="text-xl font-bold text-[#0B1D3A]">No Examination Loaded</h2>
        <p className="text-sm text-slate-600 max-w-md mx-auto">
          Start from <strong>New Examination</strong> and upload a sample image before running the
          5-stage OpenCV CIELAB analysis workflow.
        </p>
        {onBack && (
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0B1D3A] text-white text-sm font-semibold hover:bg-blue-900 transition"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Go to New Examination</span>
          </button>
        )}
      </div>
    );
  }

  const summary = analysisData?.summary || null;
  const cielab = summary?.cielab || null;
  const channels = cielab?.channels || null;
  const calibration = cielab?.calibration || null;
  const quality = cielab?.quality || null;
  const panels = Array.isArray(cielab?.panels) ? cielab.panels : [];
  const annotatedImageUrl = summary?.annotatedImageUrl || null;
  const displayedImage =
    status === 'completed' && showAnnotated && annotatedImageUrl
      ? annotatedImageUrl
      : imagePreviewUrl;

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#0B1D3A]">
            OpenCV CIELAB Analysis Workflow
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            5-stage calibration, CIELAB (L*a*b*) ΔE classification, and server-sealed signing for{' '}
            <strong className="text-slate-900">{sampleId}</strong>
          </p>
        </div>

        {onBack && (
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-sm font-medium text-slate-700 hover:bg-slate-50 transition"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back</span>
          </button>
        )}
      </div>

      <div className="rounded-2xl border-2 border-amber-300 bg-amber-50 px-5 py-4 flex items-start gap-3">
        <AlertTriangle className="h-5 w-5 text-amber-700 shrink-0 mt-0.5" />
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-amber-900">
            Prototype Notice
          </p>
          <p className="text-sm font-semibold text-amber-900 mt-0.5">
            {PROTOTYPE_DISCLAIMER}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              {status === 'completed' && annotatedImageUrl && showAnnotated
                ? 'OpenCV Annotated Overlay'
                : 'Uploaded Sample Preview'}
            </span>

            <div className="flex items-center gap-2">
              {status === 'completed' && annotatedImageUrl && (
                <button
                  type="button"
                  onClick={() => setShowAnnotated((prev) => !prev)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-purple-50 text-purple-700 border border-purple-200 hover:bg-purple-100 transition"
                >
                  <ScanSearch className="h-3.5 w-3.5" />
                  <span>{showAnnotated ? 'Show Original' : 'Show OpenCV Overlay'}</span>
                </button>
              )}
              <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-100">
                {sampleId}
              </span>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 flex items-center justify-center min-h-[260px]">
            {displayedImage ? (
              <img
                src={displayedImage}
                alt={`Demonstration sample ${sampleId}`}
                className="max-h-72 w-auto object-contain rounded-lg"
              />
            ) : (
              <p className="text-xs text-slate-500">
                Image uploaded to backend storage (preview unavailable).
              </p>
            )}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 flex flex-col justify-between space-y-6">
          <div className="space-y-4">
            {error && (
              <div
                role="alert"
                className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-xs sm:text-sm text-red-700 flex items-start gap-2"
              >
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <div className="flex items-center justify-between gap-2">
              <h2 className="text-lg font-semibold text-[#0B1D3A]">Workflow Status</h2>
              <span
                className={`px-3 py-1 rounded-full text-xs font-semibold ${
                  status === 'completed'
                    ? 'bg-emerald-100 text-emerald-800'
                    : status === 'processing'
                      ? 'bg-purple-100 text-purple-800'
                      : 'bg-slate-100 text-slate-700'
                }`}
              >
                {status === 'completed'
                  ? 'Analysis Completed'
                  : status === 'processing'
                    ? 'Running 5-Stage OpenCV Pipeline...'
                    : 'Ready to Start'}
              </span>
            </div>

            <div className="space-y-2.5 pt-1">
              {workflowSteps.map((stepLabel, idx) => {
                const stepNumber = idx + 1;
                const isDone = completedSteps >= stepNumber;
                const isRunning =
                  status === 'processing' && completedSteps === stepNumber - 1;

                return (
                  <div
                    key={stepLabel}
                    className={`rounded-xl border px-4 py-2.5 flex items-center gap-3 transition ${
                      isDone
                        ? 'border-emerald-200 bg-emerald-50/60 text-emerald-900'
                        : isRunning
                          ? 'border-purple-200 bg-purple-50/70 text-purple-900'
                          : 'border-slate-200 bg-slate-50 text-slate-500'
                    }`}
                  >
                    {isDone ? (
                      <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                    ) : isRunning ? (
                      <Loader2 className="h-4 w-4 text-purple-600 animate-spin shrink-0" />
                    ) : (
                      <span className="h-4 w-4 rounded-full border-2 border-slate-300 shrink-0" />
                    )}
                    <span className="text-xs sm:text-sm font-medium">{stepLabel}</span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100 flex flex-col sm:flex-row gap-3">
            <button
              type="button"
              onClick={handleStartAnalysis}
              disabled={status === 'processing'}
              className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#0B1D3A] to-blue-700 text-white text-sm font-semibold hover:opacity-95 disabled:opacity-50 transition"
            >
              {status === 'processing' ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Processing...</span>
                </>
              ) : (
                <>
                  <Play className="h-4 w-4" />
                  <span>Start Demonstration Analysis</span>
                </>
              )}
            </button>

            {status === 'completed' && (
              <button
                type="button"
                onClick={handleProceedToReport}
                className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-purple-600 text-white text-sm font-semibold hover:bg-purple-700 transition"
              >
                <FileText className="h-4 w-4" />
                <span>View Demonstration Report</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {status === 'completed' && cielab && (
        <section className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="h-10 w-10 rounded-xl bg-purple-50 text-purple-700 flex items-center justify-center">
                <Palette className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-lg font-semibold text-[#0B1D3A]">
                  Calibrated CIELAB (L*a*b*) & Presumptive Screening
                </h2>
                <p className="text-xs text-slate-500">
                  {calibration?.mode || 'Cassette White-Point Fallback'} &bull; Laplacian Var:{' '}
                  {quality?.laplacianVariance ?? '—'} &bull; Brightness: {quality?.brightness ?? '—'}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`px-3 py-1.5 rounded-full text-xs font-bold border ${getClassificationStyle(
                  cielab.classification
                )}`}
              >
                {cielab.classification || 'INCONCLUSIVE'}
              </span>

              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold bg-slate-100 text-slate-800 border border-slate-200">
                <Sparkles className="h-3.5 w-3.5 text-purple-700" />
                <span>{calibration?.mode}</span>
              </span>

              {sealedHash && (
                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold bg-blue-50 text-blue-800 border border-blue-200 font-mono">
                  <Lock className="h-3.5 w-3.5 text-purple-700" />
                  <span>Server-Sealed Integrity &bull; {maskSha256(sealedHash)}</span>
                </span>
              )}
            </div>
          </div>

          {calibration?.lightingBias && (
            <div className="rounded-xl bg-slate-50 border border-slate-200 px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
              <span className="font-semibold text-slate-800">
                Applied Lighting Bias Compensation:
              </span>
              <span className="font-mono">
                ΔL*: {calibration.lightingBias.deltaL} &bull; Δa*: {calibration.lightingBias.deltaA}{' '}
                &bull; Δb*: {calibration.lightingBias.deltaB}
              </span>
            </div>
          )}

          {channels && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {[
                { key: 'L', title: 'Calibrated L* (Lightness)', range: '0 to 100', data: channels.L },
                { key: 'a', title: 'Calibrated a* (Green – Red)', range: '-128 to +127', data: channels.a },
                { key: 'b', title: 'Calibrated b* (Blue – Yellow)', range: '-128 to +127', data: channels.b },
              ].map(({ key, title, range, data }) => (
                <div
                  key={key}
                  className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-1.5"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-700">{title}</span>
                    <span className="text-[11px] text-slate-400">{range}</span>
                  </div>
                  <p className="text-2xl font-bold text-[#0B1D3A] font-mono">
                    {data?.mean ?? '—'}
                  </p>
                  <div className="text-xs text-slate-500 flex items-center justify-between">
                    <span>SD: {data?.std ?? '—'}</span>
                    <span>
                      Range: {data?.min ?? '—'} .. {data?.max ?? '—'}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}

          {panels.length > 0 && (
            <div className="space-y-2.5">
              <h3 className="text-sm font-semibold text-slate-800">
                Multi-Panel ΔE Color Distance Breakdown
              </h3>
              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="min-w-full divide-y divide-slate-200 text-xs sm:text-sm">
                  <thead className="bg-slate-50 text-slate-600">
                    <tr>
                      <th className="px-4 py-2.5 text-left font-semibold">Analyte Panel</th>
                      <th className="px-4 py-2.5 text-left font-semibold">L*</th>
                      <th className="px-4 py-2.5 text-left font-semibold">a*</th>
                      <th className="px-4 py-2.5 text-left font-semibold">b*</th>
                      <th className="px-4 py-2.5 text-left font-semibold">ΔE Distance</th>
                      <th className="px-4 py-2.5 text-left font-semibold">Classification</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {panels.map((p) => (
                      <tr key={p.panel}>
                        <td className="px-4 py-2.5 font-bold text-[#0B1D3A]">{p.panel}</td>
                        <td className="px-4 py-2.5 font-mono">{p.L}</td>
                        <td className="px-4 py-2.5 font-mono">{p.a}</td>
                        <td className="px-4 py-2.5 font-mono">{p.b}</td>
                        <td className="px-4 py-2.5 font-mono font-semibold">{p.deltaE}</td>
                        <td className="px-4 py-2.5">
                          <span
                            className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-bold border ${getClassificationStyle(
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
        </section>
      )}
    </div>
  );
}
