import React, { useState, useEffect } from 'react';
import { useParent } from '../context/ParentContext';
import { ParentService } from '../../services/parentService';
import type { ChildAssignmentItem } from '../../services/parentService';
import {
  FileText,
  Award,
  CheckCircle2,
  AlertCircle,
  Calendar,
  Volume2,
  Filter
} from 'lucide-react';

export const ParentAssignments: React.FC = () => {
  const { activeChild, loading: parentLoading } = useParent();
  const [assignments, setAssignments] = useState<ChildAssignmentItem[]>([]);
  const [summary, setSummary] = useState<{ total: number; submitted: number; graded: number; pending: number }>({
    total: 0,
    submitted: 0,
    graded: 0,
    pending: 0
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<string>('ALL');

  useEffect(() => {
    if (!activeChild?.id) {
      setLoading(false);
      return;
    }

    let isMounted = true;
    const fetchAssignments = async () => {
      try {
        setLoading(true);
        setError(null);
        const res = await ParentService.getChildAssignments(activeChild.id);
        if (isMounted) {
          setAssignments(res.assignments || []);
          setSummary(res.summary || { total: 0, submitted: 0, graded: 0, pending: 0 });
        }
      } catch (err: any) {
        if (isMounted) {
          console.error('Error fetching child assignments:', err);
          setError(err?.response?.data?.message || 'Failed to load assignments');
        }
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    fetchAssignments();
    return () => {
      isMounted = false;
    };
  }, [activeChild?.id]);

  const filtered = statusFilter === 'ALL'
    ? assignments
    : assignments.filter((a) => a.status === statusFilter);

  if (parentLoading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[50vh]">
        <div className="animate-spin rounded-full h-10 w-10 border-4 border-brand-yellow border-t-brand-navy"></div>
        <p className="mt-3 text-sm font-bold text-slate-500">Loading assignments & feedback...</p>
      </div>
    );
  }

  if (!activeChild) {
    return (
      <div className="bg-white rounded-2xl p-8 border border-slate-200 text-center max-w-lg mx-auto mt-12 shadow-xs">
        <div className="w-16 h-16 bg-amber-50 rounded-2xl flex items-center justify-center text-amber-600 mx-auto mb-4">
          <AlertCircle className="w-8 h-8" />
        </div>
        <h3 className="text-lg font-bold text-slate-800">No Child Selected</h3>
        <p className="text-sm text-slate-500 mt-2">
          Please select or register a student under your parent profile to view assignments.
        </p>
      </div>
    );
  }

  if (loading && assignments.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[50vh]">
        <div className="animate-spin rounded-full h-10 w-10 border-4 border-brand-yellow border-t-brand-navy"></div>
        <p className="mt-3 text-sm font-bold text-slate-500">Loading assignments & feedback...</p>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Header */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <span className="text-[11px] font-black uppercase tracking-wider text-purple-700 bg-purple-50 px-2.5 py-0.5 rounded-full">
            Homework & Phonics Drills
          </span>
          <h2 className="text-xl md:text-2xl font-black text-slate-800 mt-1">
            {activeChild?.name}'s Assignments & Feedback
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Review oral reading submissions, sound blend evaluations, and personalized teacher comments.
          </p>
        </div>

        <div className="flex items-center gap-3 bg-purple-50 border border-purple-200/80 px-4 py-2 rounded-xl">
          <Award className="w-6 h-6 text-purple-600 shrink-0" />
          <div>
            <p className="text-[10px] font-bold text-purple-800 uppercase">Graded Drills</p>
            <p className="text-2xl font-black text-purple-700 leading-none">
              {summary.graded}/{summary.total}
            </p>
          </div>
        </div>
      </div>

      {error && (
        <div className="bg-rose-50 border border-rose-200 text-rose-800 text-sm p-4 rounded-xl flex items-center gap-3">
          <AlertCircle className="w-5 h-5 text-rose-500 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Metric Counters */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs text-center">
          <p className="text-xs font-bold text-slate-400 uppercase">Total Drills</p>
          <p className="text-2xl font-black text-slate-800 mt-1">{summary.total}</p>
        </div>
        <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs text-center">
          <p className="text-xs font-bold text-blue-600 uppercase">Submitted</p>
          <p className="text-2xl font-black text-blue-600 mt-1">{summary.submitted}</p>
        </div>
        <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs text-center">
          <p className="text-xs font-bold text-purple-600 uppercase">Graded</p>
          <p className="text-2xl font-black text-purple-600 mt-1">{summary.graded}</p>
        </div>
        <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs text-center">
          <p className="text-xs font-bold text-amber-600 uppercase">Pending</p>
          <p className="text-2xl font-black text-amber-600 mt-1">{summary.pending}</p>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center gap-2">
        <Filter className="w-4 h-4 text-slate-400" />
        <span className="text-xs font-bold text-slate-500 mr-2">Filter:</span>
        {['ALL', 'GRADED', 'SUBMITTED', 'PENDING'].map((status) => (
          <button
            key={status}
            onClick={() => setStatusFilter(status)}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              statusFilter === status
                ? 'bg-brand-navy text-white shadow-xs'
                : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
            }`}
          >
            {status}
          </button>
        ))}
      </div>

      {/* Assignments List */}
      {filtered.length === 0 ? (
        <div className="bg-white rounded-2xl p-10 border border-slate-200 text-center shadow-xs">
          <FileText className="w-12 h-12 text-slate-300 mx-auto mb-3" />
          <h3 className="text-base font-bold text-slate-700">No Assignments Found</h3>
          <p className="text-xs text-slate-400 mt-1">
            Assignments assigned to {activeChild?.name} will appear here.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4">
          {filtered.map((item) => {
            const isGraded = item.status === 'GRADED';
            const isSubmitted = item.status === 'SUBMITTED';

            return (
              <div
                key={item.id}
                className="bg-white rounded-2xl p-5 border border-slate-200/90 shadow-xs hover:border-slate-300 transition-colors"
              >
                <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-1.5">
                      <span className="text-[10px] font-black uppercase tracking-wider text-brand-orange bg-amber-50 px-2 py-0.5 rounded-md">
                        {item.courseTitle}
                      </span>
                      {item.moduleTitle && (
                        <span className="text-[11px] text-slate-400">• {item.moduleTitle}</span>
                      )}
                    </div>
                    <h3 className="text-base font-black text-slate-800">{item.title}</h3>
                    <p className="text-xs text-slate-600 mt-1">{item.description}</p>

                    {item.instructions && (
                      <p className="text-[11px] text-slate-500 mt-1.5 bg-slate-50 p-2.5 rounded-lg border border-slate-100">
                        <strong>Instructions:</strong> {item.instructions}
                      </p>
                    )}

                    {/* Submission text if any */}
                    {item.submissionText && (
                      <div className="mt-3 p-3 bg-blue-50/50 rounded-xl border border-blue-100 text-xs text-slate-700">
                        <p className="font-bold text-blue-900 mb-0.5">Child's Submission:</p>
                        <p className="italic">"{item.submissionText}"</p>
                      </div>
                    )}

                    {/* Audio recording player/link if oral drill */}
                    {item.audioRecordingUrl && (
                      <div className="mt-3 flex items-center gap-3 bg-amber-50/60 border border-amber-200/70 p-2.5 rounded-xl text-xs text-amber-900">
                        <Volume2 className="w-4 h-4 text-brand-orange shrink-0" />
                        <span className="font-bold">Oral Reading Drill Recording Submitted</span>
                        <a
                          href={item.audioRecordingUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="ml-auto text-xs font-bold text-brand-blue hover:underline"
                        >
                          Listen →
                        </a>
                      </div>
                    )}
                  </div>

                  {/* Status & Grading Box */}
                  <div className="shrink-0 flex flex-col md:items-end justify-between self-stretch md:min-w-[180px] bg-slate-50/80 p-4 rounded-xl border border-slate-100">
                    <div className="flex md:flex-col items-center md:items-end justify-between gap-2 w-full">
                      <span
                        className={`text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full ${
                          isGraded
                            ? 'bg-purple-100 text-purple-800'
                            : isSubmitted
                            ? 'bg-blue-100 text-blue-800'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {item.status}
                      </span>

                      {item.score !== null && item.score !== undefined && (
                        <div className="text-right mt-1">
                          <span className="text-xs text-slate-400 font-bold uppercase">Score</span>
                          <p className="text-xl font-black text-purple-700">
                            {item.score} <span className="text-xs text-slate-400 font-normal">/ {item.maxScore}</span>
                          </p>
                        </div>
                      )}
                    </div>

                    <div className="text-[11px] text-slate-500 mt-3 pt-2 border-t border-slate-200/60 w-full text-left md:text-right space-y-0.5">
                      {item.dueDate && (
                        <p className="flex items-center md:justify-end gap-1">
                          <Calendar className="w-3 h-3 text-slate-400" />
                          Due: {new Date(item.dueDate).toLocaleDateString()}
                        </p>
                      )}
                      {item.submittedAt && (
                        <p className="text-[10px] text-emerald-600 flex items-center md:justify-end gap-1">
                          <CheckCircle2 className="w-3 h-3" />
                          Submitted {new Date(item.submittedAt).toLocaleDateString()}
                        </p>
                      )}
                    </div>
                  </div>
                </div>

                {/* Teacher Feedback Quote Box */}
                {item.feedback && (
                  <div className="mt-4 pt-3 border-t border-slate-100 bg-purple-50/40 p-3.5 rounded-xl border border-purple-100">
                    <div className="flex items-center gap-2 mb-1">
                      <Award className="w-4 h-4 text-purple-600" />
                      <p className="text-xs font-black text-purple-900">
                        Teacher Feedback {item.gradedBy ? `from ${item.gradedBy}` : ''}:
                      </p>
                    </div>
                    <p className="text-xs text-slate-700 italic pl-6">
                      "{item.feedback}"
                    </p>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
