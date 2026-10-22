import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useParent } from '../context/ParentContext';
import { useAuth } from '../../app/providers';
import { ParentService } from '../../services/parentService';
import type { ChildDashboardData, ParentPaymentItem } from '../../services/parentService';
import { joinLiveClass, getLiveClassCountdown, formatLocalDate, formatLocalTime } from '../../services/liveClassService';
import {
  BookOpen,
  CheckCircle2,
  Clock,
  Video,
  AlertCircle,
  FileText,
  MessageCircle,
  CreditCard,
  Calendar,
  Check,
  UserCheck,
  Bell
} from 'lucide-react';
import { getMemoryToken } from '../../api/client';

export const ParentDashboard: React.FC = () => {
  const { user } = useAuth();
  const { activeChild, loading: parentLoading } = useParent();
  const [data, setData] = useState<ChildDashboardData | null>(() => {
    return activeChild?.id ? ParentService.getCachedDashboard(activeChild.id) : null;
  });
  const [_loading, setLoading] = useState<boolean>(() => {
    return activeChild?.id ? !ParentService.getCachedDashboard(activeChild.id) : true;
  });
  const [error, setError] = useState<string | null>(null);
  const [joiningClassId, setJoiningClassId] = useState<string | null>(null);
  const [payments, setPayments] = useState<ParentPaymentItem[]>([]);
  const [notices, setNotices] = useState<any[]>([]);

  useEffect(() => {
    if (!activeChild?.id) {
      setLoading(false);
      return;
    }

    let isMounted = true;
    const fetchDashboard = async () => {
      try {
        const cached = ParentService.getCachedDashboard(activeChild.id);
        if (cached) {
          setData(cached);
          setLoading(false);
        } else {
          setLoading(true);
        }
        setError(null);

        const [res, payRes] = await Promise.all([
          ParentService.getChildDashboard(activeChild.id),
          ParentService.getPayments().catch(() => [])
        ]);

        if (isMounted) {
          setData(res);
          setPayments(payRes);
        }
      } catch (err: any) {
        if (isMounted) {
          console.error('Error loading child dashboard:', err);
          setError(err?.response?.data?.message || 'Failed to load child dashboard data');
        }
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    fetchDashboard();

    // Fetch Academy Notices for Parent
    const token = getMemoryToken();
    fetch('/api/notices', {
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {})
      }
    })
      .then((res) => res.json())
      .then((json) => {
        if (json.success && Array.isArray(json.data)) {
          setNotices(json.data);
        }
      })
      .catch(() => {});

    return () => {
      isMounted = false;
    };
  }, [activeChild?.id]);

  const handleJoinClass = async (classId: string) => {
    try {
      setJoiningClassId(classId);
      const res = await joinLiveClass(classId);
      if (res.meetingUrl) {
        window.open(res.meetingUrl, '_blank', 'noopener,noreferrer');
      }
    } catch (err: any) {
      alert(err?.response?.data?.message || 'Could not join live class. Please try again.');
    } finally {
      setJoiningClassId(null);
    }
  };

  // If parent context finished loading and truly has 0 children linked, show unlinked notice
  if (!parentLoading && !activeChild && !data) {
    return (
      <div className="bg-white rounded-2xl p-8 border border-slate-200 text-center max-w-lg mx-auto mt-12 shadow-xs space-y-4">
        <div className="w-14 h-14 bg-amber-50 rounded-2xl flex items-center justify-center text-amber-600 mx-auto">
          <AlertCircle className="w-7 h-7" />
        </div>
        <h3 className="text-lg font-bold text-slate-800">No Student Profile Linked</h3>
        <p className="text-xs text-slate-500 leading-relaxed">
          Your parent portal account is active, but your child's student profile has not yet been linked. Please contact the academy management to link your student.
        </p>
        <div className="pt-2">
          <a
            href="https://wa.me/918220853392?text=Hello%20Teacher%20Viji,%20please%20link%20my%20child's%20student%20profile%20to%20my%20parent%20login."
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs px-4 py-2.5 rounded-xl transition-all shadow-xs"
          >
            <MessageCircle className="w-4 h-4" />
            Message Teacher Viji on WhatsApp
          </a>
        </div>
      </div>
    );
  }

  // Derive instant child details (Academy Student - VKA-2026-001)
  const derivedChildName = activeChild?.name || (user?.name ? user.name.replace(/'s Parent.*$/i, '').trim() : 'Academy Student');
  const child = data?.child || activeChild || {
    id: 'vka-child-active',
    studentIdNumber: 'VKA-2026-001',
    name: derivedChildName,
    email: '',
    age: '5 years',
    gradeOrLevel: 'Jolly Phonics (Level 1 Foundation)',
    currentStatus: 'ACTIVE',
    userId: '',
    enrolledCoursesCount: 1,
    enrolledCourses: []
  };

  const stats = data?.stats;
  const upcomingClasses = data?.upcomingClasses || [];
  const recentAttendance = data?.attendance?.recent || [];
  const assignments = data?.assignments || [];
  const nextClass = upcomingClasses[0];

  // Latest fee status
  const latestPayment = payments[0];
  const isFeePaid = latestPayment ? latestPayment.status === 'COMPLETED' : true;

  const tutorName = nextClass?.tutorName || (data?.courses && data.courses[0]?.tutorName) || 'Teacher Viji';
  const whatsappUrl = `https://wa.me/918220853392?text=${encodeURIComponent(
    `Hello Teacher Viji, I am the parent of ${child.name} (${child.studentIdNumber}). I would like to check on my child's progress.`
  )}`;

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* 1. CLEAN STUDENT PROFILE HEADER */}
      <div className="bg-white rounded-2xl p-6 border border-slate-200/90 shadow-xs relative overflow-hidden">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-5">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-brand-navy text-brand-yellow font-black text-2xl flex items-center justify-center shrink-0 shadow-xs border border-slate-200">
              {child.name.charAt(0)}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2 mb-1">
                <span className="bg-emerald-50 text-emerald-800 text-[10px] font-bold px-2 py-0.5 rounded-md flex items-center gap-1 border border-emerald-200">
                  <UserCheck className="w-3 h-3 text-emerald-600" /> Active Student
                </span>
                <span className="text-xs text-slate-500 font-mono">
                  Roll No: <strong className="text-slate-800">{child.studentIdNumber}</strong>
                </span>
              </div>
              <h2 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
                {child.name}
              </h2>
              <p className="text-xs text-slate-600 mt-0.5 flex flex-wrap items-center gap-2">
                <span>{child.gradeOrLevel || 'Jolly Phonics (Level 1 Foundation)'}</span>
                <span className="text-slate-300">•</span>
                <span className="text-slate-700 font-semibold">Tutor: {tutorName}</span>
              </p>
            </div>
          </div>

          <div className="shrink-0 flex items-center">
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs px-4 py-2.5 rounded-xl shadow-xs transition-colors"
            >
              <MessageCircle className="w-4 h-4" />
              <span>Contact Teacher Viji</span>
            </a>
          </div>
        </div>
      </div>

      {error && (
        <div className="bg-rose-50 border border-rose-200 text-rose-800 text-sm p-4 rounded-xl flex items-center gap-3">
          <AlertCircle className="w-5 h-5 text-rose-500 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* 2. UPCOMING LIVE CLASS SESSION */}
      {nextClass ? (
        <div className="bg-amber-50/60 rounded-2xl p-6 border border-amber-200/90 shadow-xs">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-5">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2">
                <span className="bg-amber-500 text-white text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 bg-white rounded-full animate-ping"></span>
                  Upcoming Live Class
                </span>
                <span className="text-xs font-bold text-slate-700">
                  {nextClass.platform === 'GOOGLE_MEET' ? 'Google Meet Live' : 'Zoom Live Meeting'}
                </span>
              </div>
              <h3 className="text-lg font-black text-slate-900">{nextClass.title}</h3>
              <p className="text-xs text-slate-600">
                Course: <strong className="text-slate-800">{nextClass.courseTitle}</strong> • Instructor: <strong className="text-slate-800">{nextClass.tutorName}</strong>
              </p>
              <div className="flex flex-wrap items-center gap-4 text-xs font-bold text-slate-700 pt-1">
                <span className="flex items-center gap-1.5 text-slate-800">
                  <Calendar className="w-4 h-4 text-brand-orange" />
                  {formatLocalDate(nextClass.scheduledStart)}
                </span>
                <span className="flex items-center gap-1.5 text-slate-800">
                  <Clock className="w-4 h-4 text-brand-blue" />
                  {formatLocalTime(nextClass.scheduledStart)}
                </span>
                <span className="bg-white text-slate-800 border border-slate-200 px-2 py-0.5 rounded-md text-[11px] font-bold">
                  {getLiveClassCountdown(nextClass.scheduledStart, nextClass.scheduledEnd, nextClass.status as any).label}
                </span>
              </div>
              <p className="text-[11px] text-slate-500 pt-1">
                Parent tip: Please have {child.name}'s phonics notebook, pencil, and headphones ready 5 minutes before class.
              </p>
            </div>

            <div className="shrink-0 flex flex-col sm:flex-row md:flex-col items-center gap-2">
              <button
                onClick={() => handleJoinClass(nextClass.id)}
                disabled={joiningClassId === nextClass.id}
                className="w-full sm:w-auto bg-brand-navy hover:bg-slate-800 text-brand-yellow font-bold text-sm px-6 py-3 rounded-xl shadow-xs transition-colors flex items-center justify-center gap-2 cursor-pointer"
              >
                <Video className="w-4 h-4 text-brand-yellow" />
                {joiningClassId === nextClass.id ? 'Connecting...' : `Join Live Class`}
              </button>
              <Link
                to="/parent/live-classes"
                className="text-xs font-bold text-slate-600 hover:text-slate-900 text-center"
              >
                Full Class Schedule →
              </Link>
            </div>
          </div>
        </div>
      ) : (
        <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center shrink-0">
              <Calendar className="w-5 h-5" />
            </div>
            <div>
              <h4 className="text-sm font-bold text-slate-800">No Live Classes Scheduled Today</h4>
              <p className="text-xs text-slate-500">
                Your regular schedule will continue on scheduled class days.
              </p>
            </div>
          </div>
          <Link
            to="/parent/live-classes"
            className="text-xs font-bold text-brand-blue hover:underline shrink-0"
          >
            View Class Schedule →
          </Link>
        </div>
      )}

      {/* 3. ESSENTIAL OVERVIEW CARDS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Attendance Rate */}
        <Link
          to="/parent/attendance"
          className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs hover:border-slate-300 transition-colors flex items-center justify-between group"
        >
          <div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Class Attendance</span>
            <h4 className="text-2xl font-black text-emerald-600 mt-1">{stats?.attendanceRate ?? 100}%</h4>
            <p className="text-xs text-slate-500 mt-0.5">{stats?.presentCount ?? 0} classes attended</p>
          </div>
          <div className="w-11 h-11 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center group-hover:scale-105 transition-transform">
            <CheckCircle2 className="w-5 h-5" />
          </div>
        </Link>

        {/* Current Phonics Stage */}
        <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Current Level</span>
            <h4 className="text-base font-black text-slate-800 mt-1 truncate max-w-[130px]">
              Level 1
            </h4>
            <p className="text-xs text-brand-orange font-bold mt-0.5">Jolly Phonics 42 Sounds</p>
          </div>
          <div className="w-11 h-11 rounded-xl bg-amber-50 text-brand-orange flex items-center justify-center">
            <BookOpen className="w-5 h-5" />
          </div>
        </div>

        {/* Practice & Homework */}
        <Link
          to="/parent/assignments"
          className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs hover:border-slate-300 transition-colors flex items-center justify-between group"
        >
          <div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Homework & Practice</span>
            <h4 className="text-2xl font-black text-purple-600 mt-1">
              {assignments.length > 0 ? `${assignments.filter(a => a.status === 'SUBMITTED' || a.status === 'GRADED').length}/${assignments.length}` : 'Up to Date'}
            </h4>
            <p className="text-xs text-slate-500 mt-0.5">
              {assignments.length > 0 ? `${assignments.filter(a => a.status === 'PENDING').length} to practice` : 'All tasks reviewed'}
            </p>
          </div>
          <div className="w-11 h-11 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center group-hover:scale-105 transition-transform">
            <FileText className="w-5 h-5" />
          </div>
        </Link>

        {/* Tuition / Fee Status */}
        <Link
          to="/parent/payments"
          className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs hover:border-slate-300 transition-colors flex items-center justify-between group"
        >
          <div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Tuition Status</span>
            <div className="flex items-center gap-1.5 mt-1">
              <span className={`text-xs font-bold px-2 py-0.5 rounded-md ${isFeePaid ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-rose-50 text-rose-700 border border-rose-200'}`}>
                {isFeePaid ? 'Paid & Active' : 'Fee Pending'}
              </span>
            </div>
            <p className="text-[11px] font-bold text-brand-blue mt-1">
              {isFeePaid ? 'View Official Receipt →' : 'Pay Online →'}
            </p>
          </div>
          <div className="w-11 h-11 rounded-xl bg-blue-50 text-brand-blue flex items-center justify-center group-hover:scale-105 transition-transform">
            <CreditCard className="w-5 h-5" />
          </div>
        </Link>
      </div>

      {/* 4. CURRENT LEARNING FOCUS (REAL CURRICULUM OVERVIEW) */}
      <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-brand-orange bg-amber-50 px-2.5 py-0.5 rounded-md border border-amber-200">
              Curriculum Milestone
            </span>
            <h3 className="text-base font-black text-slate-900 mt-1">What {child.name} is Learning This Week</h3>
          </div>
          <span className="text-xs text-slate-500 font-medium">Jolly Phonics Foundation Level 1</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="p-4 bg-slate-50 rounded-xl border border-slate-100 space-y-1.5">
            <span className="text-[10px] font-bold uppercase text-slate-400">Focus Sounds</span>
            <h4 className="text-xl font-black text-brand-navy">/sh/ • /ch/ • /th/</h4>
            <p className="text-xs text-slate-600">
              Consonant digraphs: Two letters making one distinct sound.
            </p>
          </div>

          <div className="p-4 bg-slate-50 rounded-xl border border-slate-100 space-y-1.5">
            <span className="text-[10px] font-bold uppercase text-slate-400">Practice Blends</span>
            <h4 className="text-sm font-bold text-slate-800">ship • chop • thin • fish</h4>
            <p className="text-xs text-slate-600">
              Blending sounds smoothly together to form complete spoken words.
            </p>
          </div>

          <div className="p-4 bg-slate-50 rounded-xl border border-slate-100 space-y-1.5">
            <span className="text-[10px] font-bold uppercase text-slate-400">Parent Home Tip</span>
            <h4 className="text-xs font-bold text-slate-800">Bedtime Story Pointer</h4>
            <p className="text-xs text-slate-600">
              Ask {child.name} to point out "sh" words while reading stories together.
            </p>
          </div>
        </div>
      </div>

      {/* 5. ACADEMY ANNOUNCEMENTS & NOTICE BOARD */}
      {notices.length > 0 && (
        <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-xs space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-purple-100 text-purple-700 flex items-center justify-center">
                <Bell className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-base font-black text-slate-900">Academy Announcements & Notice Board</h3>
                <p className="text-[11px] text-slate-500">Official updates from Teacher Viji & Academy Administration</p>
              </div>
            </div>
            <Link
              to="/parent/notices"
              className="text-xs font-bold text-purple-700 hover:text-purple-900 hover:underline flex items-center gap-1"
            >
              <span>View Notice Board</span>
              <span>→</span>
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {notices.slice(0, 2).map((notice) => (
              <div
                key={notice.id}
                className="p-4 rounded-xl border border-purple-100/80 bg-purple-50/30 space-y-2 hover:bg-purple-50/50 transition-colors"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-black uppercase tracking-wider bg-purple-100 text-purple-800 px-2 py-0.5 rounded-md">
                    {notice.targetAudience === 'ALL' ? 'Academy Wide' : 'Parent Notice'}
                  </span>
                  <span className="text-[10px] text-slate-400 font-mono">{notice.date || 'Active'}</span>
                </div>
                <h4 className="text-sm font-bold text-slate-900">{notice.title}</h4>
                <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed">{notice.content}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 6. TWO COLUMN SECTION: TEACHER FEEDBACK & RECENT ATTENDANCE */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Left: Teacher's Latest Notes & Homework */}
        <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-xs space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <FileText className="w-5 h-5 text-purple-600" />
              <h3 className="text-base font-black text-slate-900">Teacher's Feedback & Tasks</h3>
            </div>
            <Link to="/parent/assignments" className="text-xs font-bold text-brand-blue hover:underline">
              View All Tasks →
            </Link>
          </div>

          {assignments.length === 0 ? (
            <div className="p-6 text-center text-slate-400 space-y-2">
              <Check className="w-8 h-8 mx-auto text-emerald-500 bg-emerald-50 rounded-full p-1.5" />
              <p className="text-xs font-medium text-slate-600">All current practice tasks are completed.</p>
              <p className="text-[11px] text-slate-400">Teacher Viji will assign the next phonics worksheet after the next class.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {assignments.slice(0, 3).map((item) => (
                <div key={item.id} className="p-3.5 bg-slate-50 rounded-xl border border-slate-100 space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-900">{item.title}</span>
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-md ${
                        item.status === 'GRADED'
                          ? 'bg-purple-100 text-purple-800'
                          : item.status === 'SUBMITTED'
                          ? 'bg-blue-100 text-blue-800'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {item.status === 'GRADED' ? '✓ Graded' : item.status === 'SUBMITTED' ? 'Submitted' : 'Pending Practice'}
                    </span>
                  </div>

                  {item.instructions && (
                    <p className="text-[11px] text-slate-600 leading-snug">
                      <strong>Instructions:</strong> {item.instructions}
                    </p>
                  )}

                  {item.feedback && (
                    <div className="p-2.5 bg-white rounded-lg border border-purple-100 text-purple-900 text-[11px] italic">
                      "{item.feedback}" — <span className="font-bold not-italic">Teacher Viji</span>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Right: Recent Attendance Log */}
        <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-xs space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-5 h-5 text-emerald-600" />
              <h3 className="text-base font-black text-slate-900">{child.name}'s Attendance</h3>
            </div>
            <Link to="/parent/attendance" className="text-xs font-bold text-brand-blue hover:underline">
              View History →
            </Link>
          </div>

          <div className="p-3.5 bg-emerald-50/70 rounded-xl border border-emerald-100 flex items-center justify-between">
            <div>
              <p className="text-xs font-bold text-emerald-900">Attendance Rate</p>
              <p className="text-[11px] text-emerald-700 mt-0.5">
                {stats?.presentCount ?? 0} of {stats?.totalAttendanceSessions ?? 0} sessions attended
              </p>
            </div>
            <span className="text-xl font-black text-emerald-700">{stats?.attendanceRate ?? 100}%</span>
          </div>

          {recentAttendance.length === 0 ? (
            <p className="text-xs text-slate-400 text-center py-4">No recent attendance logged yet.</p>
          ) : (
            <div className="divide-y divide-slate-100 text-xs">
              {recentAttendance.slice(0, 4).map((rec) => (
                <div key={rec.id} className="py-2.5 flex items-center justify-between">
                  <div>
                    <p className="font-bold text-slate-800">{rec.classTitle}</p>
                    <p className="text-[10px] text-slate-400">{formatLocalDate(rec.scheduledStart)}</p>
                  </div>
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-md ${
                      rec.status === 'PRESENT'
                        ? 'bg-emerald-100 text-emerald-800'
                        : rec.status === 'LATE'
                        ? 'bg-amber-100 text-amber-800'
                        : 'bg-rose-100 text-rose-800'
                    }`}
                  >
                    {rec.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default ParentDashboard;
