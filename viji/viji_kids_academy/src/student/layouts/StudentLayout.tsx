import React, { useState } from 'react';
import { Outlet, Link, useLocation } from 'react-router-dom';
import { 
  BookOpen, Calendar, CheckSquare, Bell, User, 
  Menu, X, LogOut, FileText, Video, FolderOpen
} from 'lucide-react';
import { useAuth } from '../../app/providers';
import { NotificationDropdown } from '../../components/notifications/NotificationDropdown';

const navigation = [
  { name: 'My Dashboard', href: '/student', icon: BookOpen },
  { name: 'Documents', href: '/student/documents', icon: FolderOpen },
  { name: 'Schedule', href: '/student/schedule', icon: Calendar },
  { name: 'Meetings', href: '/student/meetings', icon: Video },
  { name: 'Assignments', href: '/student/assignments', icon: FileText },
  { name: 'Attendance', href: '/student/attendance', icon: CheckSquare },
  { name: 'Notices', href: '/student/notices', icon: Bell },
  { name: 'My Profile', href: '/student/profile', icon: User },
];

export const StudentLayout: React.FC = () => {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const location = useLocation();
  const { user, logout } = useAuth();

  const displayName = user?.name || 'Phonics Learner';
  const firstInitial = displayName.charAt(0).toUpperCase();
  const firstName = displayName.split(' ')[0];

  return (
    <div className="min-h-screen bg-[#f8f9fa] flex flex-col md:flex-row">
      {/* Mobile Header */}
      <header className="md:hidden flex items-center justify-between h-16 px-4 bg-white shadow-sm z-30 relative">
        <Link to="/" className="flex items-center">
          <img src="/vka-logo.png" alt="VIJIS Kids Academy" className="h-10 w-auto object-contain" />
        </Link>
        <div className="flex items-center gap-2">
          <NotificationDropdown />
          <button 
            onClick={() => setSidebarOpen(true)} 
            className="p-2 text-slate-600 hover:text-brand-navy rounded-xl hover:bg-slate-100 transition-colors"
            aria-label="Open menu"
          >
            <Menu className="w-6 h-6" />
          </button>
        </div>
      </header>

      {/* Sidebar Overlay (Mobile) */}
      {sidebarOpen && (
        <div className="fixed inset-0 bg-slate-900/50 z-40 md:hidden" onClick={() => setSidebarOpen(false)} />
      )}

      {/* Navigation Sidebar */}
      <div className={`
        fixed inset-y-0 left-0 z-50 w-64 bg-white border-r border-slate-200 transform transition-transform duration-300 ease-in-out flex flex-col
        md:relative md:translate-x-0
        ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'}
      `}>
        <div className="h-16 flex items-center justify-between px-6 border-b border-slate-100">
          <Link to="/" className="flex items-center">
            <img src="/vka-logo.png" alt="VIJIS Kids Academy" className="h-10 w-auto object-contain" />
          </Link>
          <button onClick={() => setSidebarOpen(false)} className="md:hidden p-2 text-slate-400 hover:text-slate-600">
            <X className="w-6 h-6" />
          </button>
        </div>

        <div className="p-6 pb-2">
          <div className="flex items-center gap-3 bg-brand-yellow/10 p-3 rounded-xl border border-brand-yellow/20">
            <div className="w-10 h-10 rounded-full bg-brand-yellow flex items-center justify-center text-brand-navy font-black shadow-sm shrink-0">
              {firstInitial}
            </div>
            <div className="overflow-hidden">
              <p className="text-sm font-bold text-brand-navy truncate">{displayName}</p>
              <p className="text-xs text-brand-blue font-bold truncate">
                {user?.role === 'PARENT' ? 'Guardian Account' : 'Student Learner'}
              </p>
            </div>
          </div>
        </div>

        <nav className="p-4 space-y-1 flex-1 overflow-y-auto">
          {navigation.map((item) => {
            const isActive = item.href === '/student'
              ? (location.pathname === '/student' || location.pathname === '/student/dashboard')
              : location.pathname.startsWith(item.href);

            return (
              <Link
                key={item.name}
                to={item.href}
                onClick={() => setSidebarOpen(false)}
                className={`
                  flex items-center px-4 py-3 text-sm font-bold rounded-xl transition-all
                  ${isActive 
                    ? 'bg-brand-navy text-brand-yellow shadow-md transform scale-[1.02]' 
                    : 'text-slate-600 hover:bg-slate-50 hover:text-brand-navy'
                  }
                `}
              >
                <item.icon className={`w-5 h-5 mr-3 shrink-0 ${isActive ? 'text-brand-yellow' : 'text-slate-400'}`} />
                {item.name}
              </Link>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-100">
          <button 
            onClick={logout}
            className="flex items-center w-full px-4 py-3 text-sm font-bold text-red-500 hover:bg-red-50 rounded-xl transition-colors"
          >
            <LogOut className="w-5 h-5 mr-3 shrink-0" />
            Sign Out
          </button>
        </div>
      </div>

      {/* Main Content Area */}
      <main className="flex-1 flex flex-col h-[calc(100vh-4rem)] md:h-screen overflow-hidden">
        {/* Desktop Header */}
        <header className="hidden md:flex h-16 bg-white/60 backdrop-blur-sm items-center justify-between px-8 border-b border-slate-100 relative z-40">
          <h2 className="text-lg font-bold text-slate-800">Welcome, {firstName}! 👋</h2>
          <NotificationDropdown />
        </header>
        
        {/* Scrollable Page Content */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8 relative">
          <div className="max-w-5xl mx-auto pb-20 md:pb-0">
             <Outlet />
          </div>
        </div>
      </main>
    </div>
  );
};
