import { useEffect, useState } from 'react';
import {
  Play,
  CheckCircle2,
  Loader2,
  AlertTriangle,
  FileText,
  ArrowLeft,
  Image as ImageIcon,
} from 'lucide-react';
import { PROTOTYPE_DISCLAIMER } from '../utils/cryptoRecords.js';

const WORKFLOW_STEPS = [
  'Image received',
  'Image preview loaded',
  'Processing workflow completed',
];

export default function DemoAnalysis({
  sampleId,
  imagePreviewUrl,
  onViewReport,
  onBack,
}) {
  const [status, setStatus] = useState('idle');
  const [completedSteps, setCompletedSteps] = useState(0);

  useEffect(() => {
    setStatus('idle');
    setCompletedSteps(0);
  }, [sampleId, imagePreviewUrl]);

  const handleStartAnalysis = () => {
    if (!sampleId || !imagePreviewUrl || status === 'processing') return;

    setStatus('processing');
    setCompletedSteps(1);

    setTimeout(() => {
      setCompletedSteps(2);
    }, 650);

    setTimeout(() => {
      setCompletedSteps(3);
      setStatus('completed');
    }, 1400);
  };

  const handleProceedToReport = () => {
    if (typeof onViewReport === 'function') {
      onViewReport({
        sampleId,
        workflowStatus: 'Demonstration Workflow Completed',
        imagePreviewUrl,
      });
    }
  };

  if (!sampleId || !imagePreviewUrl) {
    return (
      <div className="max-w-3xl mx-auto bg-white rounded-2xl border border-slate-200 p-8 text-center space-y-4">
        <div className="mx-auto h-12 w-12 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center">
          <ImageIcon className="h-6 w-6" />
        </div>
        <h2 className="text-xl font-bold text-[#0B1D3A]">No Examination Loaded</h2>
        <p className="text-sm text-slate-600 max-w-md mx-auto">
          Start from <strong>New Examination</strong> and upload a sample image before running the
          simulated demonstration analysis workflow.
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

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#0B1D3A]">
            Demonstration Analysis Workflow
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Simulated image-intake and workflow status preview for Sample ID:{' '}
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
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Uploaded Sample Preview
            </span>
            <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-100">
              {sampleId}
            </span>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 flex items-center justify-center min-h-[240px]">
            <img
              src={imagePreviewUrl}
              alt={`Uploaded demonstration sample ${sampleId}`}
              className="max-h-72 w-auto object-contain rounded-lg"
            />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 flex flex-col justify-between space-y-6">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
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
                  ? 'Demonstration Workflow Completed'
                  : status === 'processing'
                    ? 'Simulating Workflow...'
                    : 'Ready to Start'}
              </span>
            </div>

            <div className="space-y-3 pt-1">
              {WORKFLOW_STEPS.map((stepLabel, idx) => {
                const stepNumber = idx + 1;
                const isDone = completedSteps >= stepNumber;
                const isRunning =
                  status === 'processing' && completedSteps === stepNumber - 1;

                return (
                  <div
                    key={stepLabel}
                    className={`rounded-xl border px-4 py-3 flex items-center gap-3 transition ${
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
                    <span className="text-sm font-medium">{stepLabel}</span>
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
    </div>
  );
}
