import { useCallback, useEffect, useState } from 'react';
import { Menu, FlaskConical, LogOut, RefreshCw, AlertCircle, Loader2 } from 'lucide-react';
import Sidebar, { NAV_ITEMS } from './components/Sidebar.jsx';
import Dashboard from './components/Dashboard.jsx';
import UploadExamination from './components/UploadExamination.jsx';
import DemoAnalysis from './components/DemoAnalysis.jsx';
import DemoReport from './components/DemoReport.jsx';
import RecordHistory from './components/RecordHistory.jsx';
import IntegrityVerification from './components/IntegrityVerification.jsx';
import {
  clearAuthSession,
  fetchCurrentUser,
  getAuthToken,
  getExamination,
  getStoredUser,
  listExaminations,
  setAuthSession,
} from './utils/api.js';

export default function App() {
  const [activeView, setActiveView] = useState('dashboard');
  const [mobileOpen, setMobileOpen] = useState(false);

  const [authChecking, setAuthChecking] = useState(true);
  const [currentUser, setCurrentUser] = useState(() => getStoredUser());
  const [records, setRecords] = useState([]);
  const [loadingRecords, setLoadingRecords] = useState(false);
  const [apiError, setApiError] = useState('');

  const [selectedRecordId, setSelectedRecordId] = useState('');
  const [currentExam, setCurrentExam] = useState({
    recordId: '',
    sampleId: '',
    imagePreviewUrl: '',
  });

  const redirectToLogin = useCallback(() => {
    clearAuthSession();
    window.location.href = '/login.html';
  }, []);

  const loadBackendData = useCallback(async () => {
    const token = getAuthToken();
    if (!token) {
      redirectToLogin();
      return;
    }

    setLoadingRecords(true);
    setApiError('');

    try {
      const [user, fetchedRecords] = await Promise.all([
        fetchCurrentUser(),
        listExaminations(),
      ]);

      if (!user) {
        redirectToLogin();
        return;
      }

      setAuthSession(token, user);
      setCurrentUser(user);
      setRecords(fetchedRecords);
      setSelectedRecordId((prev) =>
        prev && fetchedRecords.some((r) => r.recordId === prev)
          ? prev
          : fetchedRecords[0]?.recordId || ''
      );
    } catch (err) {
      if (err?.status === 401) {
        redirectToLogin();
        return;
      }
      setApiError(err?.message || 'Failed to load data from the backend API.');
    } finally {
      setAuthChecking(false);
      setLoadingRecords(false);
    }
  }, [redirectToLogin]);

  useEffect(() => {
    loadBackendData();
  }, [loadBackendData]);

  const enrichRecordDetails = useCallback(
    async (recordId) => {
      if (!recordId) return;
      try {
        const detailed = await getExamination(recordId);
        if (!detailed) return;
        setRecords((prev) => {
          const exists = prev.some((r) => r.recordId === detailed.recordId);
          if (!exists) return [detailed, ...prev];
          return prev.map((r) =>
            r.recordId === detailed.recordId
              ? {
                  ...r,
                  ...detailed,
                  imageUrl: detailed.imageUrl || r.imageUrl || null,
                  imagePreviewUrl: detailed.imageUrl || r.imagePreviewUrl || null,
                }
              : r
          );
        });
      } catch (err) {
        if (err?.status === 401) {
          redirectToLogin();
        }
      }
    },
    [redirectToLogin]
  );

  const selectedRecord =
    records.find((r) => r.recordId === selectedRecordId) || records[0] || null;

  const handleUploadContinue = ({ record, imagePreviewUrl }) => {
    if (!record) return;
    const normalized = {
      ...record,
      imagePreviewUrl: record.imageUrl || imagePreviewUrl || null,
    };

    setRecords((prev) => [normalized, ...prev]);
    setSelectedRecordId(normalized.recordId);
    setCurrentExam({
      recordId: normalized.recordId,
      sampleId: normalized.sampleId,
      imagePreviewUrl: normalized.imagePreviewUrl || '',
    });
    setActiveView('analysis');
  };

  const handleAnalysisCompleted = (analysisResponse) => {
    if (!analysisResponse?.recordId) return;
    setRecords((prev) =>
      prev.map((rec) =>
        rec.recordId === analysisResponse.recordId
          ? {
              ...rec,
              workflowStatus: analysisResponse.workflowStatus,
              originalHash: analysisResponse.originalHash,
              latestAnalysis: analysisResponse.analysis || rec.latestAnalysis || null,
            }
          : rec
      )
    );
  };

  const handleViewReportFromAnalysis = ({ recordId }) => {
    if (recordId) {
      setSelectedRecordId(recordId);
      enrichRecordDetails(recordId);
    }
    setActiveView('reports');
  };

  const handleSelectRecordForReport = (record) => {
    if (!record) return;
    setSelectedRecordId(record.recordId);
    setActiveView('reports');
    enrichRecordDetails(record.recordId);
  };

  const handleSelectRecordForVerification = (record) => {
    if (!record) return;
    setSelectedRecordId(record.recordId);
    setActiveView('integrity-verification');
    enrichRecordDetails(record.recordId);
  };

  const handleRecordVerified = (recordId, verificationStatus) => {
    setRecords((prev) =>
      prev.map((rec) =>
        rec.recordId === recordId ? { ...rec, verificationStatus } : rec
      )
    );
  };

  const handleRecordTampered = (recordId, sampleId) => {
    setRecords((prev) =>
      prev.map((rec) => (rec.recordId === recordId ? { ...rec, sampleId } : rec))
    );
  };

  const currentNavItem = NAV_ITEMS.find((item) => item.id === activeView);

  if (authChecking) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="flex items-center gap-3 text-sm font-medium text-slate-700 bg-white px-5 py-3.5 rounded-xl border border-slate-200 shadow-sm">
          <Loader2 className="h-4 w-4 animate-spin text-purple-600" />
          <span>Connecting to ChromaGuard backend...</span>
        </div>
      </div>
    );
  }

  const renderActiveView = () => {
    switch (activeView) {
      case 'dashboard':
        return (
          <Dashboard
            records={records}
            loading={loadingRecords}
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
            recordId={currentExam.recordId}
            sampleId={currentExam.sampleId}
            imagePreviewUrl={currentExam.imagePreviewUrl}
            onAnalysisCompleted={handleAnalysisCompleted}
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
            onSelectRecord={(rec) => {
              setSelectedRecordId(rec.recordId);
              enrichRecordDetails(rec.recordId);
            }}
            onOpenReport={handleSelectRecordForReport}
            onOpenVerification={handleSelectRecordForVerification}
          />
        );
      case 'integrity-verification':
        return (
          <IntegrityVerification
            records={records}
            selectedRecord={selectedRecord}
            onSelectRecord={(rec) => {
              setSelectedRecordId(rec.recordId);
              enrichRecordDetails(rec.recordId);
            }}
            onRecordVerified={handleRecordVerified}
            onRecordTampered={handleRecordTampered}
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
        currentUser={currentUser}
        onSignOut={redirectToLogin}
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

          <div className="flex items-center gap-2.5">
            {currentUser?.email && (
              <span className="hidden sm:inline-block text-xs font-medium text-slate-600">
                {currentUser.email}
              </span>
            )}
            <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold bg-purple-50 text-purple-700 border border-purple-200">
              Prototype / Demonstration Mode
            </span>
            <button
              type="button"
              onClick={redirectToLogin}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-100 transition"
              title="Sign out"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Sign Out</span>
            </button>
          </div>
        </header>

        <main className="flex-1 px-4 sm:px-8 py-6 sm:py-8">
          <div className="max-w-6xl mx-auto space-y-6">
            {apiError && (
              <div
                role="alert"
                className="rounded-2xl border border-red-200 bg-red-50 px-5 py-4 flex flex-wrap items-center justify-between gap-3 text-sm text-red-800"
              >
                <div className="flex items-center gap-2.5">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>{apiError}</span>
                </div>
                <button
                  type="button"
                  onClick={loadBackendData}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-red-200 text-xs font-semibold text-red-700 hover:bg-red-100 transition"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  <span>Retry</span>
                </button>
              </div>
            )}

            {renderActiveView()}
          </div>
        </main>
      </div>
    </div>
  );
}
