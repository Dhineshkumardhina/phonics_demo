import React, { useState } from 'react';
import { Outlet, Link, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  Video,
  FileText,
  Calendar,
  CreditCard,
  LogOut,
  Menu,
  X,
  GraduationCap,
  MessageCircle,
  Bell
} from 'lucide-react';
import { useAuth } from '../../app/providers';
import { ParentProvider, useParent } from '../context/ParentContext';
import { ChildSwitcher } from '../components/ChildSwitcher';
import { NotificationDropdown } from '../../components/notifications/NotificationDropdown';

const parentNavigation = [
  { name: 'Dashboard', href: '/parent/dashboard', icon: LayoutDashboard },
  { name: 'Notice Board', href: '/parent/notices', icon: Bell },
  { name: 'Live Classes', href: '/parent/live-classes', icon: Video },
  { name: 'Homework & Practice', href: '/parent/assignments', icon: FileText },
  { name: 'Attendance', href: '/parent/attendance', icon: Calendar },
  { name: 'Tuition & Receipts', href: '/parent/payments', icon: CreditCard },
];

const ParentLayoutContent: React.FC = () => {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const location = useLocation();
  const { user, logout } = useAuth();
  const { children, activeChild } = useParent();

  return (
    <div className="min-h-screen bg-[#f8fafc] flex flex-col md:flex-row">
      {/* Mobile Topbar */}
      <header className="md:hidden flex items-center justify-between h-16 px-4 bg-white shadow-xs z-30 relative border-b border-slate-200">
        <Link to="/parent" className="flex items-center gap-2">
          <img src="/vka-logo.png" alt="VIJIS Kids Academy" className="h-9 w-auto object-contain" />
          <span className="text-xs font-bold text-brand-navy tracking-tight bg-slate-100 px-2 py-0.5 rounded-md">
            Parent Portal
          </span>
        </Link>
        <div className="flex items-center gap-2">
          {children.length > 1 && <ChildSwitcher compact />}
          <button
            onClick={() => setSidebarOpen(true)}
            className="p-2 text-slate-600 hover:text-brand-navy rounded-lg cursor-pointer"
          >
            <Menu className="w-6 h-6" />
          </button>
        </div>
      </header>

      {/* Mobile Backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs z-40 md:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`
          fixed inset-y-0 left-0 z-50 w-72 bg-white border-r border-slate-200 flex flex-col transform transition-transform duration-300 ease-in-out
          md:relative md:translate-x-0
          ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'}
        `}
      >
        {/* Brand / Logo */}
        <div className="h-18 flex items-center justify-between px-6 border-b border-slate-100">
          <Link to="/parent" className="flex items-center gap-2.5">
            <img src="/vka-logo.png" alt="VIJIS Kids Academy" className="h-10 w-auto object-contain" />
            <div>
              <p className="text-xs font-bold text-brand-navy leading-none">VIJI PHONICS ACADEMY</p>
              <span className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider">Parent Portal</span>
            </div>
          </Link>
          <button onClick={() => setSidebarOpen(false)} className="md:hidden p-1.5 text-slate-400 hover:text-slate-600">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Focused Child Card in Sidebar */}
        <div className="p-4 border-b border-slate-200/70 bg-slate-50/60">
          {activeChild ? (
            <div className="space-y-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 shrink-0 rounded-xl bg-brand-navy text-brand-yellow font-bold text-sm flex items-center justify-center shadow-xs">
                  {activeChild.name.charAt(0)}
                </div>
                <div className="overflow-hidden min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[10px] font-bold uppercase px-1.5 py-0.2 rounded bg-blue-50 text-brand-blue">
                      Student
                    </span>
                    <span className="text-[10px] font-mono text-slate-400 font-bold">
                      {activeChild.studentIdNumber}
                    </span>
                  </div>
                  <p className="text-sm font-bold text-slate-900 truncate mt-0.5">{activeChild.name}</p>
                  <p className="text-[11px] text-slate-500 truncate">{activeChild.gradeOrLevel || 'Phonics Level 1'}</p>
                </div>
              </div>

              {/* Direct WhatsApp Tutor Support */}
              <a
                href={`https://wa.me/918220853392?text=${encodeURIComponent(`Hello Teacher Viji, I am ${user?.name || 'Parent'}, parent of ${activeChild.name} (${activeChild.studentIdNumber}). I have a question regarding classes.`)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-xs font-semibold transition-colors"
              >
                <MessageCircle className="w-3.5 h-3.5 text-emerald-600" />
                <span>Contact Teacher (WhatsApp)</span>
              </a>

              {/* Switch Child only if parent has more than 1 child */}
              {children.length > 1 && (
                <div className="pt-2 border-t border-slate-200">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
                    Select Child
                  </span>
                  <ChildSwitcher />
                </div>
              )}
            </div>
          ) : (
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-brand-navy text-white font-bold flex items-center justify-center">
                {user?.name.charAt(0) || 'P'}
              </div>
              <div>
                <p className="text-sm font-bold text-slate-800">{user?.name || 'Parent'}</p>
                <p className="text-xs text-slate-400">Parent Portal</p>
              </div>
            </div>
          )}
        </div>

        {/* Navigation Menu */}
        <nav className="p-3 flex-1 overflow-y-auto space-y-1">
          {parentNavigation.map((item) => {
            const isActive =
              item.href === '/parent' || item.href === '/parent/dashboard'
                ? (location.pathname === '/parent' || location.pathname === '/parent/dashboard')
                : location.pathname.startsWith(item.href);

            return (
              <Link
                key={item.name}
                to={item.href}
                onClick={() => setSidebarOpen(false)}
                className={`
                  flex items-center px-3.5 py-2.5 text-sm font-medium rounded-xl transition-colors
                  ${
                    isActive
                      ? 'bg-brand-navy text-white font-bold shadow-xs'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }
                `}
              >
                <item.icon
                  className={`w-4.5 h-4.5 mr-3 transition-colors ${
                    isActive ? 'text-brand-yellow' : 'text-slate-400'
                  }`}
                />
                {item.name}
              </Link>
            );
          })}
        </nav>

        {/* Footer with signout */}
        <div className="p-3 border-t border-slate-100">
          <button
            onClick={logout}
            className="flex items-center w-full px-3.5 py-2.5 text-sm font-bold text-rose-600 hover:bg-rose-50 rounded-xl transition-colors cursor-pointer"
          >
            <LogOut className="w-4.5 h-4.5 mr-3" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col h-[calc(100vh-4rem)] md:h-screen overflow-hidden">
        {/* Desktop Topbar */}
        <header className="hidden md:flex h-18 bg-white border-b border-slate-200/80 items-center justify-between px-8 relative z-40">
          <div className="flex items-center gap-3">
            <h1 className="text-xl font-black text-slate-800 tracking-tight">
              Parent Portal
            </h1>
            {activeChild && (
              <span className="inline-flex items-center gap-1.5 bg-brand-yellow/20 text-brand-navy text-xs font-bold px-3 py-1 rounded-full border border-brand-yellow/40">
                <GraduationCap className="w-3.5 h-3.5 text-brand-navy" />
                Accompanying: <strong className="font-extrabold">{activeChild.name}</strong> ({activeChild.studentIdNumber})
              </span>
            )}
          </div>

          <div className="flex items-center gap-3">
            {activeChild && (
              <a
                href={`https://wa.me/918220853392?text=${encodeURIComponent(`Hello Teacher Viji, I am parent of ${activeChild.name} (${activeChild.studentIdNumber}). I have a quick question.`)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="hidden lg:flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-xs font-bold transition-all"
              >
                <MessageCircle className="w-3.5 h-3.5 text-emerald-600" />
                <span>Teacher WhatsApp</span>
              </a>
            )}

            {children.length > 1 && <ChildSwitcher />}

            <NotificationDropdown />
          </div>
        </header>

        {/* Page Content scrollable */}
        <main className="flex-1 overflow-y-auto p-4 md:p-8 bg-[#f8fafc]">
          <Outlet />
        </main>
      </div>
    </div>
  );
};

export const ParentLayout: React.FC = () => {
  return (
    <ParentProvider>
      <ParentLayoutContent />
    </ParentProvider>
  );
};
