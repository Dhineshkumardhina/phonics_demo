import React from 'react';
import { Link } from 'react-router-dom';

interface PortalSwitcherProps {
  activePortal?: 'STUDENT' | 'PARENT' | 'NONE';
}

export const PortalSwitcher: React.FC<PortalSwitcherProps> = ({ activePortal = 'NONE' }) => {
  const isStudentActive = activePortal === 'STUDENT';
  const isParentActive = activePortal === 'PARENT';

  return (
    <div className="w-full my-3">
      <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-2 text-center">
        Select Your Portal
      </div>
      <div className="grid grid-cols-2 gap-3.5">
        {/* Student Portal Big Block */}
        <Link
          to="/student/login"
          id="student-portal-switcher-btn"
          className={`group relative p-3.5 sm:p-4 rounded-2xl border-2 transition-all duration-200 text-left flex flex-col justify-between cursor-pointer select-none ${
            isStudentActive
              ? 'bg-gradient-to-br from-amber-50 to-orange-50/70 border-brand-orange shadow-md shadow-amber-500/15 ring-2 ring-brand-orange/20 scale-[1.01]'
              : 'bg-white hover:bg-amber-50/40 border-slate-200 hover:border-amber-300 hover:shadow-sm'
          }`}
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-3xl p-1.5 sm:p-2 rounded-xl bg-amber-100/80 group-hover:scale-110 transition-transform">
              🎓
            </span>
            {isStudentActive ? (
              <span className="text-[10px] uppercase tracking-wider font-extrabold text-amber-800 bg-amber-200/80 px-2 py-0.5 rounded-full shadow-2xs">
                Active
              </span>
            ) : (
              <span className="text-[10px] font-bold text-slate-400 group-hover:text-amber-600 transition-colors">
                Switch →
              </span>
            )}
          </div>
          <div>
            <div
              className={`text-sm sm:text-base font-extrabold tracking-tight transition-colors ${
                isStudentActive ? 'text-amber-950' : 'text-slate-800 group-hover:text-amber-900'
              }`}
            >
              Student Portal
            </div>
            <div className="text-[11px] text-slate-500 font-medium leading-tight mt-0.5">
              Phonics lessons &amp; classes
            </div>
          </div>
        </Link>

        {/* Parent Portal Big Block */}
        <Link
          to="/parent/login"
          id="parent-portal-switcher-btn"
          className={`group relative p-3.5 sm:p-4 rounded-2xl border-2 transition-all duration-200 text-left flex flex-col justify-between cursor-pointer select-none ${
            isParentActive
              ? 'bg-gradient-to-br from-blue-50 to-indigo-50/70 border-brand-blue shadow-md shadow-blue-500/15 ring-2 ring-brand-blue/20 scale-[1.01]'
              : 'bg-white hover:bg-blue-50/40 border-slate-200 hover:border-blue-300 hover:shadow-sm'
          }`}
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-3xl p-1.5 sm:p-2 rounded-xl bg-blue-100/80 group-hover:scale-110 transition-transform">
              👨‍👩‍👧
            </span>
            {isParentActive ? (
              <span className="text-[10px] uppercase tracking-wider font-extrabold text-blue-800 bg-blue-200/80 px-2 py-0.5 rounded-full shadow-2xs">
                Active
              </span>
            ) : (
              <span className="text-[10px] font-bold text-slate-400 group-hover:text-blue-600 transition-colors">
                Switch →
              </span>
            )}
          </div>
          <div>
            <div
              className={`text-sm sm:text-base font-extrabold tracking-tight transition-colors ${
                isParentActive ? 'text-blue-950' : 'text-slate-800 group-hover:text-blue-900'
              }`}
            >
              Parent Portal
            </div>
            <div className="text-[11px] text-slate-500 font-medium leading-tight mt-0.5">
              Progress, attendance &amp; fees
            </div>
          </div>
        </Link>
      </div>
    </div>
  );
};
