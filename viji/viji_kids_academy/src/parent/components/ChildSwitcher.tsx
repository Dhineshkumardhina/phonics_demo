import React, { useState, useRef, useEffect } from 'react';
import { useParent } from '../context/ParentContext';
import { ChevronDown, Check, UserCheck } from 'lucide-react';

export const ChildSwitcher: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const { children, activeChild, setActiveChildId } = useParent();
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  if (children.length === 0) {
    return null;
  }

  // If only 1 child, display clean badge without dropdown
  if (children.length === 1 && activeChild) {
    return (
      <div className="flex items-center gap-2.5 bg-brand-yellow/15 border border-brand-yellow/30 px-3 py-1.5 rounded-xl shadow-xs">
        <div className="w-8 h-8 rounded-full bg-brand-yellow text-brand-navy font-bold flex items-center justify-center text-xs shadow-xs">
          {activeChild.name.charAt(0)}
        </div>
        <div className="text-left">
          <p className="text-xs font-bold text-brand-navy leading-tight">{activeChild.name}</p>
          <p className="text-[10px] text-slate-500 font-medium">{activeChild.gradeOrLevel}</p>
        </div>
      </div>
    );
  }

  return (
    <div className={`relative ${compact ? 'inline-block' : 'w-full'} text-left`} ref={dropdownRef}>
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className={`w-full flex items-center justify-between gap-2.5 bg-white border border-slate-200 hover:border-brand-navy/40 px-3 py-2 rounded-xl shadow-xs transition-all cursor-pointer ${
          compact ? 'text-xs' : 'text-sm'
        }`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-7 h-7 shrink-0 rounded-full bg-brand-yellow text-brand-navy font-black flex items-center justify-center text-xs shadow-xs">
            {activeChild?.name.charAt(0) || 'C'}
          </div>
          <div className="text-left min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="text-[10px] uppercase tracking-wider font-extrabold text-brand-orange">
                Child
              </span>
            </div>
            <p className="font-bold text-slate-800 leading-tight truncate">
              {activeChild?.name || 'Select Child'}
            </p>
          </div>
        </div>
        <ChevronDown className={`w-4 h-4 text-slate-400 shrink-0 transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`} />
      </button>

      {isOpen && (
        <div className={`absolute left-0 mt-2 ${compact ? 'w-64 right-0 left-auto' : 'w-full min-w-[240px]'} bg-white rounded-2xl shadow-xl border border-slate-100 py-2 z-50 animate-in fade-in slide-in-from-top-2 duration-150`}>
          <div className="px-3.5 py-2 border-b border-slate-100 flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider truncate">Switch Child Profile</span>
            <span className="text-[10px] shrink-0 bg-brand-yellow/30 text-brand-navy font-bold px-2 py-0.5 rounded-full">
              {children.length} Children
            </span>
          </div>

          <div className="p-1 space-y-1">
            {children.map((child) => {
              const isSelected = child.id === activeChild?.id;
              return (
                <button
                  key={child.id}
                  onClick={() => {
                    setActiveChildId(child.id);
                    setIsOpen(false);
                  }}
                  className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-left transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-brand-navy text-white shadow-xs'
                      : 'hover:bg-slate-50 text-slate-700'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <div
                      className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-xs ${
                        isSelected
                          ? 'bg-brand-yellow text-brand-navy'
                          : 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      {child.name.charAt(0)}
                    </div>
                    <div>
                      <p className={`text-sm font-bold leading-tight ${isSelected ? 'text-white' : 'text-slate-800'}`}>
                        {child.name}
                      </p>
                      <p className={`text-xs ${isSelected ? 'text-slate-300' : 'text-slate-500'}`}>
                        {child.gradeOrLevel} • {child.age}
                      </p>
                    </div>
                  </div>
                  {isSelected && <Check className="w-4 h-4 text-brand-yellow" />}
                </button>
              );
            })}
          </div>

          <div className="px-3 pt-2 pb-1 border-t border-slate-100 mt-1">
            <p className="text-[11px] text-slate-400 text-center flex items-center justify-center gap-1">
              <UserCheck className="w-3 h-3 text-emerald-500" /> Linked to your Parent Account
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
