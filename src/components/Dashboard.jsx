import {
  PlusCircle,
  FolderKanban,
  ShieldCheck,
  Cpu,
  ArrowRight,
  Clock,
  FileCheck2,
} from 'lucide-react';

export default function Dashboard({
  records = [],
  loading = false,
  onNewExamination,
  onNavigate,
  onSelectRecord,
}) {
  const verifiedCount = records.filter(
    (r) => r.verificationStatus === 'Verified (Match)'
  ).length;

  const recentRecords = records.slice(0, 5);

  const overviewCards = [
    {
      title: 'Demonstration Records',
      description:
        'All stored entries are non-clinical sample demonstration records persisted via the ChromaGuard backend API.',
      metric: `${records.length} Stored`,
      icon: FolderKanban,
      accent: 'bg-blue-50 text-blue-700 border-blue-100',
    },
    {
      title: 'Simulated Image Pipeline',
      description:
        'Demonstrates file intake, preview rendering, and workflow status transitions without diagnostic claims.',
      metric: 'Prototype Ready',
      icon: Cpu,
      accent: 'bg-purple-50 text-purple-700 border-purple-100',
    },
    {
      title: 'SHA-256 Record Comparison',
      description:
        'Generates a deterministic SHA-256 digest on the backend to compare demonstration record snapshots.',
      metric: `${verifiedCount} Checked`,
      icon: ShieldCheck,
      accent: 'bg-indigo-50 text-indigo-700 border-indigo-100',
    },
  ];

  return (
    <div className="space-y-8">
      <section className="rounded-2xl bg-gradient-to-br from-[#0B1D3A] via-blue-900 to-purple-800 text-white p-6 sm:p-8 shadow-sm">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold bg-white/15 text-blue-100 border border-white/15">
              Medical Technology UI Prototype
            </span>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
              Welcome to ChromaGuard
            </h1>
            <p className="text-sm sm:text-base text-blue-100/90 leading-relaxed">
              Manage sample demonstration examinations, preview uploaded imagery, generate
              demonstration reports, and verify record hashes using browser cryptography.
            </p>
          </div>

          <div className="shrink-0">
            <button
              type="button"
              onClick={onNewExamination}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-white text-[#0B1D3A] font-semibold text-sm shadow-md hover:bg-blue-50 transition"
            >
              <PlusCircle className="h-4 w-4 text-purple-600" />
              <span>New Examination</span>
            </button>
          </div>
        </div>
      </section>

      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-slate-900">System Overview</h2>
          <span className="text-xs font-medium text-slate-500">
            Total Demonstration Records:{' '}
            <strong className="text-slate-900">{records.length}</strong>
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {overviewCards.map(({ title, description, metric, icon: Icon, accent }) => (
            <div
              key={title}
              className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col justify-between space-y-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div
                  className={`h-11 w-11 rounded-xl border flex items-center justify-center ${accent}`}
                >
                  <Icon className="h-5 w-5" />
                </div>
                <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-slate-100 text-slate-700">
                  {metric}
                </span>
              </div>
              <div>
                <h3 className="text-base font-semibold text-slate-900">{title}</h3>
                <p className="mt-1 text-xs text-slate-600 leading-relaxed">{description}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">Recent Examinations</h2>
            <p className="text-xs text-slate-500">
              Sample demonstration records only — select a record to inspect its demonstration report.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('record-history')}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-purple-700 hover:text-purple-800"
          >
            <span>View All History</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>

        {loading && recentRecords.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            Loading demonstration records from backend...
          </div>
        ) : recentRecords.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            No demonstration records yet. Click <strong>New Examination</strong> to begin.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {recentRecords.map((rec) => (
              <div
                key={rec.recordId}
                className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/80 transition"
              >
                <div className="flex items-center gap-3.5">
                  <div className="h-10 w-10 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center shrink-0">
                    <FileCheck2 className="h-5 w-5" />
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-sm text-slate-900">
                        {rec.sampleId}
                      </span>
                      <span className="text-xs px-2 py-0.5 rounded-full bg-purple-50 text-purple-700 font-medium">
                        Demo Record
                      </span>
                    </div>
                    <div className="flex items-center gap-2 text-xs text-slate-500 mt-0.5">
                      <span>{rec.recordId}</span>
                      <span>•</span>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        {new Date(rec.createdAt).toLocaleString()}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <span className="text-xs font-medium px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700">
                    {rec.workflowStatus}
                  </span>
                  <button
                    type="button"
                    onClick={() => onSelectRecord(rec)}
                    className="px-3 py-1.5 rounded-lg border border-blue-200 text-blue-700 text-xs font-semibold hover:bg-blue-50 transition"
                  >
                    View Report
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
