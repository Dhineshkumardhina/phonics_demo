import React, { useState } from 'react';
import { Outlet, Link, useLocation } from 'react-router-dom';
import { 
  LayoutDashboard, Users, BookOpen, 
  Calendar, CreditCard, Video, Bell, 
  ShieldCheck, Settings, Menu, X, LogOut,
  FolderOpen, UserCheck, UserPlus, Clock, Upload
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
      { name: 'Dashboard', href: '/admin/dashboard', icon: LayoutDashboard },
    ],
  },
  {
    title: 'Registrations & Inquiries',
    items: [
      { name: 'Course Registrations', href: '/admin/phonics?tab=ADMISSIONS', icon: UserCheck },
      { name: 'Demo Bookings', href: '/admin/phonics?tab=DEMO_REQUESTS', icon: Calendar },
    ],
  },
  {
    title: 'Academics & Training',
    items: [
      { name: 'Phonics Management', href: '/admin/phonics?tab=COURSES', icon: BookOpen },
      { name: 'Class Timings & Slots', href: '/admin/phonics?tab=TIMINGS', icon: Clock },
      { name: 'Document Upload & Hub', href: '/admin/resources', icon: FolderOpen },
      { name: 'Upload Document', href: '/admin/resources?upload=true', icon: Upload },
      { name: 'Classes & Live Sessions', href: '/admin/classes', icon: Video },
    ],
  },
  {
    title: 'People & Roster',
    items: [
      { name: 'Students', href: '/admin/students', icon: Users },
      { name: 'Parents', href: '/admin/parents', icon: UserPlus },
      { name: 'Teachers', href: '/admin/teachers', icon: UserCheck },
    ],
  },
  {
    title: 'Operations',
    items: [
      { name: 'Fees & Payments', href: '/admin/fees', icon: CreditCard },
      { name: 'Notice Board', href: '/admin/notices', icon: Bell },
    ],
  },
  {
    title: 'System & Security',
    items: [
      { name: 'Audit Logs', href: '/admin/audit-logs', icon: ShieldCheck },
      { name: 'Settings', href: '/admin/settings', icon: Settings },
    ],
  },
];

