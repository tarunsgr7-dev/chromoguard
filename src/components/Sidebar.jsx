import {
  LayoutDashboard,
  Upload,
  Cpu,
  FileText,
  History,
  ShieldCheck,
  X,
  FlaskConical,
} from 'lucide-react';

export const NAV_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'new-examination', label: 'New Examination', icon: Upload },
  { id: 'analysis', label: 'Analysis', icon: Cpu },
  { id: 'reports', label: 'Reports', icon: FileText },
  { id: 'record-history', label: 'Record History', icon: History },
  { id: 'integrity-verification', label: 'Integrity Verification', icon: ShieldCheck },
];

export default function Sidebar({
  activeView,
  onNavigate,
  mobileOpen,
  onCloseMobile,
}) {
  const handleSelect = (id) => {
    onNavigate(id);
    if (onCloseMobile) onCloseMobile();
  };

  return (
    <>
      {mobileOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-950/50 backdrop-blur-sm lg:hidden"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-40 w-72 bg-[#0B1D3A] text-white flex flex-col justify-between transition-transform duration-200 ease-in-out lg:static lg:translate-x-0 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div>
          <div className="flex items-center justify-between px-6 py-5 border-b border-white/10">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center shadow-lg shadow-purple-950/40">
                <FlaskConical className="h-5 w-5 text-white" />
              </div>
              <div>
                <span className="block text-lg font-bold tracking-tight text-white">
                  ChromaGuard
                </span>
                <span className="block text-[11px] font-medium uppercase tracking-wider text-blue-200/80">
                  Demo Prototype
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={onCloseMobile}
              className="lg:hidden p-1.5 rounded-lg text-blue-200 hover:bg-white/10 hover:text-white"
              aria-label="Close navigation"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <nav className="px-4 py-6 space-y-1.5" aria-label="Primary Navigation">
            {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
              const isActive = activeView === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => handleSelect(id)}
                  className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-all text-left ${
                    isActive
                      ? 'bg-gradient-to-r from-blue-600 to-purple-600 text-white shadow-md shadow-blue-950/40'
                      : 'text-slate-300 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <Icon
                    className={`h-4 w-4 shrink-0 ${
                      isActive ? 'text-white' : 'text-blue-300'
                    }`}
                  />
                  <span>{label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="p-4 m-4 rounded-xl bg-white/5 border border-white/10">
          <p className="text-xs font-semibold text-purple-300 uppercase tracking-wider">
            Prototype Notice
          </p>
          <p className="mt-1 text-xs text-slate-300 leading-relaxed">
            Demonstration workflow only. Outputs are simulated and not medically validated.
          </p>
        </div>
      </aside>
    </>
  );
}
