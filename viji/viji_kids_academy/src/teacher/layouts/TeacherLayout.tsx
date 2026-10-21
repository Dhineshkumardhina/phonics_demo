import React, { useState } from 'react';
import { Outlet, Link, useLocation } from 'react-router-dom';
import { 
  LayoutDashboard, Users, GraduationCap, 
  Calendar, Video, Bell, Menu, X, LogOut,
  FolderOpen, UserCheck, UserPlus, Clock
} from 'lucide-react';
import { useAuth } from '../../app/providers';
import { NotificationDropdown } from '../../components/notifications/NotificationDropdown';

interface NavigationItem {
  name: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
}

interface NavigationGroup {
  title: string;
  items: NavigationItem[];
}

const navigationGroups: NavigationGroup[] = [
  {
    title: 'Overview',
    items: [
      { name: 'Dashboard', href: '/teacher/dashboard', icon: LayoutDashboard },
    ],
  },
  {
    title: 'Registrations & Inquiries',
    items: [
      { name: 'Course Registrations', href: '/teacher/phonics?tab=ADMISSIONS', icon: UserCheck },
      { name: 'Demo Bookings', href: '/teacher/phonics?tab=DEMO_REQUESTS', icon: Calendar },
    ],
  },
  {
    title: 'Academics & Training',
    items: [
      { name: 'Classes & Live Sessions', href: '/teacher/classes', icon: Video },
      { name: 'Class Timings & Slots', href: '/teacher/phonics?tab=TIMINGS', icon: Clock },
      { name: 'Documents & Notes Hub', href: '/teacher/resources', icon: FolderOpen },
      { name: 'Masterclass Training', href: '/teacher/phonics-masterclass', icon: GraduationCap },
    ],
  },
  {
    title: 'People & Roster',
    items: [
      { name: 'Students', href: '/teacher/students', icon: Users },
      { name: 'Parents', href: '/teacher/parents', icon: UserPlus },
      { name: 'Attendance', href: '/teacher/attendance', icon: Calendar },
    ],
  },
  {
    title: 'Operations',
    items: [
      { name: 'Notice Board', href: '/teacher/notices', icon: Bell },
    ],
  },
];

