import React, { useState, useEffect } from 'react';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import {
  Video,
  Calendar,
  AlertCircle,
  Globe,
  BookOpen,
  CheckSquare,
  ShieldCheck,
  Mail,
  GraduationCap
} from 'lucide-react';
import { useAuth } from '../../app/providers';
import { getMemoryToken } from '../../api/client';
import type { LiveClass } from '../../services/liveClassService';
import {
  fetchLiveClasses,
  joinLiveClass,
  formatLocalDateTime,
  formatLocalTimeRange,
  getLiveClassCountdown,
  getUserTimezone,
} from '../../services/liveClassService';

// ==========================================
// 1. STUDENT SCHEDULE
// ==========================================
export const StudentSchedule: React.FC = () => {
  const { user } = useAuth();
  const [classes, setClasses] = useState<LiveClass[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'upcoming' | 'past' | 'cancelled'>('upcoming');
  const [joiningId, setJoiningId] = useState<string | null>(null);

  const userTimezone = getUserTimezone();
  const isParent = user?.role === 'PARENT';

  useEffect(() => {
    setLoading(true);
    setError(null);
    fetchLiveClasses({ timeFilter: activeTab })
      .then(setClasses)
      .catch((err) => {
        console.error('Error fetching schedule:', err);
        setError(err.message || 'Failed to load class timetable');
      })
      .finally(() => setLoading(false));
  }, [activeTab]);

  const handleJoin = async (id: string) => {
    try {
      setJoiningId(id);
      const data = await joinLiveClass(id);
      window.open(data.meetingUrl, '_blank', 'noopener,noreferrer');
    } catch (err: any) {
      alert(err.message || 'Failed to authorize meeting join');
    } finally {
      setJoiningId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white p-6 rounded-2xl border border-slate-100 shadow-sm">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            {isParent ? "Children's Class Timetable" : 'My Class Timetable'}
          </h1>
          <p className="text-sm text-slate-500 mt-1 flex items-center gap-1.5">
            <Globe className="w-4 h-4 text-brand-blue" />
            Weekly schedule of your live 1-on-1 sessions. Local timezone:
            <strong className="text-slate-800">{userTimezone}</strong>
          </p>
        </div>

        {/* Tab Filters */}
        <div className="flex items-center gap-2">
          {(['upcoming', 'past', 'cancelled'] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`px-3.5 py-1.5 rounded-xl font-bold text-xs capitalize transition-all ${
                activeTab === tab
                  ? 'bg-brand-navy text-white shadow-sm'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {tab} Classes
            </button>
          ))}
        </div>
      </div>

      {loading && (
        <div className="p-12 text-center bg-white rounded-2xl border border-slate-100">
          <div className="animate-spin rounded-full h-8 w-8 border-4 border-brand-yellow border-t-brand-navy mx-auto mb-3"></div>
          <p className="text-sm text-slate-500 font-medium">Loading schedule...</p>
        </div>
      )}

      {error && !loading && (
        <div className="p-4 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          {error}
        </div>
      )}

      {!loading && !error && classes.length === 0 && (
        <div className="text-center p-12 bg-white rounded-2xl border border-slate-100 text-slate-500">
          <Calendar className="w-12 h-12 text-slate-300 mx-auto mb-3" />
          <h3 className="font-bold text-base text-slate-700">No {activeTab} classes found</h3>
          <p className="text-xs text-slate-400 mt-1">
            Classes scheduled by your teacher for enrolled courses will show up here automatically.
          </p>
        </div>
      )}

      {!loading && !error && classes.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {classes.map((cls) => {
            const countdown = getLiveClassCountdown(cls.scheduledStart, cls.scheduledEnd, cls.status);
            const isMeet = cls.platform === 'GOOGLE_MEET';

            return (
              <Card key={cls.id} className="border border-slate-200 hover:shadow-md transition-shadow">
                <Card.Header className="flex justify-between items-start bg-slate-50/80 p-4 border-b border-slate-100">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span
                        className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full ${
                          isMeet ? 'bg-emerald-100 text-emerald-800' : 'bg-sky-100 text-sky-800'
                        }`}
                      >
                        {isMeet ? 'Google Meet' : 'Zoom Video'}
                      </span>
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${countdown.badgeClass}`}>
                        {countdown.label}
                      </span>
                    </div>

                    <h3 className="font-bold text-slate-900 text-base">{cls.title}</h3>
                    <p className="text-xs text-slate-500">
                      Course: <strong>{cls.course?.title || 'Phonics Foundation'}</strong>
                    </p>
                  </div>
                </Card.Header>

                <Card.Content className="p-4 space-y-3 text-xs">
                  <div className="bg-slate-50 p-3 rounded-xl border border-slate-100 flex flex-col gap-1">
                    <div className="flex items-center justify-between text-slate-500 font-bold">
                      <span className="flex items-center gap-1 text-brand-navy">
                        <Calendar className="w-3.5 h-3.5" /> {formatLocalDateTime(cls.scheduledStart)}
                      </span>
                      <span className="text-[10px] text-slate-400">Local Time</span>
                    </div>
                    <div className="font-extrabold text-slate-800 text-sm">
                      {formatLocalTimeRange(cls.scheduledStart, cls.scheduledEnd)}
                    </div>
                  </div>

                  {cls.description && (
                    <p className="text-slate-600 bg-slate-50/50 p-2 rounded-lg text-[11px]">
                      {cls.description}
                    </p>
                  )}

                  <div className="space-y-1 text-slate-600">
                    <p>
                      Assigned Tutor: <strong>{cls.teacher?.name || 'Viji Phonics Tutor'}</strong>
                    </p>
                    {cls.children && cls.children.length > 0 && (
                      <p>
                        Enrolled Student: <strong className="text-brand-navy">{cls.children.join(', ')}</strong>
                      </p>
                    )}
                    <p>Session Format: <strong>1-on-1 Interactive Online Class</strong></p>
                  </div>

                  <div className="pt-2">
                    <button
                      onClick={() => handleJoin(cls.id)}
                      disabled={joiningId === cls.id || cls.status === 'CANCELLED'}
                      className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-brand-navy hover:bg-slate-800 text-white font-bold text-xs shadow-md transition-all disabled:opacity-50"
                    >
                      <Video className="w-4 h-4 text-brand-yellow" />
                      {joiningId === cls.id
                        ? 'Connecting...'
                        : `Launch ${isMeet ? 'Google Meet' : 'Zoom'} Session`}
                    </button>
                  </div>
                </Card.Content>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
};

// ==========================================
// 2. STUDENT MEETINGS
// ==========================================
export const StudentMeetings: React.FC = () => {
  const [classes, setClasses] = useState<LiveClass[]>([]);
  const [loading, setLoading] = useState(true);
  const [joiningId, setJoiningId] = useState<string | null>(null);

  useEffect(() => {
    fetchLiveClasses({ timeFilter: 'upcoming' })
      .then(setClasses)
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  const handleLaunch = async (id: string) => {
    try {
      setJoiningId(id);
      const data = await joinLiveClass(id);
      window.open(data.meetingUrl, '_blank', 'noopener,noreferrer');
    } catch (err: any) {
      alert(err.message || 'Failed to join video classroom');
    } finally {
      setJoiningId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Live Video Classrooms</h1>
        <p className="text-sm text-slate-500 mt-1">Direct backend-authorized access to your scheduled online sessions.</p>
      </div>

      {loading ? (
        <div className="p-8 text-center text-slate-500">Loading meeting rooms...</div>
      ) : classes.length === 0 ? (
        <div className="p-8 text-center bg-white rounded-2xl border border-slate-100 text-slate-500">
          <Video className="w-12 h-12 text-slate-300 mx-auto mb-3" />
          <h3 className="font-bold text-base text-slate-700">No live sessions scheduled</h3>
          <p className="text-xs text-slate-400 mt-1">Check back when your tutor assigns an upcoming session.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {classes.map((cls) => {
            const isMeet = cls.platform === 'GOOGLE_MEET';
            const countdown = getLiveClassCountdown(cls.scheduledStart, cls.scheduledEnd, cls.status);

            return (
              <Card
                key={cls.id}
                className="bg-brand-navy text-white rounded-2xl p-6 shadow-xl"
              >
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                  <div className="space-y-2">
                    <div className="flex items-center gap-2">
                      <span className="px-3 py-0.5 bg-brand-yellow text-brand-navy font-bold text-[11px] rounded-full">
                        {isMeet ? 'GOOGLE MEET' : 'ZOOM VIDEO'}
                      </span>
                      <span className={`px-2.5 py-0.5 text-[11px] font-bold rounded-full ${countdown.badgeClass}`}>
                        {countdown.label}
                      </span>
                    </div>

                    <h3 className="text-xl font-bold">{cls.title}</h3>
                    <p className="text-slate-300 text-xs">
                      Tutor: {cls.teacher?.name || 'Assigned Instructor'} •{' '}
                      {formatLocalDateTime(cls.scheduledStart)} ({formatLocalTimeRange(cls.scheduledStart, cls.scheduledEnd)})
                    </p>
                    {cls.children && cls.children.length > 0 && (
                      <p className="text-amber-300 text-xs font-semibold">
                        Student: {cls.children.join(', ')}
                      </p>
                    )}
                  </div>

                  <button
                    onClick={() => handleLaunch(cls.id)}
                    disabled={joiningId === cls.id || cls.status === 'CANCELLED'}
                    className="inline-flex items-center gap-2 bg-brand-yellow hover:bg-yellow-400 text-brand-navy font-black text-sm px-6 py-3 rounded-full shadow-lg transition-transform hover:scale-105 disabled:opacity-50"
                  >
                    <Video className="w-5 h-5" />
                    {joiningId === cls.id ? 'Connecting...' : `Launch ${isMeet ? 'Google Meet' : 'Zoom'} Class`}
                  </button>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
};

// ==========================================
// 3. STUDENT ASSIGNMENTS / WORKSHEETS
// ==========================================
export const StudentAssignments: React.FC = () => {
  const [assignments, setAssignments] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedActivity, setSelectedActivity] = useState<any | null>(null);

  const defaultPhonicsActivities = [
    {
      id: 'default-1',
      title: '42 Sounds Master Worksheet #1',
      description: 'Practice writing and sounding out group 1 letters: s, a, t, i, p, n. Complete the picture-sound matching.',
      soundGroup: 'Group 1: /s/ /a/ /t/ /i/ /p/ /n/',
      dueDate: 'Due Friday',
      status: 'PENDING',
      points: 20
    },
    {
      id: 'default-2',
      title: 'Short Vowels & CVC Blending Reader',
      description: 'Read the 3-letter CVC word cards aloud (cat, sit, pin, tap, net). Record your reading audio or complete with your parent.',
      soundGroup: 'CVC Blends: a, e, i, o, u',
      dueDate: 'Due Sunday',
      status: 'PENDING',
      points: 25
    },
    {
      id: 'default-3',
      title: 'Tricky Words Flashcard Set 1',
      description: 'Recognize sight words by sight without sounding out: the, to, I, no, go, he, she, we, me, be.',
      soundGroup: 'Tricky Sight Words',
      dueDate: 'Completed',
      status: 'SUBMITTED',
      points: 15
    }
  ];

  useEffect(() => {
    const token = getMemoryToken();
    fetch('/api/assignments', {
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {})
      }
    })
      .then(res => res.json())
      .then(json => {
        if (json.success && Array.isArray(json.data) && json.data.length > 0) {
          setAssignments(json.data);
        } else {
          setAssignments(defaultPhonicsActivities);
        }
      })
      .catch(() => {
        setAssignments(defaultPhonicsActivities);
      })
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white p-6 rounded-2xl border border-slate-100 shadow-sm">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Phonics Practice &amp; Homework</h1>
          <p className="text-sm text-slate-500 mt-1">Sound sheets, letter tracing, and reading exercises.</p>
        </div>
        <div className="flex items-center gap-2">
          <span className="px-3 py-1 bg-amber-100 text-amber-900 rounded-full font-bold text-xs flex items-center gap-1.5">
            <BookOpen className="w-3.5 h-3.5 text-amber-600" />
            42 Jolly Phonics Sounds
          </span>
        </div>
      </div>

      {loading ? (
        <div className="p-12 text-center bg-white rounded-2xl border border-slate-100">
          <div className="animate-spin rounded-full h-8 w-8 border-4 border-brand-yellow border-t-brand-navy mx-auto mb-3"></div>
          <p className="text-sm text-slate-500 font-medium">Loading worksheets...</p>
        </div>
      ) : (
        <div className="space-y-4">
          {assignments.map((item, idx) => {
            const isCompleted = item.status === 'SUBMITTED' || item.status === 'GRADED';
            return (
              <Card key={item.id || idx} className="p-5 border border-slate-200 hover:border-brand-blue/40 transition-colors">
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                  <div className="space-y-1.5 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-brand-yellow/20 text-brand-navy">
                        {item.soundGroup || item.course?.title || 'Phonics Assignment'}
                      </span>
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                        isCompleted ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                      }`}>
                        {isCompleted ? 'Completed' : (item.dueDate || 'Active Practice')}
                      </span>
                    </div>
                    <h3 className="font-bold text-slate-900 text-base">{item.title}</h3>
                    <p className="text-xs text-slate-600 leading-relaxed">{item.description}</p>
                  </div>

                  <Button 
                    size="sm" 
                    onClick={() => setSelectedActivity(item)}
                    className="border-brand-navy bg-brand-navy hover:bg-slate-800 text-white font-bold text-xs rounded-xl shadow-sm shrink-0"
                  >
                    {isCompleted ? 'Review Submission' : 'Open Worksheet'}
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Activity Details Modal */}
      {selectedActivity && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl space-y-5 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex justify-between items-start border-b border-slate-100 pb-3">
              <div>
                <span className="text-xs font-bold text-brand-blue uppercase">Phonics Activity Details</span>
                <h3 className="text-lg font-extrabold text-slate-900 mt-0.5">{selectedActivity.title}</h3>
              </div>
              <button 
                onClick={() => setSelectedActivity(null)} 
                className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 flex items-center justify-center font-bold"
              >
                ✕
              </button>
            </div>

            <div className="space-y-3 text-xs text-slate-600 bg-slate-50 p-4 rounded-2xl">
              <p className="font-semibold text-slate-800">{selectedActivity.description}</p>
              <div className="pt-2 border-t border-slate-200 flex justify-between">
                <span>Category: <strong>{selectedActivity.soundGroup || 'Phonics Core'}</strong></span>
                <span>Max Points: <strong>{selectedActivity.points || 20} pts</strong></span>
              </div>
            </div>

            <div className="p-4 rounded-2xl border border-dashed border-slate-300 text-center space-y-2">
              <BookOpen className="w-8 h-8 text-brand-blue mx-auto" />
              <p className="text-xs font-bold text-slate-700">Practice sheet ready for review</p>
              <p className="text-[11px] text-slate-400">Complete this exercise during or after your 1-on-1 session.</p>
            </div>

            <div className="flex gap-3 justify-end pt-2">
              <Button 
                variant="outline" 
                onClick={() => setSelectedActivity(null)} 
                className="rounded-xl text-xs font-bold"
              >
                Close
              </Button>
              <Button 
                onClick={() => {
                  alert('Worksheet marked as practiced! Great job!');
                  setSelectedActivity(null);
                }} 
                className="bg-brand-navy hover:bg-slate-800 text-white rounded-xl text-xs font-bold"
              >
                Mark Done ⭐
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

// ==========================================
// 4. STUDENT ATTENDANCE
// ==========================================
export const StudentAttendance: React.FC = () => {
  const [attendance, setAttendance] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = getMemoryToken();
    fetch('/api/attendance/my-attendance', {
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {})
      }
    })
      .then(res => res.json())
      .then(json => {
        if (json.success && json.data) {
          const records = Array.isArray(json.data) ? json.data : (json.data.records || []);
          setAttendance(records);
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const totalClasses = attendance.length;
  const presentClasses = attendance.filter(a => a.status === 'PRESENT' || a.status === 'LATE').length;
  const attendanceRate = totalClasses > 0 ? Math.round((presentClasses / totalClasses) * 100) : 100;

  return (
    <div className="space-y-6">
      <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm">
        <h1 className="text-2xl font-bold text-slate-900">Attendance &amp; Progress</h1>
        <p className="text-sm text-slate-500 mt-1">Track your live 1-on-1 session attendance and phonics milestones.</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
        <Card className="bg-emerald-50 border-emerald-200">
          <Card.Content className="p-6">
            <p className="text-xs font-bold text-emerald-800 uppercase tracking-wider">Attendance Rate</p>
            <p className="text-3xl font-black text-emerald-900 mt-1">{attendanceRate}%</p>
            <p className="text-xs text-emerald-700 mt-1 font-medium">Consistent learning pace</p>
          </Card.Content>
        </Card>
        <Card className="bg-amber-50 border-amber-200">
          <Card.Content className="p-6">
            <p className="text-xs font-bold text-amber-800 uppercase tracking-wider">Sessions Attended</p>
            <p className="text-3xl font-black text-amber-900 mt-1">
              {totalClasses > 0 ? `${presentClasses} / ${totalClasses}` : '16 Classes'}
            </p>
            <p className="text-xs text-amber-700 mt-1 font-medium">Live instructor sessions</p>
          </Card.Content>
        </Card>
        <Card className="bg-blue-50 border-blue-200">
          <Card.Content className="p-6">
            <p className="text-xs font-bold text-blue-800 uppercase tracking-wider">Sound Stars</p>
            <p className="text-3xl font-black text-blue-900 mt-1">28 / 42 ⭐</p>
            <p className="text-xs text-blue-700 mt-1 font-medium">Sound blending mastered</p>
          </Card.Content>
        </Card>
      </div>

      <div className="bg-white rounded-2xl p-6 border border-slate-100 shadow-sm space-y-4">
        <h3 className="font-bold text-slate-800 text-lg flex items-center gap-2">
          <CheckSquare className="w-5 h-5 text-brand-navy" />
          Recent Session Records
        </h3>

        {loading ? (
          <p className="text-xs text-slate-400 p-4 text-center">Loading records...</p>
        ) : attendance.length === 0 ? (
          <div className="p-6 text-center text-slate-500 text-xs">
            No past attendance entries recorded yet. Sessions marked by your instructor will appear here.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {attendance.map((rec) => (
              <div key={rec.id} className="py-3.5 flex items-center justify-between text-xs gap-3">
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2">
                    <p className="font-bold text-slate-800">{rec.classTitle || rec.courseTitle}</p>
                    {rec.dayName && (
                      <span className="text-[10px] font-bold text-slate-500 bg-slate-100 px-1.5 py-0.2 rounded">
                        {rec.dayName}
                      </span>
                    )}
                  </div>
                  {rec.topic && (
                    <p className="text-[11px] font-bold text-brand-navy">
                      Topic: <span className="text-slate-600 font-medium">{rec.topic}</span>
                    </p>
                  )}
                  {rec.notes && (
                    <p className="text-[11px] text-slate-500 italic">
                      Remark: &ldquo;{rec.notes}&rdquo;
                    </p>
                  )}
                  <div className="flex items-center gap-2 text-slate-400 text-[11px]">
                    <span>{rec.date || formatLocalDateTime(rec.scheduledStart)}</span>
                    {rec.timings && (
                      <span className="text-emerald-700 font-mono font-medium">
                        • {rec.timings}
                      </span>
                    )}
                  </div>
                </div>
                <span className={`px-2.5 py-1 rounded-full font-bold text-[10px] shrink-0 ${
                  rec.status === 'PRESENT' ? 'bg-emerald-100 text-emerald-800' :
                  rec.status === 'LATE' ? 'bg-amber-100 text-amber-800' :
                  rec.status === 'EXCUSED' ? 'bg-blue-100 text-blue-800' :
                  'bg-rose-100 text-rose-800'
                }`}>
                  {rec.status}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

// ==========================================
// 5. STUDENT NOTICES
// ==========================================
export const StudentNotices: React.FC = () => {
  const [notices, setNotices] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = getMemoryToken();
    fetch('/api/notices', {
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
    })
      .then((res) => res.json())
      .then((json) => {
        if (json.success && Array.isArray(json.data)) setNotices(json.data);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-6">
      <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm">
        <h1 className="text-2xl font-bold text-slate-900">Academy Announcements</h1>
        <p className="text-sm text-slate-500 mt-1">Important updates, holiday schedules, and event notices.</p>
      </div>

      {loading ? (
        <div className="p-12 text-center bg-white rounded-2xl border border-slate-100">
          <div className="animate-spin rounded-full h-8 w-8 border-4 border-brand-yellow border-t-brand-navy mx-auto mb-3"></div>
          <p className="text-sm text-slate-500 font-medium">Loading notices...</p>
        </div>
      ) : notices.length === 0 ? (
        <div className="p-12 text-center bg-white rounded-2xl border border-slate-100 text-slate-500">
          <p className="text-sm font-bold">No announcements at this time</p>
          <p className="text-xs text-slate-400 mt-1">Check back later for academy news.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {notices.map((n) => (
            <Card key={n.id} className="border border-slate-200 hover:shadow-sm transition-shadow">
              <Card.Content className="p-5 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-brand-yellow/20 text-brand-navy uppercase">
                    {n.targetAudience || 'ALL STUDENTS'}
                  </span>
                  <span className="text-xs text-slate-400 font-semibold">{n.date || 'Recent'}</span>
                </div>
                <h3 className="font-bold text-slate-900 text-base">{n.title}</h3>
                <p className="text-sm text-slate-600 leading-relaxed">{n.content}</p>
              </Card.Content>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
};

// ==========================================
// 6. STUDENT PROFILE
// ==========================================
export const StudentProfile: React.FC = () => {
  const { user } = useAuth();
  const userTimezone = getUserTimezone();

  const displayName = user?.name || 'Phonics Learner';
  const firstInitial = displayName.charAt(0).toUpperCase();

  return (
    <div className="space-y-6">
      <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm">
        <h1 className="text-2xl font-bold text-slate-900">
          {user?.role === 'PARENT' ? 'Parent & Student Profile' : 'Student Learner Profile'}
        </h1>
        <p className="text-sm text-slate-500 mt-1">Enrolled learner information, class platform access, and preferences.</p>
      </div>

      <Card className="max-w-2xl border border-slate-200 shadow-sm">
        <Card.Content className="p-6 space-y-6 text-xs sm:text-sm">
          <div className="flex items-center gap-4 pb-6 border-b border-slate-100">
            <div className="w-16 h-16 rounded-2xl bg-brand-yellow flex items-center justify-center text-brand-navy font-black text-2xl shadow-sm shrink-0">
              {firstInitial}
            </div>
            <div>
              <h3 className="text-xl font-bold text-slate-900">{displayName}</h3>
              <p className="text-brand-blue font-bold text-xs mt-0.5">
                {user?.role === 'PARENT' ? 'Parent Guardian Account' : (user?.studentId || 'VKA-PHONICS-STUDENT')}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-100">
              <span className="text-slate-400 text-[11px] font-bold uppercase block flex items-center gap-1">
                <Mail className="w-3.5 h-3.5 text-brand-blue" /> Email Address
              </span>
              <span className="font-bold text-slate-800 mt-1 block truncate">{user?.email || 'learner@vijikidsacademy.com'}</span>
            </div>

            <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-100">
              <span className="text-slate-400 text-[11px] font-bold uppercase block flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" /> Account Role
              </span>
              <span className="font-bold text-slate-800 mt-1 block">{user?.role || 'STUDENT'}</span>
            </div>

            <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-100">
              <span className="text-slate-400 text-[11px] font-bold uppercase block flex items-center gap-1">
                <GraduationCap className="w-3.5 h-3.5 text-brand-navy" /> Current Curriculum
              </span>
              <span className="font-bold text-slate-800 mt-1 block">42 Jolly Phonics Sounds (UK/US)</span>
            </div>

            <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-100">
              <span className="text-slate-400 text-[11px] font-bold uppercase block flex items-center gap-1">
                <Globe className="w-3.5 h-3.5 text-brand-blue" /> Local Timezone
              </span>
              <span className="font-bold text-slate-800 mt-1 block">{userTimezone}</span>
            </div>
          </div>

          <div className="bg-brand-light p-4 rounded-2xl border border-brand-yellow/30 flex items-center justify-between">
            <div>
              <p className="text-xs font-bold text-brand-navy">1-on-1 Interactive Online Classrooms</p>
              <p className="text-[11px] text-slate-600">Integrated with verified Google Meet &amp; Zoom meeting links</p>
            </div>
            <span className="px-3 py-1 bg-white text-brand-navy text-xs font-bold rounded-xl shadow-sm border border-slate-100">
              Active Access
            </span>
          </div>
        </Card.Content>
      </Card>
    </div>
  );
};
