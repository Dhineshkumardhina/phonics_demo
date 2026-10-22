import React from 'react';
import { Card } from '../../components/ui/Card';
import { Users, BookOpen, Clock, CheckCircle2, Video, Plus, Calendar } from 'lucide-react';
import { getMemoryToken } from '../../api/client';
import { Link } from 'react-router-dom';

export const TeacherDashboard: React.FC = () => {
  const [classes, setClasses] = React.useState<any[]>(() => {
    try {
      const cached = sessionStorage.getItem('vka_teacher_classes_cache');
      return cached ? JSON.parse(cached) : [];
    } catch {
      return [];
    }
  });
  const [notices, setNotices] = React.useState<any[]>(() => {
    try {
      const cached = sessionStorage.getItem('vka_teacher_notices_cache');
      return cached ? JSON.parse(cached) : [];
    } catch {
      return [];
    }
  });
  const [loading, setLoading] = React.useState<boolean>(() => {
    try {
      return !sessionStorage.getItem('vka_teacher_classes_cache');
    } catch {
      return true;
    }
  });
  const [students, setStudents] = React.useState<any[]>([]);

  React.useEffect(() => {
    const token = getMemoryToken();
    fetch('/api/classes', {
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {})
      }
    })
      .then(res => res.json())
      .then(json => {
        if (json.success && Array.isArray(json.data)) {
          setClasses(json.data);
          try {
            sessionStorage.setItem('vka_teacher_classes_cache', JSON.stringify(json.data));
          } catch {
            // Ignore
          }
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));

    fetch('/api/students', {
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {})
      }
    })
      .then(res => res.json())
      .then(json => {
        if (json.success && Array.isArray(json.data)) {
          setStudents(json.data);
        }
      })
      .catch(() => {});

    fetch('/api/notices', {
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {})
      }
    })
      .then(res => res.json())
      .then(json => {
        if (json.success && Array.isArray(json.data)) {
          setNotices(json.data);
          try {
            sessionStorage.setItem('vka_teacher_notices_cache', JSON.stringify(json.data));
          } catch {
            // Ignore
          }
        }
      })
      .catch(() => {});
  }, []);

  const totalStudents = students.length > 0
    ? students.length
    : classes.reduce((sum, c) => sum + (c.studentCount || (c.enrollments ? c.enrollments.length : 0)), 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">Teacher Workspace &amp; Schedule</h1>
          <p className="text-sm text-slate-500 font-medium mt-1">
            Manage your live interactive sessions, phonics sound drills, and student progress.
          </p>
        </div>
        <Link to="/teacher/classes">
          <button className="inline-flex items-center gap-2 px-4 py-2.5 bg-brand-navy hover:bg-brand-navy/90 text-white text-xs font-bold rounded-xl shadow-sm transition-all">
            <Plus className="w-4 h-4" /> Schedule New Class
          </button>
        </Link>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        <Card className="border-l-4 border-l-blue-500">
          <Card.Content className="p-6 flex items-center justify-between">
            <div>
              <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">Active Students</p>
              <p className="text-3xl font-extrabold text-slate-900 mt-1">{totalStudents}</p>
            </div>
            <div className="w-12 h-12 rounded-2xl bg-blue-50 flex items-center justify-center text-brand-blue shadow-inner">
              <Users className="w-6 h-6" />
            </div>
          </Card.Content>
        </Card>
        
        <Card className="border-l-4 border-l-brand-yellow">
          <Card.Content className="p-6 flex items-center justify-between">
            <div>
              <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">Live Batches</p>
              <p className="text-3xl font-extrabold text-slate-900 mt-1">{classes.length}</p>
            </div>
            <div className="w-12 h-12 rounded-2xl bg-amber-50 flex items-center justify-center text-amber-600 shadow-inner">
              <BookOpen className="w-6 h-6" />
            </div>
          </Card.Content>
        </Card>

        <Card className="border-l-4 border-l-orange-500">
          <Card.Content className="p-6 flex items-center justify-between">
            <div>
              <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">Phonics Sounds</p>
              <p className="text-3xl font-extrabold text-slate-900 mt-1">42</p>
            </div>
            <div className="w-12 h-12 rounded-2xl bg-orange-50 flex items-center justify-center text-orange-500 shadow-inner">
              <Clock className="w-6 h-6" />
            </div>
          </Card.Content>
        </Card>

        <Card className="border-l-4 border-l-emerald-500">
          <Card.Content className="p-6 flex items-center justify-between">
            <div>
              <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">Attendance Rate</p>
              <p className="text-3xl font-extrabold text-emerald-700 mt-1">
                {classes.length > 0 ? '100%' : '100%'}
              </p>
            </div>
            <div className="w-12 h-12 rounded-2xl bg-emerald-50 flex items-center justify-center text-emerald-500 shadow-inner">
              <CheckCircle2 className="w-6 h-6" />
            </div>
          </Card.Content>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Assigned Classes */}
        <Card className="flex flex-col">
          <Card.Header className="flex items-center justify-between border-b border-slate-100">
            <Card.Title className="text-base">Today's Live Classrooms</Card.Title>
            <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full">
              Live Interactive
            </span>
          </Card.Header>
          <Card.Content className="p-0 flex-grow">
            {loading && classes.length === 0 ? (
              <div className="p-12 text-center">
                <div className="animate-spin rounded-full h-8 w-8 border-4 border-brand-yellow border-t-brand-navy mx-auto mb-3"></div>
                <p className="text-xs text-slate-400 font-medium">Loading your schedule...</p>
              </div>
            ) : classes.length > 0 ? (
              <div className="divide-y divide-slate-100">
                {classes.map((cls, i) => (
                  <div key={cls.id || i} className="p-4 flex items-center gap-4 hover:bg-slate-50 transition-colors">
                    <div className="flex-shrink-0 w-20 text-center">
                      <span className="text-xs font-bold text-slate-800 block">
                        {cls.scheduledStart ? new Date(cls.scheduledStart).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Live'}
                      </span>
                      <span className="text-[10px] text-slate-500 uppercase">
                        {cls.scheduledStart ? new Date(cls.scheduledStart).toLocaleDateString([], { weekday: 'short' }) : 'TODAY'}
                      </span>
                    </div>
                    <div className="w-1.5 h-12 rounded-full bg-brand-navy flex-shrink-0"></div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-bold text-slate-900 truncate">{cls.title || cls.className}</p>
                      <p className="text-xs text-brand-blue font-medium">
                        {cls.course?.title || cls.level || 'Phonics'} • {cls.platform === 'GOOGLE_MEET' ? 'Google Meet' : 'Zoom'}
                      </p>
                    </div>
                    <a
                      href={cls.meetingUrl || '#'}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-brand-navy hover:bg-brand-navy/90 text-white font-bold text-xs rounded-xl shadow-sm transition-all"
                    >
                      <Video className="w-3.5 h-3.5" /> {cls.platform === 'GOOGLE_MEET' ? 'Start Meet' : 'Start Zoom'}
                    </a>
                  </div>
                ))}
              </div>
            ) : (
              <div className="p-12 text-center space-y-3">
                <div className="w-12 h-12 bg-slate-100 text-slate-400 rounded-2xl flex items-center justify-center mx-auto">
                  <Calendar className="w-6 h-6" />
                </div>
                <h4 className="text-sm font-bold text-slate-800">No Live Classes Scheduled</h4>
                <p className="text-xs text-slate-500 max-w-xs mx-auto">
                  You haven't scheduled any live Zoom or Google Meet sessions for today.
                </p>
                <Link to="/teacher/classes" className="inline-block pt-1">
                  <button className="px-3.5 py-2 rounded-xl bg-brand-navy text-white text-xs font-bold hover:bg-brand-navy/90">
                    Schedule Your First Class &rarr;
                  </button>
                </Link>
              </div>
            )}
          </Card.Content>
        </Card>

        {/* Notices & Phonics Resources */}
        <div className="space-y-6">
          <Card>
            <Card.Header className="flex items-center justify-between pb-2 border-b border-slate-100">
              <Card.Title className="text-base">Academy & Student Notices</Card.Title>
              <Link to="/teacher/notices" className="text-xs text-brand-blue font-bold hover:underline">
                Manage Notices →
              </Link>
            </Card.Header>
            <Card.Content className="pt-3">
              {notices.length > 0 ? (
                <div className="space-y-3">
                  {notices.map((n, i) => (
                    <div key={n.id || i} className="bg-slate-50 border border-slate-100 rounded-xl p-3.5">
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-brand-yellow/20 text-brand-navy uppercase">
                          {n.targetAudience || 'STAFF'}
                        </span>
                        <span className="text-[10px] text-slate-400 font-semibold">
                          {n.date || (n.createdAt ? new Date(n.createdAt).toLocaleDateString() : 'Recent')}
                        </span>
                      </div>
                      <h4 className="text-xs font-bold text-slate-900">{n.title}</h4>
                      <p className="text-xs text-slate-600 mt-1 leading-relaxed">{n.content || n.message}</p>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="p-8 text-center text-slate-400 text-xs">
                  No active announcements from Administration at this time.
                </div>
              )}
            </Card.Content>
          </Card>

          <Card>
            <Card.Header className="border-b border-slate-100">
              <Card.Title className="text-base">Teaching Sound Materials</Card.Title>
            </Card.Header>
            <Card.Content className="p-0">
               <div className="divide-y divide-slate-100 text-xs">
                {[
                  { name: '42 Letter Sound Blending Chart', type: 'Level 1 Phonics Core', status: 'Ready' },
                  { name: 'Digraph & Diphthong Classroom Guide', type: 'Level 2 Advanced', status: 'Ready' },
                  { name: '19 Advanced Spelling Rules Handout', type: 'Masterclass Sheet', status: 'Ready' }
                ].map((item, i) => (
                  <div key={i} className="p-3.5 flex items-center justify-between hover:bg-slate-50">
                    <div>
                      <p className="font-bold text-slate-800">{item.name}</p>
                      <p className="text-slate-400 text-[10px]">{item.type}</p>
                    </div>
                    <span className="px-2.5 py-1 text-[11px] font-bold text-brand-navy bg-slate-100 rounded-lg">
                      {item.status}
                    </span>
                  </div>
                ))}
               </div>
            </Card.Content>
          </Card>
        </div>
      </div>
    </div>
  );
};
