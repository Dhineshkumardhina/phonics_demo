import React, { useState, useEffect } from 'react';
import {
  X,
  Send,
  Users,
  UserCheck,
  Search,
  BookOpen,
  Check,
  AlertCircle,
  Clock,
} from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { getMemoryToken } from '../../api/client';

export interface StudentOption {
  id: string;
  studentId: string;
  name: string;
  level?: string;
  parentName?: string;
  email?: string;
  teacherAssigned?: string;
}

export interface SendDocumentTarget {
  id: string;
  title: string;
  category?: string;
  courseTitle?: string | null;
  courseId?: string | null;
}

interface SendDocumentModalProps {
  document?: SendDocumentTarget | null;
  target?: SendDocumentTarget | null;
  isOpen?: boolean;
  onClose: () => void;
  onSuccess?: (dist: any) => void;
}

export const SendDocumentModal: React.FC<SendDocumentModalProps> = ({
  document: propDoc,
  target: propTarget,
  isOpen,
  onClose,
  onSuccess,
}) => {
  const document = propDoc || propTarget || null;
  const isActuallyOpen = isOpen !== undefined ? isOpen : Boolean(document);

  const [targetMode, setTargetMode] = useState<'GROUP' | 'INDIVIDUAL'>('GROUP');
  const [selectedCourseGroup, setSelectedCourseGroup] = useState<string>('LEVEL_1');
  const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>([]);
  const [studentsList, setStudentsList] = useState<StudentOption[]>([]);
  const [studentSearch, setStudentSearch] = useState<string>('');
  const [teacherNotes, setTeacherNotes] = useState<string>('');
  const [loadingStudents, setLoadingStudents] = useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Fetch available students when modal opens
  useEffect(() => {
    if (!isActuallyOpen) return;

    setErrorMsg(null);
    setLoadingStudents(true);
    const token = getMemoryToken();

    fetch('/api/students', {
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      credentials: 'include',
    })
      .then((res) => res.json())
      .then((json) => {
        if (json.success && Array.isArray(json.data)) {
          setStudentsList(json.data);
        } else {
          // Fallback demo students
          setStudentsList([
            { id: 'student-demo-001', studentId: 'DEMO-2026-001', name: 'Demo Learner 01', level: 'LEVEL_1', parentName: 'Demo Parent 01' },
            { id: 'student-demo-002', studentId: 'DEMO-2026-002', name: 'Demo Learner 02', level: 'LEVEL_1', parentName: 'Demo Parent 02' },
            { id: 'student-demo-003', studentId: 'DEMO-2026-003', name: 'Demo Learner 03', level: 'LEVEL_2', parentName: 'Demo Parent 03' },
            { id: 'student-demo-004', studentId: 'DEMO-2026-004', name: 'Demo Learner 04', level: 'LEVEL_1', parentName: 'Demo Parent 04' },
          ]);
        }
      })
      .catch(() => {
        setStudentsList([
          { id: 'student-demo-001', studentId: 'DEMO-2026-001', name: 'Demo Learner 01', level: 'LEVEL_1', parentName: 'Demo Parent 01' },
          { id: 'student-demo-002', studentId: 'DEMO-2026-002', name: 'Demo Learner 02', level: 'LEVEL_1', parentName: 'Demo Parent 02' },
        ]);
      })
      .finally(() => setLoadingStudents(false));
  }, [isActuallyOpen]);

  if (!isActuallyOpen || !document) return null;

  const filteredStudents = studentsList.filter((s) => {
    if (!studentSearch.trim()) return true;
    const q = studentSearch.toLowerCase();
    return (
      s.name.toLowerCase().includes(q) ||
      (s.studentId && s.studentId.toLowerCase().includes(q)) ||
      (s.level && s.level.toLowerCase().includes(q))
    );
  });

  const toggleStudentSelection = (id: string) => {
    setSelectedStudentIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleSelectAll = () => {
    const allFilteredIds = filteredStudents.map((s) => s.id);
    setSelectedStudentIds(Array.from(new Set([...selectedStudentIds, ...allFilteredIds])));
  };

  const handleDeselectAll = () => {
    setSelectedStudentIds([]);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (targetMode === 'INDIVIDUAL' && selectedStudentIds.length === 0) {
      setErrorMsg('Please select at least one student to send this document to.');
      return;
    }

    try {
      setIsSubmitting(true);
      const token = getMemoryToken();

      const payload = {
        documentId: document.id,
        targetType: targetMode === 'GROUP' ? 'COURSE_GROUP' : 'INDIVIDUAL_STUDENTS',
        courseId: targetMode === 'GROUP' ? selectedCourseGroup : null,
        courseTitle:
          targetMode === 'GROUP'
            ? selectedCourseGroup === 'ALL'
              ? 'All Academy Students'
              : selectedCourseGroup === 'LEVEL_1'
              ? 'Level 1: Phonics Foundation'
              : selectedCourseGroup === 'LEVEL_2'
              ? 'Level 2: Advanced Phonics & Blends'
              : selectedCourseGroup
            : null,
        studentIds: targetMode === 'INDIVIDUAL' ? selectedStudentIds : [],
        notes: teacherNotes.trim() || undefined,
      };

      const res = await fetch('/api/files/documents/distribute', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        credentials: 'include',
        body: JSON.stringify(payload),
      });

      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.message || 'Failed to distribute document');
      }

      onSuccess?.(json.data);
      onClose();
    } catch (err: any) {
      setErrorMsg(err.message || 'An error occurred while distributing document');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4 animate-in fade-in duration-150">
      <div className="relative w-full max-w-xl bg-white rounded-3xl shadow-2xl border border-slate-100 flex flex-col max-h-[90vh] overflow-hidden">
        {/* Modal Header */}
        <div className="px-6 py-5 bg-gradient-to-r from-brand-navy to-slate-900 text-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-brand-yellow/20 border border-brand-yellow/30 flex items-center justify-center text-brand-yellow font-black">
              <Send className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-extrabold tracking-tight">Send Document to Students</h2>
              <p className="text-xs text-slate-300 font-medium">
                Assign learning material for secure in-browser web viewing
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-xl text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Selected Document Info Banner */}
        <div className="px-6 py-3.5 bg-amber-50/70 border-b border-amber-100 flex items-center justify-between text-xs shrink-0">
          <div className="flex items-center gap-2 overflow-hidden">
            <span className="font-bold text-amber-900 truncate">Doc: {document.title}</span>
            {document.category && (
              <span className="px-2 py-0.5 bg-amber-200/80 text-amber-900 rounded font-black text-[10px] uppercase">
                {document.category}
              </span>
            )}
          </div>
          <span className="text-[11px] text-amber-700 font-semibold shrink-0">Web-view only 🔒</span>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-5">
          {errorMsg && (
            <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Target Audience Mode Switcher */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
              Select Recipient Type
            </label>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setTargetMode('GROUP')}
                className={`flex items-center gap-3 p-3.5 rounded-2xl border text-left transition-all ${
                  targetMode === 'GROUP'
                    ? 'border-brand-navy bg-brand-navy/5 ring-2 ring-brand-navy/20 font-bold text-brand-navy'
                    : 'border-slate-200 hover:bg-slate-50 text-slate-600 font-medium'
                }`}
              >
                <div
                  className={`w-8 h-8 rounded-xl flex items-center justify-center ${
                    targetMode === 'GROUP' ? 'bg-brand-navy text-brand-yellow' : 'bg-slate-100 text-slate-500'
                  }`}
                >
                  <Users className="w-4 h-4" />
                </div>
                <div>
                  <p className="text-xs font-bold leading-tight">Group of Students</p>
                  <p className="text-[11px] text-slate-400 font-normal">By Course / Level Batch</p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setTargetMode('INDIVIDUAL')}
                className={`flex items-center gap-3 p-3.5 rounded-2xl border text-left transition-all ${
                  targetMode === 'INDIVIDUAL'
                    ? 'border-brand-navy bg-brand-navy/5 ring-2 ring-brand-navy/20 font-bold text-brand-navy'
                    : 'border-slate-200 hover:bg-slate-50 text-slate-600 font-medium'
                }`}
              >
                <div
                  className={`w-8 h-8 rounded-xl flex items-center justify-center ${
                    targetMode === 'INDIVIDUAL' ? 'bg-brand-navy text-brand-yellow' : 'bg-slate-100 text-slate-500'
                  }`}
                >
                  <UserCheck className="w-4 h-4" />
                </div>
                <div>
                  <p className="text-xs font-bold leading-tight">Selective Students</p>
                  <p className="text-[11px] text-slate-400 font-normal">Choose specific learners</p>
                </div>
              </button>
            </div>
          </div>

          {/* Conditional Controls based on Mode */}
          {targetMode === 'GROUP' ? (
            <div className="space-y-2">
              <label className="block text-xs font-bold text-slate-700">Select Target Group / Batch</label>
              <select
                value={selectedCourseGroup}
                onChange={(e) => setSelectedCourseGroup(e.target.value)}
                className="w-full px-4 py-3 rounded-2xl border border-slate-200 text-xs font-bold text-slate-800 bg-white focus:outline-hidden focus:ring-2 focus:ring-brand-navy/20"
              >
                <option value="LEVEL_1">Level 1: Phonics Foundation (Kids 4.5 - 6 Yrs)</option>
                <option value="LEVEL_2">Level 2: Advanced Phonics &amp; Blends</option>
                <option value="MASTERCLASS">Phonics Teacher Masterclass / Adults</option>
                <option value="ALL">All Enrolled Students (Academy Wide)</option>
              </select>
              <p className="text-[11px] text-slate-400 font-medium flex items-center gap-1.5 mt-1.5">
                <BookOpen className="w-3.5 h-3.5 text-brand-navy" />
                All active learners enrolled in this group will automatically receive web access.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <label className="block text-xs font-bold text-slate-700">
                  Select Individual Students ({selectedStudentIds.length} selected)
                </label>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleSelectAll}
                    className="text-[11px] font-bold text-brand-blue hover:underline"
                  >
                    Select All
                  </button>
                  <span className="text-slate-300">•</span>
                  <button
                    type="button"
                    onClick={handleDeselectAll}
                    className="text-[11px] font-bold text-slate-500 hover:underline"
                  >
                    Clear
                  </button>
                </div>
              </div>

              {/* Student Search */}
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Search students by name or ID..."
                  value={studentSearch}
                  onChange={(e) => setStudentSearch(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 text-xs focus:outline-hidden focus:ring-2 focus:ring-brand-navy/20 font-medium"
                />
              </div>

              {/* Students Checkbox List */}
              <div className="border border-slate-200 rounded-2xl p-2 max-h-48 overflow-y-auto space-y-1 divide-y divide-slate-100">
                {loadingStudents ? (
                  <div className="py-6 text-center text-xs text-slate-400 font-medium">Loading learners...</div>
                ) : filteredStudents.length === 0 ? (
                  <div className="py-6 text-center text-xs text-slate-400 font-medium">
                    No students match search filter.
                  </div>
                ) : (
                  filteredStudents.map((s) => {
                    const isChecked = selectedStudentIds.includes(s.id);
                    return (
                      <label
                        key={s.id}
                        className={`flex items-center justify-between p-2.5 rounded-xl cursor-pointer transition-colors ${
                          isChecked ? 'bg-amber-50/70' : 'hover:bg-slate-50'
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={() => toggleStudentSelection(s.id)}
                            className="w-4 h-4 rounded text-brand-navy focus:ring-brand-navy/30 cursor-pointer"
                          />
                          <div>
                            <p className="text-xs font-bold text-slate-800">{s.name}</p>
                            <p className="text-[10px] text-slate-400">
                              {s.studentId || 'Demo Learner'} • {s.level || 'Level 1'}
                              {s.parentName ? ` • Parent: ${s.parentName}` : ''}
                            </p>
                          </div>
                        </div>
                        {isChecked && <Check className="w-4 h-4 text-emerald-600 shrink-0" />}
                      </label>
                    );
                  })
                )}
              </div>
            </div>
          )}

          {/* Teacher Instructions / Notes */}
          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-slate-700">
              Teacher Instructions / Study Notes <span className="text-slate-400 font-normal">(Optional)</span>
            </label>
            <textarea
              rows={3}
              placeholder="e.g. Please practice reading page 1 to 3 before tomorrow's live class."
              value={teacherNotes}
              onChange={(e) => setTeacherNotes(e.target.value)}
              className="w-full px-4 py-3 rounded-2xl border border-slate-200 text-xs focus:outline-hidden focus:ring-2 focus:ring-brand-navy/20 font-medium placeholder:text-slate-400 leading-relaxed"
            />
          </div>

          {/* Notice: Web-only Viewing Policy */}
          <div className="p-3 bg-slate-50 rounded-2xl border border-slate-200 text-[11px] text-slate-500 flex items-center gap-2 font-medium">
            <Clock className="w-4 h-4 text-amber-500 shrink-0" />
            <span>
              Assigned students will see this in their Documents Hub. Documents are restricted to web viewing only and cannot be downloaded.
            </span>
          </div>

          {/* Submit Actions */}
          <div className="pt-2 flex items-center justify-end gap-3 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="px-5 py-2.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-100 transition-colors"
            >
              Cancel
            </button>
            <Button
              type="submit"
              disabled={isSubmitting}
              className="bg-brand-navy hover:bg-brand-navy/90 text-white text-xs font-bold px-6 py-2.5 rounded-xl shadow-md flex items-center gap-2"
            >
              <Send className="w-4 h-4 text-brand-yellow" />
              <span>{isSubmitting ? 'Sending...' : 'Send Document'}</span>
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
};