export const TeacherLayout: React.FC = () => {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const location = useLocation();
  const { user, logout } = useAuth();

  // Auto-close mobile drawer on route navigation
  React.useEffect(() => {
    setSidebarOpen(false);
  }, [location.pathname, location.search]);

  return (
    <div className="min-h-screen bg-slate-50 flex">
      {/* Mobile sidebar backdrop */}
      {sidebarOpen && (
        <div 
          className="fixed inset-0 z-40 bg-slate-900/60 backdrop-blur-sm lg:hidden transition-opacity"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <div className={`
        fixed inset-y-0 left-0 z-50 w-72 bg-brand-navy text-white transition-transform duration-300 ease-in-out lg:translate-x-0 lg:static lg:inset-0 flex flex-col shadow-2xl lg:shadow-none
        ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'}
      `}>
        {/* Brand Header */}
        <div className="flex items-center justify-between h-20 px-6 bg-slate-950/40 border-b border-white/10 shrink-0">
          <Link to="/" className="flex items-center gap-3 group">
            <img 
              src="/vka-logo.png" 
              alt="VIJIS Kids Academy" 
              className="h-10 w-auto object-contain bg-white/95 p-1.5 rounded-xl shadow-md transition-transform group-hover:scale-105" 
            />
            <div className="flex flex-col">
              <span className="text-sm font-black tracking-tight text-white leading-tight">VIJI PHONICS</span>
              <span className="text-[10px] font-bold text-brand-yellow uppercase tracking-widest">Educator Portal</span>
            </div>
          </Link>
          <button 
            className="lg:hidden p-2 rounded-xl text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close menu"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation items grouped */}
        <div className="flex-1 overflow-y-auto px-4 py-5 space-y-6 scrollbar-thin scrollbar-thumb-white/10">
          {navigationGroups.map((group) => (
            <div key={group.title} className="space-y-1">
              <p className="px-3 text-[11px] font-black uppercase tracking-wider text-slate-400/90 mb-2">
                {group.title}
              </p>
              {group.items.map((item) => {
                const isExact = (location.pathname + location.search) === item.href;
                const isPathMatch = item.href.includes('?') 
                  ? (location.pathname + location.search) === item.href
                  : location.pathname.startsWith(item.href);
                const isActive = isExact || (item.href !== '/teacher/dashboard' && isPathMatch);

                return (
                  <Link
                    key={item.name}
                    to={item.href}
                    className={`
                      group flex items-center px-3.5 py-2.5 text-xs font-bold rounded-xl transition-all duration-200
                      ${isActive 
                        ? 'bg-brand-yellow text-brand-navy shadow-md font-black translate-x-1' 
                        : 'text-slate-300 hover:bg-white/10 hover:text-white'
                      }
                    `}
                  >
                    <item.icon 
                      className={`flex-shrink-0 mr-3 h-4 w-4 transition-transform group-hover:scale-110 ${
                        isActive ? 'text-brand-navy' : 'text-slate-400 group-hover:text-brand-yellow'
                      }`} 
                    />
                    <span className="truncate">{item.name}</span>
                  </Link>
                );
              })}
            </div>
          ))}
        </div>

        {/* Sidebar Footer User Info */}
        <div className="p-4 bg-slate-950/50 border-t border-white/10 shrink-0">
          <div className="flex items-center gap-3 px-2 py-1.5">
            <div className="h-9 w-9 rounded-xl bg-brand-yellow/20 border border-brand-yellow/40 flex items-center justify-center text-brand-yellow font-black text-sm shrink-0">
              {user?.name?.charAt(0) || 'T'}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-bold text-white truncate">{user?.name || 'Educator'}</p>
              <p className="text-[10px] text-slate-400 truncate">{user?.email || 'viji@vijikidsacademy.com'}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Main content */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Top header */}
        <header className="flex items-center justify-between h-20 px-4 sm:px-6 lg:px-8 bg-white border-b border-slate-200 shadow-sm shrink-0 relative z-40">
          <div className="flex items-center gap-3">
            <button 
              className="lg:hidden p-2 text-slate-500 hover:text-slate-700 hover:bg-slate-100 rounded-xl transition-colors"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open menu"
            >
              <Menu className="w-6 h-6" />
            </button>
            <div className="hidden sm:block">
              <span className="text-xs font-bold text-brand-orange uppercase tracking-wider">Academic Lead &amp; Faculty</span>
              <h2 className="text-lg font-black text-slate-900 leading-tight">Faculty Management Console</h2>
            </div>
          </div>
          
          <div className="flex items-center gap-3 sm:gap-4">
            <NotificationDropdown />

            <div className="h-6 w-px bg-slate-200 hidden sm:block"></div>

            {/* Profile Dropdown */}
            <div className="flex items-center gap-3 pl-1">
              <div className="hidden md:flex flex-col items-end">
                <span className="text-xs font-bold text-slate-800 leading-tight">{user?.name}</span>
                <span className="text-[10px] font-semibold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full mt-0.5 border border-emerald-200">
                  Lead Trainer
                </span>
              </div>
              <div className="h-9 w-9 rounded-xl bg-brand-blue flex items-center justify-center text-white font-black text-xs shadow-sm ring-2 ring-brand-blue/20">
                {user?.name?.charAt(0) || 'T'}
              </div>
              <button 
                onClick={logout}
                className="p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-xl transition-colors cursor-pointer"
                title="Sign Out"
                aria-label="Sign out"
              >
                <LogOut className="h-5 w-5" />
              </button>
            </div>
          </div>
        </header>

        {/* Main content area */}
        <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8 bg-slate-50/70">
          <div className="max-w-7xl mx-auto space-y-6">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
};