export const AdminLayout: React.FC = () => {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const location = useLocation();
  const { user, logout } = useAuth();

  // Auto-close mobile drawer on route navigation
  React.useEffect(() => {
    setSidebarOpen(false);
  }, [location.pathname, location.search]);

  const isItemActive = (href: string) => {
    if (href === '/admin/resources?upload=true') {
      return location.pathname === '/admin/resources' && location.search.includes('upload=true');
    }
    if (href === '/admin/resources') {
      return location.pathname === '/admin/resources' && !location.search.includes('upload=true');
    }
    if (href === '/admin/phonics?tab=COURSES') {
      return location.pathname === '/admin/phonics' && (!location.search || location.search.includes('tab=COURSES'));
    }
    if (href.includes('?')) {
      const [path, query] = href.split('?');
      return location.pathname === path && location.search.includes(query);
    }
    if (href === '/admin/dashboard' || href === '/admin') {
      return location.pathname === '/admin' || location.pathname === '/admin/dashboard';
    }
    if (href === '/admin/phonics') {
      return location.pathname === '/admin/phonics' && !location.search.includes('tab=ADMISSIONS') && !location.search.includes('tab=DEMO_REQUESTS');
    }
    return location.pathname === href || location.pathname.startsWith(`${href}/`);
  };

  const getActiveTitle = () => {
    for (const group of navigationGroups) {
      for (const item of group.items) {
        if (isItemActive(item.href)) {
          return item.name;
        }
      }
    }
    return 'Dashboard';
  };

  return (
    <div className="h-screen bg-slate-50 flex overflow-hidden">
      {/* Mobile sidebar backdrop */}
      {sidebarOpen && (
        <div 
          className="fixed inset-0 z-40 bg-slate-900/50 backdrop-blur-xs md:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar Navigation */}
      <aside className={`
        fixed inset-y-0 left-0 z-50 w-64 bg-brand-navy text-white flex flex-col shrink-0
        transition-transform duration-300 ease-in-out
        md:relative md:inset-auto md:translate-x-0 md:z-auto md:h-full
        ${sidebarOpen ? 'translate-x-0 shadow-2xl' : '-translate-x-full md:translate-x-0'}
      `}>
        {/* Logo Banner */}
        <div className="flex items-center justify-between h-16 px-5 border-b border-white/10 shrink-0">
          <Link to="/admin/dashboard" className="flex items-center cursor-pointer">
            <img src="/vka-logo.png" alt="VIJIS Kids Academy" className="h-11 w-auto object-contain bg-white px-2 py-1 rounded-xl shadow-xs" />
          </Link>
          <button 
            className="md:hidden text-slate-300 hover:text-white p-1 rounded-lg hover:bg-white/10 cursor-pointer" 
            onClick={() => setSidebarOpen(false)}
            aria-label="Close navigation sidebar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Navigation Groups */}
        <div className="flex-1 overflow-y-auto pb-4 px-3">
          <nav className="mt-4 space-y-5">
            {navigationGroups.map((group) => (
              <div key={group.title} className="space-y-0.5">
                <p className="px-3 text-[10px] font-black uppercase tracking-wider text-slate-400/70 mb-1.5 select-none">
                  {group.title}
                </p>
                {group.items.map((item) => {
                  const isActive = isItemActive(item.href);
                  return (
                    <Link
                      key={item.name}
                      to={item.href}
                      onClick={() => setSidebarOpen(false)}
                      className={`
                        group flex items-center gap-2.5 px-3 py-2 text-xs font-semibold rounded-xl transition-all cursor-pointer
                        ${isActive 
                          ? 'bg-white/12 text-white font-bold ring-1 ring-white/15 border-l-[3px] border-amber-400 shadow-xs pl-[9px]' 
                          : 'text-slate-300 hover:bg-white/5 hover:text-white border-l-[3px] border-transparent pl-[9px]'
                        }
                      `}
                    >
                      <item.icon 
                        className={`shrink-0 h-4 w-4 ${isActive ? 'text-amber-400' : 'text-slate-400 group-hover:text-slate-200'}`} 
                      />
                      <span className="truncate leading-none">{item.name}</span>
                    </Link>
                  );
                })}
              </div>
            ))}
          </nav>
        </div>

        {/* Sidebar Footer */}
        <div className="shrink-0 px-4 py-3 border-t border-white/10">
          <p className="text-[10px] text-slate-500 font-semibold text-center tracking-wide select-none">
            Viji Kids Academy · Admin v1.0
          </p>
        </div>
      </aside>

      {/* Main Content Viewport */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Top Header */}
        <header className="flex items-center justify-between h-16 px-4 sm:px-6 lg:px-8 bg-white border-b border-slate-200 shadow-xs shrink-0 relative z-40">
          <div className="flex items-center gap-3">
            <button 
              className="md:hidden text-slate-600 hover:text-slate-900 cursor-pointer p-2 rounded-lg hover:bg-slate-100 transition-colors"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open navigation menu"
            >
              <Menu className="w-6 h-6" />
            </button>
            <div className="hidden sm:flex items-center gap-2 text-xs font-medium text-slate-400">
              <Link to="/admin/dashboard" className="hover:text-slate-700 transition-colors cursor-pointer">
                Admin Portal
              </Link>
              <span>/</span>
              <span className="font-bold text-slate-800">{getActiveTitle()}</span>
            </div>
          </div>
          
          <div className="flex items-center gap-3">
            <Link
              to="/admin/resources?upload=true"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-brand-yellow hover:bg-yellow-400 text-brand-navy font-black text-xs shadow-xs transition-all cursor-pointer"
              title="Upload New Document or Worksheet"
            >
              <Upload className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Upload Document</span>
            </Link>

            <NotificationDropdown />

            {/* Profile badge & logout */}
            <div className="flex items-center gap-3 pl-3 border-l border-slate-200">
              <div className="hidden md:flex flex-col items-end">
                <span className="text-xs font-extrabold text-slate-800">{user?.name}</span>
                <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider">{user?.role}</span>
              </div>
              <div className="h-9 w-9 rounded-xl bg-brand-navy flex items-center justify-center text-white text-xs font-black shadow-xs shrink-0">
                {user?.name?.charAt(0) || 'A'}
              </div>
              <button 
                onClick={logout}
                className="px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-rose-50 hover:text-rose-700 text-slate-600 border border-slate-200 text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer"
                title="Sign out of Admin Portal"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Logout</span>
              </button>
            </div>
          </div>
        </header>

        {/* Content Body — only this scrolls */}
        <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
};
