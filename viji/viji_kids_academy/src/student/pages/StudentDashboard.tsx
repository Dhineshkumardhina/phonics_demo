import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  Calendar,
  User,
  Video,
  BookOpen,
  Globe,
  ArrowRight,
  Bell,
  FolderOpen,
  Eye,
  Lock,
  MessageSquare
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
import {
  SecureDocumentViewerModal,
  type DocumentViewerTarget,
} from '../../components/documents/SecureDocumentViewerModal';
import type { StudentDocumentItem } from './StudentDocumentsPage';

export const StudentDashboard: React.FC = () => {
  const { user } = useAuth();
  const [classes, setClasses] = useState<LiveClass[]>([]);
  const [loading, setLoading] = useState(true);
  const [joiningId, setJoiningId] = useState<string | null>(null);
  const [notices, setNotices] = useState<any[]>([]);
  const [attendanceRate, setAttendanceRate] = useState<number>(100);
  const [assignedDocs, setAssignedDocs] = useState<StudentDocumentItem[]>([]);
  const [docsLoading, setDocsLoading] = useState(true);
  const [activeViewerDoc, setActiveViewerDoc] = useState<DocumentViewerTarget | null>(null);

  const userTimezone = getUserTimezone();
  const isParent = user?.role === 'PARENT';

  useEffect(() => {
    fetchLiveClasses({ timeFilter: 'upcoming' })
      .then(setClasses)
      .catch((err) => console.error('Error fetching live classes:', err))
      .finally(() => setLoading(false));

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
        if (json.success && Array.isArray(json.data)) setNotices(json.data);
      })
      .catch(() => {});

    fetch('/api/attendance/my-attendance', {
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {})
      }
    })
      .then((res) => res.json())
      .then((json) => {
        if (json.success && json.data?.summary?.attendanceRate !== undefined) {
          setAttendanceRate(json.data.summary.attendanceRate);
        }
      })
      .catch(() => {});

    fetch('/api/files/student/documents', {
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {})
      }
    })
      .then((res) => res.json())
      .then((json) => {
        if (json.success && Array.isArray(json.data)) {
          setAssignedDocs(json.data);
        } else {
          setAssignedDocs([
            {
              distributionId: 'dist-sample-1',
              documentId: 'res-jolly-phonics-decodable-stories-99',
              title: 'Jolly Phonics: Decodable Story Lines for Kids (Groups 1 - 7 Sounds)',
              category: 'WORKSHEET',
              mimeType: 'application/pdf',
              teacherName: 'Teacher Demo Instructor',
              notes: 'Please read the Group 1 and 2 story pages before our next live session.',
              assignedAt: new Date().toISOString(),
              allowDownload: false,
              viewUrl: '/api/files/documents/view/res-jolly-phonics-decodable-stories-99',
              description: 'Complete decodable stories for phonics learners covering all Jolly Phonics sound groups.',
            },
            {
              distributionId: 'dist-sample-2',
              documentId: 'res-jolly-phonics-long-vowel-sounds',
              title: 'Jolly Phonics: Long Vowel Sounds & Alternate Spellings Guide',
              category: 'STUDY_NOTE',
              mimeType: 'application/pdf',
              teacherName: 'Teacher Demo Instructor',
              notes: 'Sound chart reference for vowel digraphs: ai, ee, igh, oa, oo.',
              assignedAt: new Date(Date.now() - 86400000).toISOString(),
              allowDownload: false,
              viewUrl: '/api/files/documents/view/res-jolly-phonics-long-vowel-sounds',
              description: 'Comprehensive 5-page reference chart covering long vowel sound spellings.',
            },
          ]);
        }
      })
      .catch(() => {
        setAssignedDocs([
          {
            distributionId: 'dist-sample-1',
            documentId: 'res-jolly-phonics-decodable-stories-99',
            title: 'Jolly Phonics: Decodable Story Lines for Kids (Groups 1 - 7 Sounds)',
            category: 'WORKSHEET',
            mimeType: 'application/pdf',
            teacherName: 'Teacher Demo Instructor',
            notes: 'Please read the Group 1 and 2 story pages before our next live session.',
            assignedAt: new Date().toISOString(),
            allowDownload: false,
            viewUrl: '/api/files/documents/view/res-jolly-phonics-decodable-stories-99',
            description: 'Complete decodable stories for phonics learners covering all Jolly Phonics sound groups.',
          },
        ]);
      })
      .finally(() => setDocsLoading(false));
  }, []);

  const activeClass = classes[0];

  const handleJoinClass = async (id: string) => {
    try {
      setJoiningId(id);
      const data = await joinLiveClass(id);
      window.open(data.meetingUrl, '_blank', 'noopener,noreferrer');
    } catch (err: any) {
      alert(err.message || 'Failed to join live class. Please contact your tutor.');
    } finally {
      setJoiningId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Hero Welcome */}
      <div className="bg-brand-navy rounded-[2rem] p-8 text-white relative overflow-hidden shadow-lg">
        <div className="relative z-10">
          <div className="inline-block px-3 py-1 bg-white/20 backdrop-blur-md rounded-full text-xs font-bold tracking-wider mb-4 border border-white/20">
            {isParent ? 'PARENT PORTAL • ACCOMPANYING YOUR CHILD' : 'PHONICS LEARNING PORTAL • 1-ON-1 ONLINE CLASS'}
          </div>

          <h1 className="text-3xl sm:text-4xl font-extrabold mb-2">
            {isParent
              ? `Welcome, ${user?.name || 'Parent'}!`
              : `Ready to explore sounds, ${user?.name ? user.name.split(' ')[0] : 'Learner'}? 🌟`}
          </h1>

          <p className="text-brand-yellow font-medium max-w-lg">
            {activeClass ? (
              <>
                Next live session: <strong>{activeClass.title}</strong> with{' '}
                <strong>{activeClass.teacher?.name || 'your assigned tutor'}</strong>.{' '}
                {isParent && activeClass.children?.length ? `(For: ${activeClass.children.join(', ')})` : ''}
              </>
            ) : (
              'You are all caught up! Check back when your next session is scheduled.'
            )}
          </p>

          {activeClass && (
            <div className="flex flex-wrap items-center gap-3 mt-6">
              <button
                onClick={() => handleJoinClass(activeClass.id)}
                disabled={joiningId === activeClass.id || activeClass.status === 'CANCELLED'}
                className="inline-flex items-center bg-brand-yellow text-brand-navy hover:bg-yellow-400 font-bold rounded-full px-6 py-3 transition-transform hover:scale-105 shadow-md text-sm disabled:opacity-50"
              >
                <Video className="w-5 h-5 mr-2" />
                {joiningId === activeClass.id
                  ? 'Connecting...'
                  : `Join ${activeClass.platform === 'GOOGLE_MEET' ? 'Google Meet' : 'Zoom'} Class`}
              </button>

              <div className="px-3.5 py-1.5 rounded-full bg-white/10 backdrop-blur-md text-xs font-semibold border border-white/20">
                {formatLocalTimeRange(activeClass.scheduledStart, activeClass.scheduledEnd)}
              </div>
            </div>
          )}
        </div>

        {/* Decorative background circles */}
        <div className="absolute top-0 right-0 w-64 h-64 bg-brand-blue rounded-full opacity-50 blur-3xl transform translate-x-1/3 -translate-y-1/3"></div>
        <div className="absolute bottom-0 right-1/4 w-32 h-32 bg-brand-yellow rounded-full opacity-30 blur-2xl transform translate-y-1/2"></div>
      </div>

      {/* Latest Academy Notice Alert */}
      {notices.length > 0 && (
        <div className="bg-white rounded-2xl p-5 border border-amber-200/80 shadow-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-gradient-to-r from-amber-50/50 via-white to-amber-50/30">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-brand-yellow/30 text-brand-navy flex items-center justify-center shrink-0">
              <Bell className="w-5 h-5 text-brand-navy" />
            </div>
            <div>
              <div className="flex items-center gap-2 mb-0.5">
                <span className="text-[10px] font-black uppercase tracking-wider bg-brand-yellow/40 text-brand-navy px-2 py-0.5 rounded-md">
                  Announcement
                </span>
                <span className="text-[11px] text-slate-400 font-mono">{notices[0].date || 'Recent'}</span>
              </div>
              <h4 className="text-sm font-extrabold text-slate-900">{notices[0].title}</h4>
              <p className="text-xs text-slate-600 line-clamp-1 mt-0.5">{notices[0].content}</p>
            </div>
          </div>
          <Link
            to="/student/notices"
            className="text-xs font-bold text-brand-navy hover:text-brand-blue bg-white hover:bg-slate-50 px-3.5 py-2 rounded-xl border border-slate-200 shadow-2xs shrink-0 transition-colors flex items-center gap-1"
          >
            <span>Notice Board</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      )}

      {/* Documents Sent by Teachers (Web View Only • No Download) */}
      <div className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 border-b border-slate-100 pb-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="p-2 rounded-xl bg-brand-yellow/20 text-brand-navy">
                <FolderOpen className="w-5 h-5 text-brand-navy" />
              </span>
              <h3 className="font-extrabold text-slate-900 text-lg sm:text-xl">
                Documents Sent by Your Teacher
              </h3>
            </div>
            <p className="text-xs text-slate-500 mt-1 flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded border border-amber-200 text-[11px]">
                <Lock className="w-3 h-3 text-amber-600" /> Web View Only • Downloads Disabled
              </span>
              <span className="text-slate-400">• Reading sheets, sound guides, and worksheets assigned for web study</span>
            </p>
          </div>
          <Link
            to="/student/documents"
            className="text-xs font-bold text-brand-blue hover:text-brand-navy hover:underline inline-flex items-center gap-1 shrink-0"
          >
            <span>All Documents ({assignedDocs.length})</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {docsLoading ? (
          <div className="p-8 text-center text-slate-400 text-xs">Loading study documents...</div>
        ) : assignedDocs.length === 0 ? (
          <div className="p-8 text-center bg-slate-50 rounded-2xl border border-dashed border-slate-200 text-slate-500 text-xs">
            <BookOpen className="w-8 h-8 text-slate-300 mx-auto mb-2" />
            <p className="font-bold">No documents assigned yet</p>
            <p className="text-slate-400 mt-0.5">Your teacher will assign reading guides during or after class.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {assignedDocs.slice(0, 3).map((doc) => (
              <div
                key={doc.distributionId || doc.documentId}
                className="p-4 rounded-2xl border border-slate-200 hover:border-brand-blue/40 bg-gradient-to-b from-white to-slate-50/50 shadow-xs flex flex-col justify-between transition-all"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="px-2 py-0.5 rounded-md text-[10px] font-black uppercase tracking-wider bg-brand-yellow/20 text-brand-navy">
                      {doc.category || 'WORKSHEET'}
                    </span>
                    <span className="text-[10px] font-bold text-slate-400">
                      {doc.assignedAt ? new Date(doc.assignedAt).toLocaleDateString() : 'Recent'}
                    </span>
                  </div>

                  <h4 className="font-bold text-slate-900 text-sm line-clamp-2 leading-snug">
                    {doc.title}
                  </h4>

                  {doc.notes && (
                    <div className="p-2.5 rounded-xl bg-amber-50/80 border border-amber-200/60 text-[11px] text-amber-900 leading-relaxed">
                      <p className="font-semibold text-amber-800 flex items-center gap-1 mb-0.5">
                        <MessageSquare className="w-3 h-3 text-amber-700" />
                        <span>Teacher Note:</span>
                      </p>
                      <p className="italic">{doc.notes}</p>
                    </div>
                  )}

                  <p className="text-[11px] text-slate-500 flex items-center gap-1">
                    <User className="w-3 h-3 text-slate-400" />
                    <span>Assigned by: <strong>{doc.teacherName || 'Academy Teacher'}</strong></span>
                  </p>
                </div>

                {/* View Document in Web (STRICTLY NO DOWNLOAD BUTTON!) */}
                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                  <span className="text-[10px] font-bold text-amber-700 flex items-center gap-1">
                    <Lock className="w-3 h-3 text-amber-600" /> Read Only
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setActiveViewerDoc({
                        id: doc.documentId,
                        title: doc.title,
                        category: doc.category,
                        mimeType: doc.mimeType,
                        viewUrl: doc.viewUrl,
                        description: doc.description,
                        teacherName: doc.teacherName,
                      })
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-brand-navy hover:bg-slate-800 text-white font-bold text-xs shadow-xs transition-colors cursor-pointer"
                    title="View Document Securely in Web"
                  >
                    <Eye className="w-3.5 h-3.5 text-brand-yellow" />
                    <span>View in Web</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Today's / Upcoming Schedule */}
        <div className="space-y-4">
          <div className="flex items-center justify-between px-1">
            <h3 className="font-bold text-slate-800 text-lg flex items-center gap-2">
              <Calendar className="w-5 h-5 text-brand-navy" />
              {isParent ? "Children's Phonics Classes" : 'My Phonics Classes'}
            </h3>
            <span className="text-[11px] font-bold text-slate-500 flex items-center gap-1">
              <Globe className="w-3.5 h-3.5 text-brand-blue" /> {userTimezone}
            </span>
          </div>

          <div className="space-y-3">
            {loading ? (
              <div className="p-8 text-center bg-white rounded-2xl border border-slate-100 text-slate-400">
                Loading schedule...
              </div>
            ) : classes.length === 0 ? (
              <div className="p-8 text-center bg-white rounded-2xl border border-slate-100 text-slate-500">
                <Calendar className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                <p className="font-bold text-sm">No upcoming classes scheduled</p>
                <p className="text-xs text-slate-400 mt-1">Check back soon or consult your instructor.</p>
              </div>
            ) : (
              classes.map((cls, i) => {
                const countdown = getLiveClassCountdown(cls.scheduledStart, cls.scheduledEnd, cls.status);
                const isMeet = cls.platform === 'GOOGLE_MEET';

                return (
                  <div
                    key={cls.id}
                    className={`p-4 rounded-2xl border-2 transition-all ${
                      i === 0
                        ? 'bg-white border-brand-yellow shadow-md transform scale-[1.01]'
                        : 'bg-white border-slate-100 hover:border-brand-blue/30'
                    }`}
                  >
                    <div className="flex justify-between items-start gap-3">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-1">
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

                        <h4 className="font-bold text-slate-800 text-base">{cls.title}</h4>
                        <p className="text-xs text-brand-blue font-bold mt-1">
                          {formatLocalDateTime(cls.scheduledStart)} • {formatLocalTimeRange(cls.scheduledStart, cls.scheduledEnd)}
                        </p>

                        <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500 mt-1.5">
                          <span className="flex items-center">
                            <User className="w-3.5 h-3.5 mr-1 text-slate-400" />
                            Tutor: {cls.teacher?.name || 'Assigned Instructor'}
                          </span>
                          {cls.children && cls.children.length > 0 && (
                            <span className="font-bold text-brand-navy bg-brand-yellow/20 px-2 py-0.5 rounded">
                              Student: {cls.children.join(', ')}
                            </span>
                          )}
                        </div>
                      </div>

                      <button
                        onClick={() => handleJoinClass(cls.id)}
                        disabled={cls.status === 'CANCELLED'}
                        className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 transition-transform hover:scale-110 shadow-sm ${
                          i === 0
                            ? 'bg-brand-yellow text-brand-navy animate-pulse'
                            : 'bg-slate-100 text-slate-600 hover:bg-brand-navy hover:text-white'
                        }`}
                        title="Join Class"
                      >
                        <Video className="w-5 h-5" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Phonics Milestones / Learning Status */}
        <div className="space-y-4">
          <div className="flex items-center justify-between px-1">
            <h3 className="font-bold text-slate-800 text-lg flex items-center gap-2">
              <BookOpen className="w-5 h-5 text-brand-blue" />
              Learning Progress &amp; Worksheets
            </h3>
            <Link to="/student/assignments" className="text-xs text-brand-navy font-bold hover:underline flex items-center gap-1">
              View All Materials <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="bg-white rounded-2xl p-5 border border-slate-100 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <span className="text-xs text-slate-400 font-bold uppercase tracking-wider block">Current Sound Group</span>
                <h4 className="text-lg font-black text-brand-navy mt-0.5">Group 1 &amp; 2: s, a, t, i, p, n, c, k, e, h, r, m, d</h4>
              </div>
              <div className="w-12 h-12 bg-amber-50 rounded-2xl flex items-center justify-center text-amber-500 font-bold text-lg border border-amber-200">
                13/42
              </div>
            </div>

            <div className="w-full bg-slate-100 h-2.5 rounded-full overflow-hidden">
              <div className="bg-brand-yellow h-full rounded-full w-[31%]"></div>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-2">
              <div className="p-3 bg-brand-light rounded-xl border border-brand-yellow/20">
                <span className="text-[11px] font-bold text-brand-navy block">Blend Mastery</span>
                <span className="text-lg font-extrabold text-slate-800">85% Accuracy</span>
              </div>
              <Link to="/student/attendance" className="p-3 bg-slate-50 hover:bg-slate-100 rounded-xl border border-slate-100 transition-colors block">
                <span className="text-[11px] font-bold text-slate-600 block">Class Attendance</span>
                <span className="text-lg font-extrabold text-emerald-700">{attendanceRate}% Present</span>
              </Link>
            </div>

            {/* Quick Access to Documents */}
            <Link
              to="/student/documents"
              className="block p-4 rounded-2xl bg-gradient-to-r from-brand-navy to-slate-900 text-white hover:shadow-md transition-all group mt-3"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-brand-yellow/20 border border-brand-yellow/30 flex items-center justify-center text-brand-yellow font-black shrink-0">
                    <FolderOpen className="w-5 h-5" />
                  </div>
                  <div>
                    <h5 className="text-xs font-extrabold text-white">Study Documents &amp; Practice Sheets</h5>
                    <p className="text-[11px] text-slate-300">View notes &amp; reading booklets assigned by your teacher</p>
                  </div>
                </div>
                <span className="p-2 rounded-xl bg-white/10 group-hover:bg-brand-yellow group-hover:text-brand-navy transition-colors text-white shrink-0">
                  <ArrowRight className="w-4 h-4" />
                </span>
              </div>
            </Link>
          </div>
        </div>
      </div>

      {/* Secure Web Viewer Modal for Students */}
      {activeViewerDoc && (
        <SecureDocumentViewerModal
          document={activeViewerDoc}
          isOpen={Boolean(activeViewerDoc)}
          onClose={() => setActiveViewerDoc(null)}
          viewerName={user?.name || 'Student Learner'}
        />
      )}
    </div>
  );
};
