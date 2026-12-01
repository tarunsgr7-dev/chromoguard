import { useEffect, useState } from 'react';
import { Menu, FlaskConical } from 'lucide-react';
import Sidebar, { NAV_ITEMS } from './components/Sidebar.jsx';
import Dashboard from './components/Dashboard.jsx';
import UploadExamination from './components/UploadExamination.jsx';
import DemoAnalysis from './components/DemoAnalysis.jsx';
import DemoReport from './components/DemoReport.jsx';
import RecordHistory from './components/RecordHistory.jsx';
import IntegrityVerification from './components/IntegrityVerification.jsx';
import {
  computeRecordSha256,
  createSeedDemoRecords,
  loadDemoRecords,
  saveDemoRecords,
} from './utils/cryptoRecords.js';

export default function App() {
  const [activeView, setActiveView] = useState('dashboard');
  const [mobileOpen, setMobileOpen] = useState(false);

  const [records, setRecords] = useState([]);
  const [selectedRecordId, setSelectedRecordId] = useState('');
  const [currentExam, setCurrentExam] = useState({
    sampleId: '',
    imageFile: null,
    imagePreviewUrl: '',
  });

  useEffect(() => {
    let mounted = true;

    async function initRecords() {
      const existing = loadDemoRecords();
      if (existing && existing.length > 0) {
        if (!mounted) return;
        setRecords(existing);
        setSelectedRecordId(existing[0].recordId);
        return;
      }

      const seeded = await createSeedDemoRecords();
      if (!mounted) return;
      saveDemoRecords(seeded);
      setRecords(seeded);
      if (seeded[0]) {
        setSelectedRecordId(seeded[0].recordId);
      }
    }

    initRecords();
    return () => {
      mounted = false;
    };
  }, []);

  const selectedRecord =
    records.find((r) => r.recordId === selectedRecordId) || records[0] || null;

  const handleUploadContinue = ({ sampleId, imageFile, imagePreviewUrl }) => {
    setCurrentExam({ sampleId, imageFile, imagePreviewUrl });
    setActiveView('analysis');
  };

  const handleViewReportFromAnalysis = async ({
    sampleId,
    workflowStatus,
    imagePreviewUrl,
  }) => {
    const newRecordBase = {
      recordId: `DEMO-REC-${Date.now().toString().slice(-6)}`,
      sampleId,
      createdAt: new Date().toISOString(),
      workflowStatus: workflowStatus || 'Demonstration Workflow Completed',
      verificationStatus: 'Pending Verification',
      isDemonstrationRecord: true,
      imagePreviewUrl: imagePreviewUrl || null,
    };

    const hashResult = await computeRecordSha256(newRecordBase);
    const fullRecord = {
      ...newRecordBase,
      originalHash: hashResult.hash,
      cryptoSupported: hashResult.supported,
    };

    const updated = [fullRecord, ...records];
    setRecords(updated);
    saveDemoRecords(updated);
    setSelectedRecordId(fullRecord.recordId);
    setActiveView('reports');
  };

  const handleSelectRecordForReport = (record) => {
    if (!record) return;
    setSelectedRecordId(record.recordId);
    setActiveView('reports');
  };

  const handleSelectRecordForVerification = (record) => {
    if (!record) return;
    setSelectedRecordId(record.recordId);
    setActiveView('integrity-verification');
  };

  const handleRecordVerified = (recordId, verificationStatus) => {
    setRecords((prev) => {
      const updated = prev.map((rec) =>
        rec.recordId === recordId ? { ...rec, verificationStatus } : rec
      );
      saveDemoRecords(updated);
      return updated;
    });
  };

  const currentNavItem = NAV_ITEMS.find((item) => item.id === activeView);

  const renderActiveView = () => {
    switch (activeView) {
      case 'dashboard':
        return (
          <Dashboard
            records={records}
            onNewExamination={() => setActiveView('new-examination')}
            onNavigate={setActiveView}
            onSelectRecord={handleSelectRecordForReport}
          />
        );
      case 'new-examination':
        return (
          <UploadExamination
            onContinue={handleUploadContinue}
            onBack={() => setActiveView('dashboard')}
          />
        );
      case 'analysis':
        return (
          <DemoAnalysis
            sampleId={currentExam.sampleId}
            imagePreviewUrl={currentExam.imagePreviewUrl}
            onViewReport={handleViewReportFromAnalysis}
            onBack={() => setActiveView('new-examination')}
          />
        );
      case 'reports':
        return (
          <DemoReport
            record={selectedRecord}
            onVerifyRecord={handleSelectRecordForVerification}
            onBackToHistory={() => setActiveView('record-history')}
          />
        );
      case 'record-history':
        return (
          <RecordHistory
            records={records}
            selectedRecordId={selectedRecordId}
            onSelectRecord={(rec) => setSelectedRecordId(rec.recordId)}
            onOpenReport={handleSelectRecordForReport}
            onOpenVerification={handleSelectRecordForVerification}
          />
        );
      case 'integrity-verification':
        return (
          <IntegrityVerification
            records={records}
            selectedRecord={selectedRecord}
            onSelectRecord={(rec) => setSelectedRecordId(rec.recordId)}
            onRecordVerified={handleRecordVerified}
          />
        );
      default:
        return null;
    }
  };

  return (
    <div className="min-h-screen bg-white text-slate-900 flex">
      <Sidebar
        activeView={activeView}
        onNavigate={setActiveView}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />

      <div className="flex-1 flex flex-col min-w-0 bg-slate-50/50">
        <header className="sticky top-0 z-20 bg-white/95 backdrop-blur-sm border-b border-slate-200 px-4 sm:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-100"
              aria-label="Open navigation"
            >
              <Menu className="h-5 w-5" />
            </button>

            <div className="flex items-center gap-2 lg:hidden">
              <FlaskConical className="h-5 w-5 text-purple-700" />
              <span className="font-bold text-[#0B1D3A]">ChromaGuard</span>
            </div>

            <span className="hidden lg:inline-block text-sm font-semibold text-[#0B1D3A]">
              {currentNavItem?.label || 'Dashboard'}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold bg-purple-50 text-purple-700 border border-purple-200">
              Prototype / Demonstration Mode
            </span>
          </div>
        </header>

        <main className="flex-1 px-4 sm:px-8 py-6 sm:py-8">
          <div className="max-w-6xl mx-auto">{renderActiveView()}</div>
        </main>
      </div>
    </div>
  );
}
