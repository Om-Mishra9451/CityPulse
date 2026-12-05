import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Activity,
  AlertOctagon,
  AlertTriangle,
  Ambulance,
  Award,
  BarChart3,
  Bell,
  Building2,
  ClipboardList,
  CloudRain,
  CopyCheck,
  FileText,
  GitCommitHorizontal,
  Landmark,
  LayoutDashboard,
  ListChecks,
  LogOut,
  MapPin,
  Menu,
  Newspaper,
  PhoneCall,
  PlusCircle,
  Radio,
  Search,
  Shield,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  Wrench,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export const Layout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, unreadNotifications, latestHazardAlert, dismissHazardAlert, globalSearch, setGlobalSearch, logout } =
    useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const primaryNav = [
    { to: '/', label: 'Overview', icon: LayoutDashboard },
    { to: '/emergency', label: 'Emergency 112 & Help', icon: Ambulance, emergency: true },
    { to: '/blackspots', label: 'Accident Black Spots', icon: AlertOctagon },
    { to: '/hazards', label: 'Live Road Hazards', icon: Radio },
    { to: '/potholes', label: 'Pothole Monitoring Map', icon: MapPin },
    { to: '/map', label: 'Lucknow Safety Map', icon: Activity },
    { to: '/report', label: 'Report Hazard / Problem', icon: PlusCircle },
    { to: '/issues', label: 'Road Issues', icon: ListChecks },
    { to: '/accidents', label: 'Accident News & Reports', icon: AlertTriangle },
    { to: '/news', label: 'News & Updates', icon: Newspaper },
    { to: '/repairs', label: 'Repair Tracking', icon: GitCommitHorizontal },
    { to: '/analytics', label: 'Safety Analytics', icon: BarChart3 },
    { to: '/weather-safety', label: 'Weather & Road Safety', icon: CloudRain },
    { to: '/reportguard', label: 'AI ReportGuard', icon: ShieldCheck },
    { to: '/duplicates', label: 'Duplicate Detection', icon: CopyCheck },
    { to: '/trust-score', label: 'Civic Trust Score', icon: Award },
    { to: '/accountability', label: 'Accountability & Escalation', icon: ShieldAlert },
    { to: '/government-portals', label: 'Government Road Portals', icon: Landmark },
    { to: '/my-reports', label: 'My Complaints', icon: FileText },
  ];

  const opsNav = [
    { to: '/citizen', label: 'Citizen Hub', icon: UserCheck, show: user?.role === 'CITIZEN' },
    {
      to: '/authority',
      label: 'Authority Desk',
      icon: ClipboardList,
      show: user?.role === 'MUNICIPAL_AUTHORITY' || user?.role === 'SUPER_ADMIN',
    },
    {
      to: '/departments',
      label: 'Departments',
      icon: Building2,
      show: user?.role === 'MUNICIPAL_AUTHORITY' || user?.role === 'SUPER_ADMIN',
    },
    { to: '/worker', label: 'Field Tasks', icon: Wrench, show: user?.role === 'FIELD_WORKER' },
    { to: '/admin', label: 'Super Admin', icon: Shield, show: user?.role === 'SUPER_ADMIN' },
  ].filter((item) => item.show);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (location.pathname !== '/map' && location.pathname !== '/issues' && location.pathname !== '/hazards') {
      navigate('/map');
    }
  };

  const renderNavLinks = (onNavigate?: () => void) => (
    <div className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
      <div className="space-y-1">
        <div className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
          Lucknow Road Safety
        </div>
        {primaryNav.map((item) => {
          const Icon = item.icon;
          const active = location.pathname === item.to;
          return (
            <Link
              key={item.to}
              to={item.to}
              onClick={onNavigate}
              className={`flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm font-medium transition-colors ${
                active
                  ? item.emergency
                    ? 'bg-red-50 text-red-700 font-semibold'
                    : 'bg-blue-50 text-blue-700 font-semibold'
                  : item.emergency
                  ? 'text-red-700 hover:bg-red-50/70'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <Icon
                className={`w-4 h-4 shrink-0 ${
                  item.emergency ? 'text-red-600' : active ? 'text-blue-600' : 'text-slate-400'
                }`}
              />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </div>

      {opsNav.length > 0 && (
        <div className="space-y-1 pt-2 border-t border-slate-100">
          <div className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Operations
          </div>
          {opsNav.map((item) => {
            const Icon = item.icon;
            const active = location.pathname === item.to;
            return (
              <Link
                key={item.to}
                to={item.to}
                onClick={onNavigate}
                className={`flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm font-medium transition-colors ${
                  active
                    ? 'bg-blue-50 text-blue-700 font-semibold'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-blue-600' : 'text-slate-400'}`} />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col w-64 shrink-0 bg-white border-r border-slate-200 sticky top-0 h-screen">
        <div className="h-16 px-5 flex items-center gap-2.5 border-b border-slate-200">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-blue-600 flex items-center justify-center text-white shadow-sm">
              <Activity className="w-5 h-5" />
            </div>
            <div>
              <div className="text-base font-bold tracking-tight text-slate-900 leading-none">CityPulse</div>
              <div className="text-[11px] font-medium text-slate-500 mt-0.5">Lucknow Road Safety</div>
            </div>
          </Link>
        </div>

        {renderNavLinks()}

        <div className="p-3 border-t border-slate-200">
          <a
            href="tel:112"
            className="w-full py-2.5 px-3 rounded-xl bg-red-600 text-white text-xs font-bold hover:bg-red-700 flex items-center justify-center gap-1.5 shadow-sm"
          >
            <PhoneCall className="w-3.5 h-3.5" />
            Emergency Helpline: 112
          </a>
        </div>
      </aside>

      {/* Mobile Sidebar Drawer */}
      {sidebarOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div className="fixed inset-0 bg-slate-900/40" onClick={() => setSidebarOpen(false)} />
          <aside className="relative w-72 max-w-[85vw] bg-white h-full flex flex-col shadow-xl">
            <div className="h-16 px-4 flex items-center justify-between border-b border-slate-200">
              <Link to="/" onClick={() => setSidebarOpen(false)} className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-blue-600 flex items-center justify-center text-white">
                  <Activity className="w-4 h-4" />
                </div>
                <span className="font-bold text-slate-900">Lucknow Road Safety</span>
              </Link>
              <button
                type="button"
                onClick={() => setSidebarOpen(false)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {renderNavLinks(() => setSidebarOpen(false))}
          </aside>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Navigation Bar */}
        <header className="sticky top-0 z-40 h-16 bg-white/95 backdrop-blur border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 flex-1 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-100"
              aria-label="Open navigation"
            >
              <Menu className="w-5 h-5" />
            </button>

            <form onSubmit={handleSearchSubmit} className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={globalSearch}
                onChange={(e) => setGlobalSearch(e.target.value)}
                placeholder="Search Lucknow locality, road, or tracking ID..."
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-blue-500 focus:outline-none text-sm text-slate-900"
              />
            </form>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <a
              href="tel:112"
              className="px-2.5 py-1.5 rounded-xl bg-red-600 text-white text-xs font-bold hover:bg-red-700 inline-flex items-center gap-1"
              title="Call India Emergency Helpline 112"
            >
              <PhoneCall className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">SOS</span> 112
            </a>

            <div className="hidden md:flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-800">
              <MapPin className="w-3.5 h-3.5 text-blue-600" />
              Lucknow, UP
            </div>

            {user ? (
              <>
                <Link
                  to="/profile"
                  className="relative p-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-100 transition-colors"
                  title="Notifications"
                >
                  <Bell className="w-4 h-4" />
                  {unreadNotifications > 0 && (
                    <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-red-600 text-white text-[10px] font-bold flex items-center justify-center">
                      {unreadNotifications}
                    </span>
                  )}
                </Link>
                <Link
                  to="/profile"
                  className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200/70 transition-colors"
                >
                  <UserCheck className="w-4 h-4 text-blue-600" />
                  <div className="text-left leading-tight">
                    <div className="text-xs font-semibold text-slate-900 max-w-[120px] truncate">{user.fullName}</div>
                    <div className="text-[10px] font-medium text-slate-500">{user.role.replace('_', ' ')}</div>
                  </div>
                </Link>
                <button
                  type="button"
                  onClick={() => {
                    logout();
                    navigate('/auth');
                  }}
                  className="p-2 rounded-xl text-slate-500 hover:text-red-600 hover:bg-red-50 transition-colors"
                  title="Sign out"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </>
            ) : (
              <Link
                to="/auth"
                className="px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold text-slate-700 border border-slate-200 hover:bg-slate-100"
              >
                Sign In
              </Link>
            )}
          </div>
        </header>

        {/* Live Real-Time Serious Hazard Alert Banner */}
        {latestHazardAlert && (
          <div className="bg-orange-600 text-white px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 font-medium">
              <Radio className="w-4 h-4 shrink-0 animate-pulse" />
              <span>
                <strong>Live Lucknow Hazard Alert ({latestHazardAlert.severity}):</strong> {latestHazardAlert.title} —{' '}
                {latestHazardAlert.locality}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <Link
                to={`/issues/${latestHazardAlert.issueId}`}
                onClick={dismissHazardAlert}
                className="px-2.5 py-1 rounded-lg bg-white text-orange-700 font-bold"
              >
                View Hazard
              </Link>
              <button type="button" onClick={dismissHazardAlert} className="p-1 hover:bg-white/15 rounded">
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        <main className="flex-1 p-4 sm:p-6 pb-20 lg:pb-8 max-w-[1440px] w-full mx-auto">{children}</main>
      </div>
    </div>
  );
};
