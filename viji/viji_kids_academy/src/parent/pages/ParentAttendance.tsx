import React, { useState, useEffect } from 'react';
import { useParent } from '../context/ParentContext';
import { ParentService } from '../../services/parentService';
import type { AttendanceRecordItem } from '../../services/parentService';
import { formatLocalDateTime } from '../../services/liveClassService';
import {
  CheckCircle2,
  Clock,
  XCircle,
  AlertCircle,
  Calendar,
  Filter
} from 'lucide-react';

export const ParentAttendance: React.FC = () => {
  const { activeChild, loading: parentLoading } = useParent();
  const [records, setRecords] = useState<AttendanceRecordItem[]>([]);
  const [summary, setSummary] = useState<{
    totalSessions: number;
    present: number;
    late: number;
    absent: number;
    attendanceRate: number;
  }>({ totalSessions: 0, present: 0, late: 0, absent: 0, attendanceRate: 100 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filterStatus, setFilterStatus] = useState<string>('ALL');

  useEffect(() => {
    if (!activeChild?.id) {
      setLoading(false);
      return;
    }

    let isMounted = true;
    const fetchAttendance = async () => {
      try {
        setLoading(true);
        setError(null);
        const res = await ParentService.getChildAttendance(activeChild.id);
        if (isMounted) {
          setRecords(res.records || []);
          setSummary(res.summary || { totalSessions: 0, present: 0, late: 0, absent: 0, attendanceRate: 100 });
        }
      } catch (err: any) {
        if (isMounted) {
          console.error('Error fetching child attendance:', err);
          setError(err?.response?.data?.message || 'Failed to load attendance records');
        }
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    fetchAttendance();
    return () => {
      isMounted = false;
    };
  }, [activeChild?.id]);

  const filteredRecords = filterStatus === 'ALL'
    ? records
    : records.filter((r) => r.status === filterStatus);

  if (parentLoading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[50vh]">
        <div className="animate-spin rounded-full h-10 w-10 border-4 border-brand-yellow border-t-brand-navy"></div>
        <p className="mt-3 text-sm font-bold text-slate-500">Loading attendance records...</p>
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
          Please select or register a student under your parent profile to view attendance logs.
        </p>
      </div>
    );
  }

  if (loading && records.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[50vh]">
        <div className="animate-spin rounded-full h-10 w-10 border-4 border-brand-yellow border-t-brand-navy"></div>
        <p className="mt-3 text-sm font-bold text-slate-500">Loading attendance records...</p>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Header */}
      <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <span className="text-[11px] font-black uppercase tracking-wider text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full">
            Class Attendance
          </span>
          <h2 className="text-xl md:text-2xl font-black text-slate-800 mt-1">
            {activeChild?.name}'s Attendance Record
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Verified attendance for {activeChild?.name}'s 1-on-1 phonics training and interactive sessions.
          </p>
        </div>

        <div className="flex items-center gap-3 bg-emerald-50 border border-emerald-200/80 px-4 py-2 rounded-xl">
          <CheckCircle2 className="w-6 h-6 text-emerald-600 shrink-0" />
          <div>
            <p className="text-[10px] font-bold text-emerald-800 uppercase">Overall Attendance</p>
            <p className="text-2xl font-black text-emerald-700 leading-none">{summary.attendanceRate}%</p>
          </div>
        </div>
      </div>

      {error && (
        <div className="bg-rose-50 border border-rose-200 text-rose-800 text-sm p-4 rounded-xl flex items-center gap-3">
          <AlertCircle className="w-5 h-5 text-rose-500 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* 4 Summary Metric Counters */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs text-center">
          <p className="text-xs font-bold text-slate-400 uppercase">Total Sessions</p>
          <p className="text-2xl font-black text-slate-800 mt-1">{summary.totalSessions}</p>
        </div>
        <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs text-center">
          <p className="text-xs font-bold text-emerald-600 uppercase">Present</p>
          <p className="text-2xl font-black text-emerald-600 mt-1">{summary.present}</p>
        </div>
        <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs text-center">
          <p className="text-xs font-bold text-amber-600 uppercase">Late</p>
          <p className="text-2xl font-black text-amber-600 mt-1">{summary.late}</p>
        </div>
        <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs text-center">
          <p className="text-xs font-bold text-rose-600 uppercase">Absent</p>
          <p className="text-2xl font-black text-rose-600 mt-1">{summary.absent}</p>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="flex items-center gap-2">
        <Filter className="w-4 h-4 text-slate-400" />
        <span className="text-xs font-bold text-slate-500 mr-2">Filter:</span>
        {['ALL', 'PRESENT', 'LATE', 'ABSENT'].map((status) => (
          <button
            key={status}
            onClick={() => setFilterStatus(status)}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              filterStatus === status
                ? 'bg-brand-navy text-white shadow-xs'
                : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
            }`}
          >
            {status}
          </button>
        ))}
      </div>

      {/* Attendance Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase tracking-wider">
              <tr>
                <th className="py-3.5 px-4">Session & Course</th>
                <th className="py-3.5 px-4">Scheduled Date & Time</th>
                <th className="py-3.5 px-4">Tutor</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4">Joined Timestamp</th>
                <th className="py-3.5 px-4">Tutor Feedback / Notes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredRecords.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-400">
                    No attendance records matching this filter.
                  </td>
                </tr>
              ) : (
                filteredRecords.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3.5 px-4">
                      <p className="font-extrabold text-slate-800">{r.classTitle}</p>
                      {r.topic ? (
                        <p className="text-[11px] font-bold text-brand-navy mt-0.5">
                          Topic: <span className="text-slate-700 font-semibold">{r.topic}</span>
                        </p>
                      ) : (
                        <p className="text-[10px] text-slate-400">{r.courseTitle}</p>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-slate-600 font-medium">
                      <p className="flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5 text-slate-400" />
                        {r.date || formatLocalDateTime(r.scheduledStart)}
                      </p>
                      {r.timings && (
                        <p className="flex items-center gap-1.5 text-[10px] text-emerald-700 font-mono mt-0.5">
                          <Clock className="w-3 h-3 text-slate-400" />
                          {r.timings}
                        </p>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-slate-700 font-semibold">
                      {r.tutorName || 'Phonics Tutor'}
                    </td>
                    <td className="py-3.5 px-4">
                      <span
                        className={`inline-flex items-center gap-1 text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full ${
                          r.status === 'PRESENT'
                            ? 'bg-emerald-100 text-emerald-800'
                            : r.status === 'LATE'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-rose-100 text-rose-800'
                        }`}
                      >
                        {r.status === 'PRESENT' && <CheckCircle2 className="w-3 h-3" />}
                        {r.status === 'LATE' && <Clock className="w-3 h-3" />}
                        {r.status === 'ABSENT' && <XCircle className="w-3 h-3" />}
                        {r.status}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-slate-500 font-mono text-[11px]">
                      {r.joinedAt ? new Date(r.joinedAt).toLocaleTimeString() : '—'}
                    </td>
                    <td className="py-3.5 px-4 text-slate-600 italic max-w-xs truncate">
                      {r.notes ? `"${r.notes}"` : '—'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
