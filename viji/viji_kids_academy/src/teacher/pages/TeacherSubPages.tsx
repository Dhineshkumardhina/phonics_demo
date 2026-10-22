import React, { useState, useEffect } from 'react';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import {
  Users,
  Video,
  Clock,
  Calendar,
  Plus,
  Edit,
  XCircle,
  AlertCircle,
  PlayCircle,
  CheckCircle,
  MessageSquare,
  Globe,
  Radio,
  Shield,
  Lock,
  Eye,
  EyeOff,
  UserPlus,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  BookOpen,
  Trash2,
  Pencil,
  Send,
  Bell,
  X,
} from 'lucide-react';
import { getWhatsAppLink } from '../../services/phonicsService';
import { getMemoryToken } from '../../api/client';
import type {
  LiveClass,
  LiveClassPlatform,
  LiveClassStatus,
} from '../../services/liveClassService';
import {
  fetchLiveClasses,
  createLiveClass,
  updateLiveClass,
  rescheduleLiveClass,
  updateLiveClassStatus,
  joinLiveClass,
  formatLocalDateTime,
  formatLocalTimeRange,
  getLiveClassCountdown,
  getUserTimezone,
} from '../../services/liveClassService';
import { CourseService } from '../../services/courseService';
import type { LmsCourse } from '../../types/phonics.types';

// ==========================================
// 1. TEACHER CLASSES
// ==========================================
export const TeacherClasses: React.FC = () => {
  const [classes, setClasses] = useState<LiveClass[]>([]);
  const [courses, setCourses] = useState<LmsCourse[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'upcoming' | 'live' | 'past' | 'cancelled' | 'all'>('upcoming');

  // Modals
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isRescheduleOpen, setIsRescheduleOpen] = useState(false);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [selectedClass, setSelectedClass] = useState<LiveClass | null>(null);

  // Form State
  const [courseId, setCourseId] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [platform, setPlatform] = useState<LiveClassPlatform>('ZOOM');
  const [meetingUrl, setMeetingUrl] = useState('');
  const [scheduledStart, setScheduledStart] = useState('');
  const [scheduledEnd, setScheduledEnd] = useState('');
  const [maxParticipants, setMaxParticipants] = useState<number>(10);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Reschedule state
  const [rescheduleStart, setRescheduleStart] = useState('');
  const [rescheduleEnd, setRescheduleEnd] = useState('');

  // Edit state
  const [editTitle, setEditTitle] = useState('');
  const [editPlatform, setEditPlatform] = useState<LiveClassPlatform>('ZOOM');
  const [editMeetingUrl, setEditMeetingUrl] = useState('');
  const [editDescription, setEditDescription] = useState('');

  const userTimezone = getUserTimezone();

  const loadData = async () => {
    try {
      setLoading(true);
      setError(null);
      const [fetchedClasses, fetchedCourses] = await Promise.all([
        fetchLiveClasses({ timeFilter: activeTab }),
        CourseService.getCourses(),
      ]);
      setClasses(fetchedClasses);
      setCourses(fetchedCourses);
      if (fetchedCourses.length > 0 && !courseId) {
        setCourseId(fetchedCourses[0].id);
      }
    } catch (err: any) {
      console.error('Error fetching teacher live classes:', err);
      setError(err.message || 'Failed to fetch live classes');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [activeTab]);

  useEffect(() => {
    const tmrw = new Date();
    tmrw.setDate(tmrw.getDate() + 1);
    tmrw.setHours(16, 0, 0, 0);
    const tmrwEnd = new Date(tmrw);
    tmrwEnd.setHours(17, 0, 0, 0);

    const toInputVal = (d: Date) => {
      const pad = (n: number) => String(n).padStart(2, '0');
      return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
    };

    setScheduledStart(toInputVal(tmrw));
    setScheduledEnd(toInputVal(tmrwEnd));
  }, [isCreateOpen]);

  const handlePlatformChange = (p: LiveClassPlatform) => {
    setPlatform(p);
    if (p === 'GOOGLE_MEET' && (!meetingUrl || meetingUrl.includes('zoom.us'))) {
      setMeetingUrl('https://meet.google.com/abc-defg-hij');
    } else if (p === 'ZOOM' && (!meetingUrl || meetingUrl.includes('meet.google.com'))) {
      setMeetingUrl('https://zoom.us/j/918220853392');
    }
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!courseId || !title.trim() || !meetingUrl.trim() || !scheduledStart || !scheduledEnd) {
      setFormError('Please fill in all required fields');
      return;
    }

    const startUtc = new Date(scheduledStart).toISOString();
    const endUtc = new Date(scheduledEnd).toISOString();

    if (new Date(endUtc).getTime() <= new Date(startUtc).getTime()) {
      setFormError('End time must be after start time');
      return;
    }

    try {
      setSubmitting(true);
      await createLiveClass({
        courseId,
        title: title.trim(),
        description: description.trim() || undefined,
        platform,
        meetingUrl: meetingUrl.trim(),
        scheduledStart: startUtc,
        scheduledEnd: endUtc,
        maxParticipants: Number(maxParticipants),
      });

      setIsCreateOpen(false);
      setTitle('');
      setDescription('');
      loadData();
    } catch (err: any) {
      setFormError(err.message || 'Failed to create live class');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRescheduleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedClass || !rescheduleStart || !rescheduleEnd) return;

    try {
      setSubmitting(true);
      const startUtc = new Date(rescheduleStart).toISOString();
      const endUtc = new Date(rescheduleEnd).toISOString();

      await rescheduleLiveClass(selectedClass.id, startUtc, endUtc);
      setIsRescheduleOpen(false);
      setSelectedClass(null);
      loadData();
    } catch (err: any) {
      alert(err.message || 'Failed to reschedule session');
    } finally {
      setSubmitting(false);
    }
  };

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedClass) return;

    try {
      setSubmitting(true);
      await updateLiveClass(selectedClass.id, {
        title: editTitle.trim(),
        platform: editPlatform,
        meetingUrl: editMeetingUrl.trim(),
        description: editDescription.trim() || undefined,
      });
      setIsEditOpen(false);
      setSelectedClass(null);
      loadData();
    } catch (err: any) {
      alert(err.message || 'Failed to update session');
    } finally {
      setSubmitting(false);
    }
  };

  const handleStatusChange = async (id: string, newStatus: LiveClassStatus) => {
    try {
      await updateLiveClassStatus(id, newStatus);
      loadData();
    } catch (err: any) {
      alert(err.message || 'Failed to update status');
    }
  };

  const handleJoin = async (id: string) => {
    try {
      const data = await joinLiveClass(id);
      window.open(data.meetingUrl, '_blank', 'noopener,noreferrer');
    } catch (err: any) {
      alert(err.message || 'Failed to join session');
    }
  };

  const openRescheduleModal = (c: LiveClass) => {
    setSelectedClass(c);
    const toInputVal = (iso: string) => {
      const d = new Date(iso);
      const pad = (n: number) => String(n).padStart(2, '0');
      return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
    };
    setRescheduleStart(toInputVal(c.scheduledStart));
    setRescheduleEnd(toInputVal(c.scheduledEnd));
    setIsRescheduleOpen(true);
  };

  const openEditModal = (c: LiveClass) => {
    setSelectedClass(c);
    setEditTitle(c.title);
    setEditPlatform(c.platform);
    setEditMeetingUrl(c.meetingUrl);
    setEditDescription(c.description || '');
    setIsEditOpen(true);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white p-6 rounded-2xl border border-slate-100 shadow-sm">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">My Assigned Live Classes</h1>
          <p className="text-sm text-slate-500 mt-1 flex items-center gap-1.5">
            <Globe className="w-4 h-4 text-brand-blue" />
            Manage your Google Meet &amp; Zoom classes. Times displayed in:
            <strong className="text-slate-800">{userTimezone}</strong>
          </p>
        </div>

        <Button
          onClick={() => setIsCreateOpen(true)}
          className="bg-brand-navy text-white hover:bg-slate-800 font-bold gap-2 rounded-xl shadow-md"
        >
          <Plus className="w-4 h-4" /> Schedule New Session
        </Button>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-3">
        {[
          { key: 'upcoming', label: 'Upcoming Classes', icon: Clock },
          { key: 'live', label: 'Live Now', icon: Radio },
          { key: 'past', label: 'Past Sessions', icon: CheckCircle },
          { key: 'cancelled', label: 'Cancelled', icon: XCircle },
          { key: 'all', label: 'All Sessions', icon: Calendar },
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key as any)}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl font-bold text-xs transition-all ${
                isActive
                  ? 'bg-brand-navy text-white shadow-sm'
                  : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
              }`}
            >
              <Icon className={`w-3.5 h-3.5 ${tab.key === 'live' && isActive ? 'animate-pulse text-emerald-400' : ''}`} />
              {tab.label}
            </button>
          );
        })}
      </div>

      {loading && (
        <div className="p-12 text-center bg-white rounded-2xl border border-slate-100">
          <div className="animate-spin rounded-full h-8 w-8 border-4 border-brand-yellow border-t-brand-navy mx-auto mb-3"></div>
          <p className="text-sm text-slate-500 font-medium">Loading your classes...</p>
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
            You can schedule sessions for your assigned courses using the button above.
          </p>
        </div>
      )}

      {!loading && !error && classes.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {classes.map((c) => {
            const countdown = getLiveClassCountdown(c.scheduledStart, c.scheduledEnd, c.status);
            const isMeet = c.platform === 'GOOGLE_MEET';

            return (
              <Card key={c.id} className="overflow-hidden border border-slate-200 hover:shadow-md transition-shadow">
                <Card.Header className="flex justify-between items-start border-b border-slate-100 bg-slate-50/70 p-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span
                        className={`inline-flex items-center gap-1 text-[11px] font-extrabold uppercase px-2.5 py-0.5 rounded-full ${
                          isMeet
                            ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                            : 'bg-sky-100 text-sky-800 border border-sky-200'
                        }`}
                      >
                        <Video className="w-3 h-3" />
                        {isMeet ? 'Google Meet' : 'Zoom Video'}
                      </span>
                      <span className={`text-[11px] px-2.5 py-0.5 rounded-full ${countdown.badgeClass}`}>
                        {countdown.label}
                      </span>
                    </div>

                    <h3 className="text-base font-bold text-slate-900 mt-1">{c.title}</h3>
                    <p className="text-xs text-slate-500">
                      Course: <strong>{c.course.title}</strong>
                    </p>
                  </div>

                  <div className="flex items-center gap-1 text-xs font-bold text-slate-700 bg-white border border-slate-200 px-2.5 py-1 rounded-full shadow-sm">
                    <Users className="w-3.5 h-3.5 text-brand-navy" />
                    <span>{c.attendeeCount || 0} Joined</span>
                  </div>
                </Card.Header>

                <Card.Content className="p-4 space-y-3 text-xs">
                  <div className="bg-slate-50 p-3 rounded-xl border border-slate-100 flex flex-col gap-1">
                    <div className="flex items-center justify-between text-slate-500 font-bold">
                      <span className="flex items-center gap-1 text-brand-navy">
                        <Calendar className="w-3.5 h-3.5" /> {formatLocalDateTime(c.scheduledStart)}
                      </span>
                      <span className="text-[10px] text-slate-400">Local Time</span>
                    </div>
                    <div className="font-extrabold text-slate-800 text-sm">
                      {formatLocalTimeRange(c.scheduledStart, c.scheduledEnd)}
                    </div>
                  </div>

                  {c.description && (
                    <p className="text-slate-600 line-clamp-2 bg-slate-50/50 p-2 rounded-lg text-[11px]">
                      {c.description}
                    </p>
                  )}

                  <div className="flex items-center justify-between p-2.5 bg-slate-50 rounded-xl text-[11px]">
                    <span className="text-slate-500">Meeting ID: <strong>{c.meetingId || 'Direct URL'}</strong></span>
                    <span className="text-slate-500">Capacity: <strong>{c.maxParticipants || 15}</strong></span>
                  </div>

                  {/* Actions */}
                  <div className="flex flex-wrap gap-2 pt-1 border-t border-slate-100">
                    <button
                      onClick={() => handleJoin(c.id)}
                      disabled={c.status === 'CANCELLED'}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-brand-navy hover:bg-slate-800 text-white font-bold text-xs disabled:opacity-50 transition-colors shadow-sm"
                    >
                      <Video className="w-3.5 h-3.5 text-brand-yellow" /> Host / Launch Session
                    </button>

                    <button
                      onClick={() => openRescheduleModal(c)}
                      className="inline-flex items-center gap-1 py-2 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs transition-colors"
                    >
                      <Clock className="w-3.5 h-3.5" /> Reschedule
                    </button>

                    <button
                      onClick={() => openEditModal(c)}
                      className="inline-flex items-center gap-1 py-2 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs transition-colors"
                    >
                      <Edit className="w-3.5 h-3.5" /> Edit URL
                    </button>
                  </div>

                  {/* Status management */}
                  <div className="flex items-center justify-between text-[11px] pt-1 border-t border-slate-100">
                    <div className="flex items-center gap-2">
                      {c.status !== 'LIVE' && c.status !== 'COMPLETED' && c.status !== 'CANCELLED' && (
                        <button
                          onClick={() => handleStatusChange(c.id, 'LIVE')}
                          className="text-emerald-700 hover:text-emerald-800 font-bold flex items-center gap-1"
                        >
                          <PlayCircle className="w-3.5 h-3.5" /> Start Live
                        </button>
                      )}
                      {c.status === 'LIVE' && (
                        <button
                          onClick={() => handleStatusChange(c.id, 'COMPLETED')}
                          className="text-blue-700 hover:text-blue-800 font-bold flex items-center gap-1"
                        >
                          <CheckCircle className="w-3.5 h-3.5" /> Finish Session
                        </button>
                      )}
                      {c.status !== 'CANCELLED' && (
                        <button
                          onClick={() => handleStatusChange(c.id, 'CANCELLED')}
                          className="text-rose-600 hover:text-rose-700 font-bold flex items-center gap-1"
                        >
                          <XCircle className="w-3.5 h-3.5" /> Cancel Session
                        </button>
                      )}
                    </div>
                  </div>
                </Card.Content>

                <Card.Footer className="bg-slate-50 border-t border-slate-100 p-3">
                  <a
                    href={getWhatsAppLink(
                      `Hello learners of ${c.title}, here is your live class link: ${c.meetingUrl}`
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full flex items-center justify-center gap-1.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white font-bold text-xs transition-colors"
                  >
                    <MessageSquare className="w-4 h-4" /> Share Link via WhatsApp
                  </a>
                </Card.Footer>
              </Card>
            );
          })}
        </div>
      )}

      {/* CREATE MODAL */}
      {isCreateOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-lg font-bold text-slate-900">Schedule Live Class</h3>
                <p className="text-xs text-slate-500">Only for courses assigned to you</p>
              </div>
              <button onClick={() => setIsCreateOpen(false)} className="text-slate-400 hover:text-slate-600">
                <XCircle className="w-5 h-5" />
              </button>
            </div>

            {formError && (
              <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                {formError}
              </div>
            )}

            <form onSubmit={handleCreateSubmit} className="space-y-3.5 text-xs">
              <div>
                <label className="font-bold text-slate-700 block mb-1">Select Course *</label>
                <select
                  value={courseId}
                  onChange={(e) => setCourseId(e.target.value)}
                  required
                  className="w-full p-2.5 rounded-xl border border-slate-200 bg-white font-medium"
                >
                  {courses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.title} ({c.code})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Session Title *</label>
                <input
                  required
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Batch A - Level 1 Phonics Recitation"
                  className="w-full p-2.5 rounded-xl border border-slate-200"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Description (Optional)</label>
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  rows={2}
                  placeholder="Notes for learners..."
                  className="w-full p-2.5 rounded-xl border border-slate-200"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1.5">Platform *</label>
                <div className="grid grid-cols-2 gap-3">
                  <label
                    onClick={() => handlePlatformChange('ZOOM')}
                    className={`flex items-center gap-2 p-3 rounded-xl border cursor-pointer font-bold ${
                      platform === 'ZOOM' ? 'bg-sky-50 border-sky-400 text-sky-900' : 'border-slate-200'
                    }`}
                  >
                    <input
                      type="radio"
                      name="teacher_platform"
                      checked={platform === 'ZOOM'}
                      onChange={() => handlePlatformChange('ZOOM')}
                    />
                    <Video className="w-4 h-4 text-sky-600" />
                    Zoom Video
                  </label>

                  <label
                    onClick={() => handlePlatformChange('GOOGLE_MEET')}
                    className={`flex items-center gap-2 p-3 rounded-xl border cursor-pointer font-bold ${
                      platform === 'GOOGLE_MEET' ? 'bg-emerald-50 border-emerald-400 text-emerald-900' : 'border-slate-200'
                    }`}
                  >
                    <input
                      type="radio"
                      name="teacher_platform"
                      checked={platform === 'GOOGLE_MEET'}
                      onChange={() => handlePlatformChange('GOOGLE_MEET')}
                    />
                    <Video className="w-4 h-4 text-emerald-600" />
                    Google Meet
                  </label>
                </div>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">
                  {platform === 'GOOGLE_MEET' ? 'Google Meet Link *' : 'Zoom Meeting Link *'}
                </label>
                <input
                  required
                  type="url"
                  value={meetingUrl}
                  onChange={(e) => setMeetingUrl(e.target.value)}
                  placeholder={
                    platform === 'GOOGLE_MEET'
                      ? 'https://meet.google.com/abc-defg-hij'
                      : 'https://zoom.us/j/1234567890'
                  }
                  className="w-full p-2.5 rounded-xl border border-slate-200 font-mono text-[11px]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">
                    Start Time ({userTimezone}) *
                  </label>
                  <input
                    required
                    type="datetime-local"
                    value={scheduledStart}
                    onChange={(e) => setScheduledStart(e.target.value)}
                    className="w-full p-2.5 rounded-xl border border-slate-200"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">
                    End Time ({userTimezone}) *
                  </label>
                  <input
                    required
                    type="datetime-local"
                    value={scheduledEnd}
                    onChange={(e) => setScheduledEnd(e.target.value)}
                    className="w-full p-2.5 rounded-xl border border-slate-200"
                  />
                </div>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Max Participants</label>
                <input
                  type="number"
                  min="1"
                  max="100"
                  value={maxParticipants}
                  onChange={(e) => setMaxParticipants(Number(e.target.value))}
                  className="w-full p-2.5 rounded-xl border border-slate-200"
                />
              </div>

              <div className="flex gap-2 pt-2 border-t border-slate-100">
                <Button type="button" variant="outline" onClick={() => setIsCreateOpen(false)} className="flex-1">
                  Cancel
                </Button>
                <Button type="submit" disabled={submitting} className="flex-1 bg-brand-navy text-white">
                  {submitting ? 'Scheduling...' : 'Schedule Live Class'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* RESCHEDULE MODAL */}
      {isRescheduleOpen && selectedClass && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex justify-between items-center border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-lg font-bold text-slate-900">Reschedule Session</h3>
                <p className="text-xs text-slate-500 truncate">{selectedClass.title}</p>
              </div>
              <button onClick={() => setIsRescheduleOpen(false)} className="text-slate-400 hover:text-slate-600">
                <XCircle className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleRescheduleSubmit} className="space-y-3.5 text-xs">
              <div>
                <label className="font-bold text-slate-700 block mb-1">
                  New Start Time ({userTimezone}) *
                </label>
                <input
                  required
                  type="datetime-local"
                  value={rescheduleStart}
                  onChange={(e) => setRescheduleStart(e.target.value)}
                  className="w-full p-2.5 rounded-xl border border-slate-200"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">
                  New End Time ({userTimezone}) *
                </label>
                <input
                  required
                  type="datetime-local"
                  value={rescheduleEnd}
                  onChange={(e) => setRescheduleEnd(e.target.value)}
                  className="w-full p-2.5 rounded-xl border border-slate-200"
                />
              </div>

              <div className="flex gap-2 pt-2 border-t border-slate-100">
                <Button type="button" variant="outline" onClick={() => setIsRescheduleOpen(false)} className="flex-1">
                  Cancel
                </Button>
                <Button type="submit" disabled={submitting} className="flex-1 bg-brand-navy text-white">
                  {submitting ? 'Saving...' : 'Update Schedule'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* EDIT MODAL */}
      {isEditOpen && selectedClass && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex justify-between items-center border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-lg font-bold text-slate-900">Edit Class Link</h3>
                <p className="text-xs text-slate-500">Update Google Meet or Zoom URL</p>
              </div>
              <button onClick={() => setIsEditOpen(false)} className="text-slate-400 hover:text-slate-600">
                <XCircle className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleEditSubmit} className="space-y-3.5 text-xs">
              <div>
                <label className="font-bold text-slate-700 block mb-1">Title *</label>
                <input
                  required
                  type="text"
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="w-full p-2.5 rounded-xl border border-slate-200"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Platform *</label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setEditPlatform('ZOOM')}
                    className={`py-2 px-3 rounded-xl border font-bold ${
                      editPlatform === 'ZOOM' ? 'bg-sky-50 border-sky-400 text-sky-900' : 'border-slate-200'
                    }`}
                  >
                    Zoom
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditPlatform('GOOGLE_MEET')}
                    className={`py-2 px-3 rounded-xl border font-bold ${
                      editPlatform === 'GOOGLE_MEET' ? 'bg-emerald-50 border-emerald-400 text-emerald-900' : 'border-slate-200'
                    }`}
                  >
                    Google Meet
                  </button>
                </div>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Meeting URL *</label>
                <input
                  required
                  type="url"
                  value={editMeetingUrl}
                  onChange={(e) => setEditMeetingUrl(e.target.value)}
                  className="w-full p-2.5 rounded-xl border border-slate-200 font-mono text-[11px]"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Description</label>
                <textarea
                  value={editDescription}
                  onChange={(e) => setEditDescription(e.target.value)}
                  rows={2}
                  className="w-full p-2.5 rounded-xl border border-slate-200"
                />
              </div>

              <div className="flex gap-2 pt-2 border-t border-slate-100">
                <Button type="button" variant="outline" onClick={() => setIsEditOpen(false)} className="flex-1">
                  Cancel
                </Button>
                <Button type="submit" disabled={submitting} className="flex-1 bg-brand-navy text-white">
                  {submitting ? 'Saving...' : 'Save Changes'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

// ==========================================
// 2. TEACHER STUDENTS (Student & 1-to-1 Parent Credentials Management)
// ==========================================
export const TeacherStudents: React.FC = () => {
  const [students, setStudents] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [levelFilter, setLevelFilter] = useState('ALL');

  // Student Creation Modal State
  const [isEnrollModalOpen, setIsEnrollModalOpen] = useState(false);
  const [studentName, setStudentName] = useState('');
  const [studentIdInput, setStudentIdInput] = useState('');
  const [studentEmail, setStudentEmail] = useState('');
  const [studentPassword, setStudentPassword] = useState('Student@123');
  const [showStudentPassword, setShowStudentPassword] = useState(false);
  const [studentAge, setStudentAge] = useState('');
  const [studentPhone, setStudentPhone] = useState('');
  const [studentLevel, setStudentLevel] = useState('LEVEL_1');
  const [enrollSubmitting, setEnrollSubmitting] = useState(false);
  const [enrollError, setEnrollError] = useState<string | null>(null);

  // Parent Creation Modal State (1 Student = 1 Parent Account)
  const [selectedStudentForParent, setSelectedStudentForParent] = useState<any | null>(null);
  const [parentName, setParentName] = useState('');
  const [parentEmail, setParentEmail] = useState('');
  const [parentPassword, setParentPassword] = useState('Parent@123');
  const [showParentPassword, setShowParentPassword] = useState(false);
  const [parentPhone, setParentPhone] = useState('');
  const [parentOccupation, setParentOccupation] = useState('Parent/Guardian');
  const [parentSubmitting, setParentSubmitting] = useState(false);
  const [parentError, setParentError] = useState<string | null>(null);

  // Success Notification Modals
  const [createdStudentCredentials, setCreatedStudentCredentials] = useState<{
    studentId: string;
    studentName: string;
    email: string;
    password: string;
    rawStudentObj: any;
  } | null>(null);
  const [successToast, setSuccessToast] = useState<string | null>(null);

  const fetchStudents = async () => {
    try {
      setLoading(true);
      const token = getMemoryToken();
      const res = await fetch('/api/students', {
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
      });
      const json = await res.json();
      if (json.success && Array.isArray(json.data)) {
        setStudents(json.data);
      }
    } catch (err) {
      console.error('Error fetching students:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStudents();
  }, []);

  const openEnrollModal = () => {
    const nextIdNumber = `VKA-2026-00${students.length + 1}`;
    setStudentIdInput(nextIdNumber);
    setStudentName('');
    setStudentEmail('');
    setStudentPassword('Student@123');
    setStudentAge('');
    setStudentPhone('');
    setStudentLevel('LEVEL_1');
    setEnrollError(null);
    setIsEnrollModalOpen(true);
  };

  const handleEnrollSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setEnrollError(null);

    if (!studentName.trim() || !studentEmail.trim()) {
      setEnrollError('Student full name and login email are required');
      return;
    }

    try {
      setEnrollSubmitting(true);
      const token = getMemoryToken();
      const res = await fetch('/api/students', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          studentId: studentIdInput.trim() || undefined,
          name: studentName.trim(),
          email: studentEmail.trim().toLowerCase(),
          password: studentPassword || 'Student@123',
          age: studentAge,
          phone: studentPhone,
          level: studentLevel,
          feeStatus: 'PAID'
        }),
      });

      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.message || 'Failed to create student account');
      }

      setIsEnrollModalOpen(false);
      await fetchStudents();

      // Show credentials notification modal with immediate parent account creation option
      setCreatedStudentCredentials({
        studentId: json.data?.studentId || studentIdInput,
        studentName: json.data?.name || studentName,
        email: json.data?.email || studentEmail,
        password: studentPassword || 'Student@123',
        rawStudentObj: json.data
      });
    } catch (err: any) {
      setEnrollError(err.message || 'Failed to enroll student');
    } finally {
      setEnrollSubmitting(false);
    }
  };

  const openParentModalForStudent = (student: any) => {
    setSelectedStudentForParent(student);
    setParentName(student.parentName || `${student.name}'s Parent`);
    setParentEmail(`parent.${student.studentId?.toLowerCase() || (student.id ? String(student.id).slice(-4) : 'student')}@gmail.com`);
    setParentPassword('Parent@123');
    setParentPhone(student.phone || '8220853392');
    setParentOccupation('Parent/Guardian');
    setParentError(null);
  };

  const handleCreateParentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedStudentForParent) return;
    setParentError(null);

    if (!parentName.trim() || !parentEmail.trim()) {
      setParentError('Parent full name and login email are required');
      return;
    }

    try {
      setParentSubmitting(true);
      const token = getMemoryToken();
      const res = await fetch(`/api/students/${selectedStudentForParent.id}/parent`, {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          name: parentName.trim(),
          email: parentEmail.trim().toLowerCase(),
          password: parentPassword || 'Parent@123',
          phone: parentPhone || selectedStudentForParent.phone,
          occupation: parentOccupation
        }),
      });

      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        if (json?.code === 'PARENT_ALREADY_LINKED') {
          setSelectedStudentForParent(null);
          await fetchStudents();
          setSuccessToast(`✓ Exclusive parent login is already active for ${selectedStudentForParent.name}.`);
          setTimeout(() => setSuccessToast(null), 6000);
          return;
        }
        throw new Error(json?.message || 'Failed to create parent account');
      }

      setSelectedStudentForParent(null);
      await fetchStudents();

      setSuccessToast(`✓ Single parent login account successfully created for ${json.data?.studentName || 'student'}. Parent Login: ${parentEmail}`);
      setTimeout(() => setSuccessToast(null), 6000);
    } catch (err: any) {
      if (err?.name === 'TimeoutError' || err?.message?.toLowerCase().includes('timed out')) {
        try {
          const checkRes = await fetch('/api/students');
          if (checkRes.ok) {
            const checkJson = await checkRes.json();
            const found = checkJson.data?.find((s: any) => s.id === selectedStudentForParent.id || s.studentId === selectedStudentForParent.studentId);
            if (found && (found.hasParentAccount || found.parentId)) {
              setStudents(checkJson.data);
              setSelectedStudentForParent(null);
              setSuccessToast(`✓ Single parent login created for ${found.name}. Parent Login: ${found.parentEmail || parentEmail}`);
              setTimeout(() => setSuccessToast(null), 6000);
              return;
            }
          }
        } catch {
          // Fall through
        }
        setParentError('Request took longer than expected. Please close this modal and refresh to verify the account status.');
        return;
      }
      setParentError(err.message || 'Failed to create parent account');
    } finally {
      setParentSubmitting(false);
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    alert(`Copied to clipboard: ${text}`);
  };

  const filteredStudents = students.filter((s) => {
    const matchesSearch =
      s.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      s.studentId?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      s.email?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      s.parentName?.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesLevel = levelFilter === 'ALL' || s.level === levelFilter;
    return matchesSearch && matchesLevel;
  });

  return (
    <div className="space-y-6">
      {/* Top Banner & Action */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white p-6 rounded-2xl border border-slate-100 shadow-sm">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Enrolled Phonics Learners &amp; Logins</h1>
          <p className="text-sm text-slate-500 mt-1">
            Create student credentials and assign the exclusive 1-to-1 parent login for each learner.
          </p>
        </div>
        <Button
          onClick={openEnrollModal}
          className="bg-brand-navy hover:bg-slate-800 text-white font-bold rounded-xl shadow-sm text-xs py-2.5 px-4 flex items-center gap-2"
        >
          <Plus className="w-4 h-4 text-brand-yellow" /> Enroll New Student
        </Button>
      </div>

      {/* Success Notification */}
      {successToast && (
        <div className="p-4 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl text-xs font-bold flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{successToast}</span>
          </div>
          <button onClick={() => setSuccessToast(null)} className="text-emerald-600 hover:text-emerald-800">
            <XCircle className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Filter and Search Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-white p-4 rounded-2xl border border-slate-100 shadow-sm">
        <div className="sm:col-span-2">
          <input
            type="text"
            placeholder="Search by student name, ID, or login email..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full px-3.5 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-brand-blue"
          />
        </div>
        <div>
          <select
            value={levelFilter}
            onChange={(e) => setLevelFilter(e.target.value)}
            className="w-full py-2 px-3 text-xs rounded-xl border border-slate-200 bg-white font-medium focus:outline-none"
          >
            <option value="ALL">All Levels</option>
            <option value="LEVEL_1">Level 1 (Basic Phonics)</option>
            <option value="LEVEL_2">Level 2 (Advanced Phonics)</option>
          </select>
        </div>
      </div>

      {/* Learners List */}
      {loading ? (
        <div className="p-12 text-center bg-white rounded-2xl border border-slate-100">
          <div className="animate-spin rounded-full h-8 w-8 border-4 border-brand-yellow border-t-brand-navy mx-auto mb-3"></div>
          <p className="text-sm text-slate-500 font-medium">Loading learners &amp; credentials...</p>
        </div>
      ) : filteredStudents.length === 0 ? (
        <div className="text-center p-12 bg-white rounded-2xl border border-slate-100 text-slate-500">
          <Users className="w-12 h-12 text-slate-300 mx-auto mb-3" />
          <h3 className="font-bold text-base text-slate-700">No Enrolled Learners Found</h3>
          <p className="text-xs text-slate-400 mt-1 mb-4">
            Click "Enroll New Student" above to create student login credentials and set up their single parent account.
          </p>
          <Button onClick={openEnrollModal} className="bg-brand-navy text-white text-xs font-bold rounded-xl">
            <Plus className="w-4 h-4 mr-1 text-brand-yellow" /> Enroll First Student
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredStudents.map((s) => {
            const hasParent = Boolean(s.parentId || s.hasParentAccount);

            return (
              <Card key={s.id} className="border border-slate-100 shadow-sm hover:shadow-md transition-shadow">
                <Card.Header className="flex justify-between items-start border-b border-slate-100 pb-3">
                  <div className="flex items-center gap-3">
                    <div className="w-11 h-11 rounded-2xl bg-brand-navy/5 text-brand-navy font-bold flex items-center justify-center text-base border border-slate-200/50">
                      {s.name?.charAt(0) || 'S'}
                    </div>
                    <div>
                      <h3 className="font-bold text-slate-900 text-sm leading-tight">{s.name}</h3>
                      <div className="flex items-center gap-1.5 mt-0.5">
                        <span className="text-[10px] font-extrabold text-brand-navy bg-slate-100 px-2 py-0.5 rounded">
                          {s.studentId || 'VKA-2026-001'}
                        </span>
                        <span className="text-[10px] font-bold text-slate-400">Age: {s.age || '5y'}</span>
                      </div>
                    </div>
                  </div>
                  <span className={`text-[10px] font-extrabold px-2.5 py-1 rounded-full ${
                    s.level === 'LEVEL_2' ? 'bg-orange-50 text-orange-700 border border-orange-200' : 'bg-blue-50 text-blue-700 border border-blue-200'
                  }`}>
                    {s.level === 'LEVEL_2' ? 'Level 2 Phonics' : 'Level 1 Phonics'}
                  </span>
                </Card.Header>

                <Card.Content className="space-y-3.5 text-xs p-4">
                  {/* Student Login Credentials Box */}
                  <div className="p-3 bg-slate-50/80 rounded-xl border border-slate-200/60 space-y-1.5">
                    <div className="flex items-center justify-between text-[11px] font-bold text-slate-700">
                      <span className="flex items-center gap-1 text-slate-600">
                        <Lock className="w-3.5 h-3.5 text-brand-blue" /> Student Login
                      </span>
                      <span className="text-emerald-700 font-extrabold bg-emerald-100/70 px-1.5 py-0.5 rounded text-[10px]">
                        Active
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-600">
                      <span className="font-medium text-slate-400">Login ID/Email: </span>
                      <strong className="text-slate-800 select-all font-mono">{s.email || s.studentId}</strong>
                    </div>
                  </div>

                  {/* 1-to-1 Parent Account Section */}
                  <div className={`p-3.5 rounded-xl border space-y-2 ${
                    hasParent ? 'bg-emerald-50/50 border-emerald-200/70' : 'bg-amber-50/50 border-amber-200/80'
                  }`}>
                    <div className="flex items-center justify-between">
                      <span className={`text-[11px] font-extrabold flex items-center gap-1.5 ${
                        hasParent ? 'text-emerald-800' : 'text-amber-800'
                      }`}>
                        <Shield className="w-3.5 h-3.5" />
                        {hasParent ? 'Linked Parent Account (1-to-1)' : 'Parent Account Required'}
                      </span>
                      <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded ${
                        hasParent ? 'bg-emerald-200/60 text-emerald-900' : 'bg-amber-200/70 text-amber-900'
                      }`}>
                        {hasParent ? '✓ Active Login' : 'No Account Yet'}
                      </span>
                    </div>

                    {hasParent ? (
                      <div className="space-y-1 text-[11px] text-slate-700">
                        <p><span className="text-slate-400 font-medium">Parent:</span> <strong>{s.parentName}</strong></p>
                        <p><span className="text-slate-400 font-medium">Parent Login:</span> <strong className="font-mono text-slate-800">{s.parentEmail || s.phone}</strong></p>
                        <p className="text-[10px] text-emerald-700 font-medium pt-0.5 flex items-center gap-1">
                          <Check className="w-3 h-3" /> Dedicated portal: Only this parent can view {s.name}.
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        <p className="text-[11px] text-amber-900 leading-snug">
                          Student profile is ready. Create the single parent login credentials for <strong>{s.name}</strong>.
                        </p>
                        <button
                          type="button"
                          onClick={() => openParentModalForStudent(s)}
                          className="w-full inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-extrabold text-xs shadow-sm transition-colors"
                        >
                          <UserPlus className="w-3.5 h-3.5" /> + Create Parent Account
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Contact Action */}
                  <div className="pt-1">
                    <a
                      href={getWhatsAppLink(`Hello ${s.parentName || 'Parent'}, regarding ${s.name}'s phonics sessions at VIJI PHONICS ACADEMY...`)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-full inline-flex items-center justify-center gap-1.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs transition-colors"
                    >
                      <MessageSquare className="w-3.5 h-3.5 text-emerald-600" /> WhatsApp Message ({s.phone})
                    </a>
                  </div>
                </Card.Content>
              </Card>
            );
          })}
        </div>
      )}

      {/* ENROLL STUDENT MODAL */}
      {isEnrollModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto border border-slate-100">
            <div className="flex justify-between items-center border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-lg font-bold text-slate-900">Enroll New Phonics Learner</h3>
                <p className="text-xs text-slate-500">Create student profile and initial login credentials</p>
              </div>
              <button onClick={() => setIsEnrollModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <XCircle className="w-5 h-5" />
              </button>
            </div>

            {enrollError && (
              <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                {enrollError}
              </div>
            )}

            <form onSubmit={handleEnrollSubmit} className="space-y-3.5 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Student Full Name *</label>
                  <input
                    required
                    type="text"
                    value={studentName}
                    onChange={(e) => {
                      setStudentName(e.target.value);
                      if (!studentEmail.includes('@') || studentEmail.startsWith('student.')) {
                        const clean = e.target.value.toLowerCase().replace(/[^a-z0-9]/g, '');
                        if (clean) setStudentEmail(`${clean}@vijiskids.com`);
                      }
                    }}
                    placeholder="Child's Name"
                    className="w-full p-2.5 rounded-xl border border-slate-200"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Student ID *</label>
                  <input
                    required
                    type="text"
                    value={studentIdInput}
                    onChange={(e) => setStudentIdInput(e.target.value)}
                    className="w-full p-2.5 rounded-xl border border-slate-200 font-bold text-brand-navy"
                  />
                </div>
              </div>

              {/* Login Credentials Group */}
              <div className="p-3.5 bg-slate-50 rounded-2xl border border-slate-200/80 space-y-3">
                <div className="flex items-center gap-1.5 text-slate-800 font-bold text-xs">
                  <Lock className="w-3.5 h-3.5 text-brand-blue" /> Student Login Credentials
                </div>
                <div>
                  <label className="font-bold text-slate-600 block mb-1">Login Email / Identifier *</label>
                  <input
                    required
                    type="email"
                    value={studentEmail}
                    onChange={(e) => setStudentEmail(e.target.value)}
                    placeholder="learner@vijiskids.com"
                    className="w-full p-2.5 rounded-xl border border-slate-200 bg-white font-mono"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-600 block mb-1">Initial Password *</label>
                  <div className="relative">
                    <input
                      required
                      type={showStudentPassword ? 'text' : 'password'}
                      value={studentPassword}
                      onChange={(e) => setStudentPassword(e.target.value)}
                      className="w-full p-2.5 pr-9 rounded-xl border border-slate-200 bg-white font-mono"
                    />
                    <button
                      type="button"
                      onClick={() => setShowStudentPassword(!showStudentPassword)}
                      className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-600"
                    >
                      {showStudentPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  <span className="text-[10px] text-slate-400 mt-1 block">Default: Student@123 (Learner can log in via /student/login)</span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Child Age</label>
                  <input
                    type="text"
                    value={studentAge}
                    onChange={(e) => setStudentAge(e.target.value)}
                    placeholder="e.g. 5 years"
                    className="w-full p-2.5 rounded-xl border border-slate-200"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Contact Phone / WhatsApp</label>
                  <input
                    type="text"
                    value={studentPhone}
                    onChange={(e) => setStudentPhone(e.target.value)}
                    placeholder="Parent/Student phone number"
                    className="w-full p-2.5 rounded-xl border border-slate-200"
                  />
                </div>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Phonics Course Level</label>
                <select
                  value={studentLevel}
                  onChange={(e) => setStudentLevel(e.target.value)}
                  className="w-full p-2.5 rounded-xl border border-slate-200 bg-white"
                >
                  <option value="LEVEL_1">Level 1 — Basic Phonics &amp; Letter Sounds</option>
                  <option value="LEVEL_2">Level 2 — Advanced Sound Blending &amp; Reading</option>
                </select>
              </div>

              <div className="flex gap-2 pt-2 border-t border-slate-100">
                <Button type="button" variant="outline" onClick={() => setIsEnrollModalOpen(false)} className="flex-1 rounded-xl">
                  Cancel
                </Button>
                <Button type="submit" disabled={enrollSubmitting} className="flex-1 bg-brand-navy text-white rounded-xl font-bold">
                  {enrollSubmitting ? 'Creating Profile...' : 'Save Student Profile'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CREATE 1-TO-1 PARENT ACCOUNT MODAL */}
      {selectedStudentForParent && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto border border-slate-100">
            <div className="flex justify-between items-center border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-lg font-bold text-slate-900">Create Parent Login Account</h3>
                <p className="text-xs text-slate-500">Exclusively for {selectedStudentForParent.name} ({selectedStudentForParent.studentId})</p>
              </div>
              <button onClick={() => setSelectedStudentForParent(null)} className="text-slate-400 hover:text-slate-600">
                <XCircle className="w-5 h-5" />
              </button>
            </div>

            {/* 1-to-1 Rule Alert */}
            <div className="p-3 bg-blue-50 border border-blue-200 text-blue-900 rounded-2xl text-xs space-y-1">
              <div className="font-bold flex items-center gap-1.5 text-blue-800">
                <Shield className="w-4 h-4 text-blue-600" />
                1-to-1 Privacy Link Enforced
              </div>
              <p className="text-[11px] leading-relaxed text-blue-700">
                Each student has only <strong>one parent login</strong>. When this parent logs in at <code>/parent/login</code>, they will exclusively see {selectedStudentForParent.name}'s attendance, classes, and progress reports.
              </p>
            </div>

            {parentError && (
              <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                {parentError}
              </div>
            )}

            <form onSubmit={handleCreateParentSubmit} className="space-y-3.5 text-xs">
              <div>
                <label className="font-bold text-slate-700 block mb-1">Parent Full Name *</label>
                <input
                  required
                  type="text"
                  value={parentName}
                  onChange={(e) => setParentName(e.target.value)}
                  placeholder="Enter parent's full name"
                  className="w-full p-2.5 rounded-xl border border-slate-200"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Parent Login Email *</label>
                <input
                  required
                  type="email"
                  value={parentEmail}
                  onChange={(e) => setParentEmail(e.target.value)}
                  placeholder="Enter parent's email address"
                  className="w-full p-2.5 rounded-xl border border-slate-200 font-mono"
                />
                <span className="text-[10px] text-slate-400 mt-1 block">Used by parent to log in at /parent/login</span>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Parent Password *</label>
                <div className="relative">
                  <input
                    required
                    type={showParentPassword ? 'text' : 'password'}
                    value={parentPassword}
                    onChange={(e) => setParentPassword(e.target.value)}
                    className="w-full p-2.5 pr-9 rounded-xl border border-slate-200 font-mono"
                  />
                  <button
                    type="button"
                    onClick={() => setShowParentPassword(!showParentPassword)}
                    className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-600"
                  >
                    {showParentPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                <span className="text-[10px] text-slate-400 mt-1 block">Default: Parent@123</span>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Parent WhatsApp / Phone *</label>
                  <input
                    required
                    type="text"
                    value={parentPhone}
                    onChange={(e) => setParentPhone(e.target.value)}
                    className="w-full p-2.5 rounded-xl border border-slate-200"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Occupation / Relation</label>
                  <input
                    type="text"
                    value={parentOccupation}
                    onChange={(e) => setParentOccupation(e.target.value)}
                    placeholder="Mother / Father"
                    className="w-full p-2.5 rounded-xl border border-slate-200"
                  />
                </div>
              </div>

              <div className="flex gap-2 pt-2 border-t border-slate-100">
                <Button type="button" variant="outline" onClick={() => setSelectedStudentForParent(null)} className="flex-1 rounded-xl">
                  Cancel
                </Button>
                <Button type="submit" disabled={parentSubmitting} className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold">
                  {parentSubmitting ? 'Creating Parent Login...' : 'Create & Link Parent Login'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* STUDENT CREDENTIALS SUCCESS DIALOG */}
      {createdStudentCredentials && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4 border border-slate-100 animate-in fade-in">
            <div className="flex items-center gap-3 border-b border-slate-100 pb-3">
              <div className="w-10 h-10 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
                <Check className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900">Student Profile Created!</h3>
                <p className="text-xs text-slate-500">{createdStudentCredentials.studentName}</p>
              </div>
            </div>

            <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 space-y-2 text-xs">
              <div className="flex justify-between items-center">
                <span className="text-slate-500">Student ID:</span>
                <strong className="font-mono text-brand-navy">{createdStudentCredentials.studentId}</strong>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-500">Login Email:</span>
                <strong className="font-mono text-slate-800">{createdStudentCredentials.email}</strong>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-500">Login Password:</span>
                <strong className="font-mono text-slate-800">{createdStudentCredentials.password}</strong>
              </div>
              <button
                type="button"
                onClick={() => copyToClipboard(`Student: ${createdStudentCredentials.studentName}\nID: ${createdStudentCredentials.studentId}\nEmail: ${createdStudentCredentials.email}\nPassword: ${createdStudentCredentials.password}\nLogin URL: ${window.location.origin}/student/login`)}
                className="w-full mt-2 py-1.5 bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 font-bold rounded-xl text-[11px] flex items-center justify-center gap-1.5 transition-colors"
              >
                <Copy className="w-3.5 h-3.5 text-slate-500" /> Copy Login Credentials
              </button>
            </div>

            <div className="p-3 bg-amber-50 border border-amber-200 text-amber-900 rounded-xl text-xs space-y-1">
              <p className="font-bold flex items-center gap-1 text-amber-800">
                <CheckCircle className="w-3.5 h-3.5 text-amber-600" /> Next Step: Parent Account
              </p>
              <p className="text-[11px] text-amber-700">
                Now that {createdStudentCredentials.studentName}'s profile is created, you can create the single parent login account for this student.
              </p>
            </div>

            <div className="flex gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setCreatedStudentCredentials(null)}
                className="flex-1 rounded-xl text-xs"
              >
                Done for Now
              </Button>
              <Button
                type="button"
                onClick={() => {
                  const studentObj = createdStudentCredentials.rawStudentObj || {
                    id: createdStudentCredentials.studentId,
                    studentId: createdStudentCredentials.studentId,
                    name: createdStudentCredentials.studentName,
                    phone: '8220853392',
                  };
                  setCreatedStudentCredentials(null);
                  openParentModalForStudent(studentObj);
                }}
                className="flex-1 bg-brand-navy text-white font-bold rounded-xl text-xs flex items-center justify-center gap-1"
              >
                <UserPlus className="w-3.5 h-3.5 text-brand-yellow" /> Create Parent Login
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

// ==========================================
// 3. TEACHER MEETINGS (Quick Session Launcher)
// ==========================================
export const TeacherMeetings: React.FC = () => {
  const [classes, setClasses] = useState<LiveClass[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchLiveClasses({ timeFilter: 'upcoming' })
      .then(setClasses)
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  const handleLaunch = async (id: string) => {
    try {
      const data = await joinLiveClass(id);
      window.open(data.meetingUrl, '_blank', 'noopener,noreferrer');
    } catch (err: any) {
      alert(err.message || 'Failed to launch class');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Live Video Classrooms</h1>
        <p className="text-sm text-slate-500 mt-1">Start and control your live Zoom and Google Meet classrooms.</p>
      </div>

      {loading ? (
        <div className="p-8 text-center text-slate-500">Loading meeting rooms...</div>
      ) : classes.length === 0 ? (
        <div className="p-8 text-center bg-white rounded-2xl border border-slate-100 text-slate-500">
          No active or upcoming meeting rooms found.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {classes.map((cls) => {
            const isMeet = cls.platform === 'GOOGLE_MEET';
            const countdown = getLiveClassCountdown(cls.scheduledStart, cls.scheduledEnd, cls.status);

            return (
              <Card
                key={cls.id}
                className={`border-l-4 ${isMeet ? 'border-l-emerald-500' : 'border-l-brand-blue'}`}
              >
                <Card.Content className="p-6 space-y-4">
                  <div className="flex items-center justify-between">
                    <span className={`px-2.5 py-1 text-xs font-bold rounded-full ${countdown.badgeClass}`}>
                      {countdown.label}
                    </span>
                    <Video className={`w-6 h-6 ${isMeet ? 'text-emerald-600' : 'text-brand-blue'}`} />
                  </div>
                  <div>
                    <h3 className="text-lg font-bold text-slate-900">{cls.title}</h3>
                    <p className="text-xs text-slate-500 mt-1">
                      {formatLocalDateTime(cls.scheduledStart)} • {formatLocalTimeRange(cls.scheduledStart, cls.scheduledEnd)}
                    </p>
                  </div>
                  <button
                    onClick={() => handleLaunch(cls.id)}
                    className={`inline-flex items-center gap-2 px-5 py-2.5 text-white font-bold text-xs rounded-xl shadow-sm transition-all ${
                      isMeet ? 'bg-emerald-600 hover:bg-emerald-700' : 'bg-brand-navy hover:bg-brand-navy/90'
                    }`}
                  >
                    <Video className="w-4 h-4" /> Start {isMeet ? 'Google Meet' : 'Zoom'} Room
                  </button>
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
// 4. TEACHER ATTENDANCE (8 Classes Per Month • 2 Classes / Week Tracker)
// ==========================================
export const TeacherAttendance: React.FC = () => {
  const [attendanceRecords, setAttendanceRecords] = useState<any[]>([]);
  const [scheduleMeta, setScheduleMeta] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [viewMode, setViewMode] = useState<'MATRIX' | 'SESSION_DETAIL'>('MATRIX');
  const [activeSessionNumber, setActiveSessionNumber] = useState<number>(1);

  // Edit Topic & Timings Modal State
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editingSession, setEditingSession] = useState<{
    sessionNumber: number;
    title: string;
    dayName: string;
    date: string;
    timings: string;
    topic: string;
  } | null>(null);
  const [savingSessionMeta, setSavingSessionMeta] = useState(false);

  // Month state (defaults to current month YYYY-MM e.g. "2026-10")
  const now = new Date();
  const currentMonthStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const [selectedMonth, setSelectedMonth] = useState(currentMonthStr);

  const PHONICS_TOPIC_PRESETS = [
    'Letter Sounds & Short Vowels (/a/, /i/, /u/)',
    'Short Vowels (/o/, /e/) & 2-Letter Sound Blending',
    'Consonant Digraphs (/sh/, /ch/, /th/) Differentiation',
    'Blending CVC Words & Word Family Rhyming',
    'Long Vowels & Magic "e" Rule (Silent E)',
    'Consonant Blends (/bl/, /cl/, /st/, /tr/) Mastery',
    'Diphthongs (/oi/, /ou/, /ai/) & Sight Word Fluency',
    'Decodable Story Reading & Monthly Phonics Fluency Assessment',
  ];

  const fetchMonthlyData = async (month: string) => {
    try {
      setLoading(true);
      const token = getMemoryToken();
      const res = await fetch(`/api/attendance/monthly?month=${month}`, {
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
      });
      const json = await res.json();
      if (json.success && json.data) {
        const records = json.data.records || [];
        setAttendanceRecords(records);

        if (json.data.scheduleMeta && json.data.scheduleMeta.length > 0) {
          setScheduleMeta(json.data.scheduleMeta);
        } else if (records.length > 0 && records[0].sessions) {
          setScheduleMeta(records[0].sessions);
        }
      }
    } catch (err) {
      console.error('Error fetching monthly attendance:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMonthlyData(selectedMonth);
  }, [selectedMonth]);

  // Handle cycling status on click: PRESENT -> ABSENT -> LATE -> UPCOMING -> PRESENT
  const cycleSessionStatus = (studentId: string, sessionNumber: number) => {
    setAttendanceRecords((prev) =>
      prev.map((rec) => {
        if (rec.studentId !== studentId) return rec;

        const updatedSessions = rec.sessions.map((sess: any) => {
          if (sess.sessionNumber !== sessionNumber) return sess;

          const order: Array<'PRESENT' | 'ABSENT' | 'LATE' | 'UPCOMING'> = ['PRESENT', 'ABSENT', 'LATE', 'UPCOMING'];
          const currentIdx = order.indexOf(sess.status);
          const nextStatus = order[(currentIdx + 1) % order.length];
          return { ...sess, status: nextStatus };
        });

        const attended = updatedSessions.filter((s: any) => s.status === 'PRESENT' || s.status === 'LATE').length;
        const held = updatedSessions.filter((s: any) => s.status !== 'UPCOMING').length;
        const pct = held > 0 ? Math.round((attended / held) * 100) : 100;

        return {
          ...rec,
          sessions: updatedSessions,
          attendedCount: attended,
          totalHeld: held,
          attendancePercentage: pct,
          status: pct >= 85 ? 'EXCELLENT' : pct >= 70 ? 'GOOD' : 'ATTENTION_NEEDED',
        };
      })
    );
  };

  const handleUpdateStudentNote = (studentId: string, sessionNumber: number, note: string) => {
    setAttendanceRecords((prev) =>
      prev.map((rec) => {
        if (rec.studentId !== studentId) return rec;
        const updatedSessions = rec.sessions.map((sess: any) =>
          sess.sessionNumber === sessionNumber ? { ...sess, notes: note } : sess
        );
        return { ...rec, sessions: updatedSessions };
      })
    );
  };

  const handleSaveAll = async () => {
    try {
      setSaving(true);
      const token = getMemoryToken();
      const res = await fetch('/api/attendance/monthly', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          month: selectedMonth,
          records: attendanceRecords,
        }),
      });

      const json = await res.json();
      if (json.success) {
        setSaveSuccess(true);
        setTimeout(() => setSaveSuccess(false), 3500);
      }
    } catch {
      alert('Failed to save attendance records');
    } finally {
      setSaving(false);
    }
  };

  const handleOpenEditModal = (sessionNumber: number) => {
    // Find metadata from scheduleMeta or first student record
    const meta =
      scheduleMeta.find((s) => s.sessionNumber === sessionNumber) ||
      (attendanceRecords[0]?.sessions?.find((s: any) => s.sessionNumber === sessionNumber) as any);

    if (meta) {
      setEditingSession({
        sessionNumber,
        title: meta.title || `Week ${Math.floor((sessionNumber - 1) / 2) + 1} • Class ${((sessionNumber - 1) % 2) + 1}`,
        dayName: meta.dayName || (sessionNumber % 2 === 1 ? 'Tuesday' : 'Thursday'),
        date: meta.date || '',
        timings: meta.timings || meta.scheduledTime || '04:00 PM - 05:00 PM',
        topic: meta.topic || PHONICS_TOPIC_PRESETS[sessionNumber - 1] || 'Phonics Interactive Practice',
      });
    } else {
      setEditingSession({
        sessionNumber,
        title: `Class ${sessionNumber}`,
        dayName: sessionNumber % 2 === 1 ? 'Tuesday' : 'Thursday',
        date: '',
        timings: '04:00 PM - 05:00 PM',
        topic: PHONICS_TOPIC_PRESETS[sessionNumber - 1] || 'Phonics Interactive Practice',
      });
    }
    setIsEditModalOpen(true);
  };

  const handleSaveSessionMeta = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingSession) return;

    try {
      setSavingSessionMeta(true);
      const token = getMemoryToken();
      const res = await fetch('/api/attendance/monthly/session-meta', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          month: selectedMonth,
          sessionNumber: editingSession.sessionNumber,
          topic: editingSession.topic,
          timings: editingSession.timings,
          scheduledTime: editingSession.timings,
          date: editingSession.date,
          dayName: editingSession.dayName,
        }),
      });

      const json = await res.json();
      if (json.success) {
        // Update local scheduleMeta
        setScheduleMeta((prev) =>
          prev.map((s) =>
            s.sessionNumber === editingSession.sessionNumber
              ? {
                  ...s,
                  topic: editingSession.topic,
                  timings: editingSession.timings,
                  scheduledTime: editingSession.timings,
                  date: editingSession.date,
                  dayName: editingSession.dayName,
                }
              : s
          )
        );

        // Update all student records locally
        setAttendanceRecords((prev) =>
          prev.map((rec) => ({
            ...rec,
            sessions: rec.sessions.map((sess: any) =>
              sess.sessionNumber === editingSession.sessionNumber
                ? {
                    ...sess,
                    topic: editingSession.topic,
                    timings: editingSession.timings,
                    scheduledTime: editingSession.timings,
                    date: editingSession.date,
                    dayName: editingSession.dayName,
                  }
                : sess
            ),
          }))
        );

        setIsEditModalOpen(false);
      } else {
        alert(json.message || 'Failed to update session details');
      }
    } catch (err) {
      console.error('Error updating session meta:', err);
      alert('Error updating session details');
    } finally {
      setSavingSessionMeta(false);
    }
  };

  // Change month by delta (-1 or +1)
  const adjustMonth = (delta: number) => {
    const [y, m] = selectedMonth.split('-').map(Number);
    const date = new Date(y, m - 1 + delta, 1);
    const newMonthStr = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
    setSelectedMonth(newMonthStr);
  };

  const formatMonthTitle = (monthStr: string) => {
    const [y, m] = monthStr.split('-').map(Number);
    const date = new Date(y, m - 1, 1);
    return date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  };

  const formatDateDisplay = (dateStr?: string) => {
    if (!dateStr) return 'TBD';
    try {
      const parts = dateStr.split('-');
      if (parts.length === 3) {
        const d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
        return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
      }
      return dateStr;
    } catch {
      return dateStr;
    }
  };

  // Active session for the detailed view
  const currentDetailMeta =
    scheduleMeta.find((s) => s.sessionNumber === activeSessionNumber) ||
    (attendanceRecords[0]?.sessions?.find((s: any) => s.sessionNumber === activeSessionNumber) as any) || {
      sessionNumber: activeSessionNumber,
      title: `Week ${Math.floor((activeSessionNumber - 1) / 2) + 1} • Class ${((activeSessionNumber - 1) % 2) + 1}`,
      dayName: activeSessionNumber % 2 === 1 ? 'Tuesday' : 'Thursday',
      date: '2026-10-06',
      timings: '04:00 PM - 05:00 PM',
      topic: PHONICS_TOPIC_PRESETS[activeSessionNumber - 1] || 'Phonics Interactive Practice',
    };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold text-slate-900">Monthly Attendance Tracker</h1>
            <span className="text-[11px] font-extrabold bg-blue-100 text-blue-800 px-2.5 py-0.5 rounded-full">
              8 Classes / Month • 2 / Week
            </span>
          </div>
          <p className="text-sm text-slate-500 mt-1">
            Standard schedule: 2 classes per week (Tuesday &amp; Thursday) across 4 weeks with scheduled topic &amp; timings.
          </p>
        </div>

        {/* View Mode & Actions */}
        <div className="flex flex-wrap items-center gap-3">
          {/* View Mode Switcher */}
          <div className="flex bg-slate-100 p-1 rounded-xl border border-slate-200 text-xs font-bold">
            <button
              onClick={() => setViewMode('MATRIX')}
              className={`px-3 py-1.5 rounded-lg transition-all ${
                viewMode === 'MATRIX'
                  ? 'bg-white text-brand-navy shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Matrix Grid
            </button>
            <button
              onClick={() => setViewMode('SESSION_DETAIL')}
              className={`px-3 py-1.5 rounded-lg transition-all ${
                viewMode === 'SESSION_DETAIL'
                  ? 'bg-white text-brand-navy shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Session Details
            </button>
          </div>

          {/* Month Selector */}
          <div className="flex items-center bg-slate-100 rounded-xl p-1 border border-slate-200">
            <button
              onClick={() => adjustMonth(-1)}
              className="p-1.5 hover:bg-white rounded-lg text-slate-600 transition-colors"
              title="Previous Month"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="px-3 text-xs font-bold text-slate-800 font-mono select-none">
              {formatMonthTitle(selectedMonth)}
            </span>
            <button
              onClick={() => adjustMonth(1)}
              className="p-1.5 hover:bg-white rounded-lg text-slate-600 transition-colors"
              title="Next Month"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <Button
            onClick={handleSaveAll}
            disabled={saving || loading}
            className="bg-brand-navy hover:bg-slate-800 text-white font-bold rounded-xl text-xs py-2 px-4 shadow-sm"
          >
            {saving ? 'Saving...' : 'Save Attendance'}
          </Button>
        </div>
      </div>

      {saveSuccess && (
        <div className="p-4 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl text-xs font-bold flex items-center gap-2">
          <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />
          Monthly 8-class attendance records saved successfully!
        </div>
      )}

      {/* Curriculum Summary Metric Badges */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-2xl border border-slate-100 shadow-sm">
          <span className="text-xs font-bold text-slate-400 uppercase">Enrolled Students</span>
          <p className="text-2xl font-black text-slate-800 mt-1">{attendanceRecords.length}</p>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-slate-100 shadow-sm">
          <span className="text-xs font-bold text-slate-400 uppercase">Monthly Curriculum</span>
          <p className="text-2xl font-black text-brand-navy mt-1">8 Classes</p>
          <span className="text-[10px] text-slate-500">2 Sessions / Week</span>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-slate-100 shadow-sm">
          <span className="text-xs font-bold text-slate-400 uppercase">Standard Timings</span>
          <p className="text-lg font-black text-emerald-700 mt-1.5">Tue &amp; Thu</p>
          <span className="text-[10px] text-slate-500">4:00 PM - 5:00 PM</span>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-slate-100 shadow-sm">
          <span className="text-xs font-bold text-slate-400 uppercase">Avg Attendance</span>
          <p className="text-2xl font-black text-brand-blue mt-1">
            {attendanceRecords.length > 0
              ? `${Math.round(
                  attendanceRecords.reduce((acc, r) => acc + (r.attendancePercentage || 0), 0) /
                    attendanceRecords.length
                )}%`
              : '100%'}
          </p>
        </div>
      </div>

      {/* 8-CLASSES CURRICULUM & TOPICS RIBBON */}
      <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm space-y-3">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2">
          <div className="flex items-center gap-2">
            <span className="p-1.5 bg-brand-yellow/30 text-brand-navy rounded-lg">
              <BookOpen className="w-4 h-4" />
            </span>
            <h3 className="font-bold text-slate-900 text-sm">
              Monthly 8-Classes Syllabus &amp; Timings Schedule
            </h3>
          </div>
          <span className="text-xs text-slate-400 font-medium">
            Click any class card or pen icon to edit that day's Topic, Date, and Timings.
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {Array.from({ length: 8 }).map((_, i) => {
            const sessNum = i + 1;
            const meta =
              scheduleMeta.find((s) => s.sessionNumber === sessNum) ||
              (attendanceRecords[0]?.sessions?.find((s: any) => s.sessionNumber === sessNum) as any) || {
                sessionNumber: sessNum,
                title: `Week ${Math.floor(i / 2) + 1} • Class ${(i % 2) + 1}`,
                dayName: i % 2 === 0 ? 'Tuesday' : 'Thursday',
                date: '',
                timings: '04:00 PM - 05:00 PM',
                topic: PHONICS_TOPIC_PRESETS[i],
              };

            const isSelected = viewMode === 'SESSION_DETAIL' && activeSessionNumber === sessNum;

            return (
              <div
                key={sessNum}
                onClick={() => {
                  setActiveSessionNumber(sessNum);
                }}
                className={`p-3.5 rounded-xl border transition-all text-left relative group cursor-pointer ${
                  isSelected
                    ? 'border-brand-blue bg-blue-50/60 ring-2 ring-brand-blue/20'
                    : 'border-slate-200/80 hover:border-brand-navy/30 hover:bg-slate-50/50 bg-white'
                }`}
              >
                <div className="flex justify-between items-start gap-1">
                  <div className="flex items-center gap-1.5">
                    <span className="w-5 h-5 rounded-full bg-brand-navy text-white text-[10px] font-black inline-flex items-center justify-center">
                      C{sessNum}
                    </span>
                    <span className="text-[11px] font-extrabold text-slate-800">
                      {meta.dayName || (sessNum % 2 === 1 ? 'Tuesday' : 'Thursday')}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleOpenEditModal(sessNum);
                    }}
                    title="Edit Topic & Timings"
                    className="p-1 rounded text-slate-400 hover:text-brand-navy hover:bg-slate-200 transition-colors"
                  >
                    <Edit className="w-3 h-3" />
                  </button>
                </div>

                <div className="flex items-center gap-2 mt-1.5 text-[10px] text-slate-500 font-semibold">
                  <span className="inline-flex items-center gap-1 bg-slate-100 px-1.5 py-0.5 rounded text-slate-700">
                    <Calendar className="w-3 h-3 text-slate-400" />
                    {formatDateDisplay(meta.date)}
                  </span>
                  <span className="inline-flex items-center gap-1 bg-slate-100 px-1.5 py-0.5 rounded text-slate-700">
                    <Clock className="w-3 h-3 text-slate-400" />
                    {meta.timings || meta.scheduledTime || '4-5 PM'}
                  </span>
                </div>

                <div className="mt-2">
                  <p className="text-[11px] font-bold text-slate-900 line-clamp-2 leading-snug">
                    {meta.topic || PHONICS_TOPIC_PRESETS[i] || 'Interactive Phonics Workshop'}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* MATRIX VIEW */}
      {viewMode === 'MATRIX' && (
        <Card>
          <Card.Header className="border-b border-slate-100 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2">
            <div>
              <h3 className="font-bold text-slate-900 text-sm">Learner Attendance Matrix (8 Classes)</h3>
              <p className="text-xs text-slate-500">
                Each class displays the scheduled date, topic, and timings. Click cell to cycle: Present → Absent → Late → Upcoming
              </p>
            </div>
            <div className="flex items-center gap-2 text-[11px] font-bold">
              <span className="inline-flex items-center gap-1 text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded">
                <span className="w-2 h-2 rounded-full bg-emerald-600"></span> Present
              </span>
              <span className="inline-flex items-center gap-1 text-amber-700 bg-amber-50 px-2 py-0.5 rounded">
                <span className="w-2 h-2 rounded-full bg-amber-500"></span> Late
              </span>
              <span className="inline-flex items-center gap-1 text-rose-700 bg-rose-50 px-2 py-0.5 rounded">
                <span className="w-2 h-2 rounded-full bg-rose-600"></span> Absent
              </span>
              <span className="inline-flex items-center gap-1 text-slate-500 bg-slate-100 px-2 py-0.5 rounded">
                <span className="w-2 h-2 rounded-full bg-slate-400"></span> Upcoming
              </span>
            </div>
          </Card.Header>

          <Card.Content className="p-0 overflow-x-auto">
            {loading ? (
              <div className="p-12 text-center text-slate-500 text-xs">
                <div className="animate-spin rounded-full h-8 w-8 border-4 border-brand-yellow border-t-brand-navy mx-auto mb-3"></div>
                Loading monthly attendance records...
              </div>
            ) : attendanceRecords.length === 0 ? (
              <div className="p-12 text-center text-slate-400 text-xs">
                No students enrolled for this month.
              </div>
            ) : (
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold uppercase text-[11px]">
                    <th className="p-3.5 min-w-[170px]">Learner Details</th>
                    {/* 8 Classes Headers with Date, Timings & Topic */}
                    {Array.from({ length: 8 }).map((_, i) => {
                      const sessNum = i + 1;
                      const meta =
                        scheduleMeta.find((s) => s.sessionNumber === sessNum) ||
                        (attendanceRecords[0]?.sessions?.find((s: any) => s.sessionNumber === sessNum) as any) || {
                          sessionNumber: sessNum,
                          dayName: i % 2 === 0 ? 'Tue' : 'Thu',
                          date: '',
                          timings: '4-5 PM',
                          topic: PHONICS_TOPIC_PRESETS[i],
                        };

                      return (
                        <th
                          key={sessNum}
                          className="p-2 border-l border-slate-200 min-w-[95px] max-w-[110px] text-center bg-slate-100/60"
                        >
                          <div className="flex items-center justify-between gap-1 mb-0.5">
                            <span className="font-extrabold text-brand-navy text-[11px]">
                              C{sessNum} • {meta.dayName?.slice(0, 3) || (sessNum % 2 === 1 ? 'Tue' : 'Thu')}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleOpenEditModal(sessNum)}
                              title="Edit Topic & Timings"
                              className="text-slate-400 hover:text-brand-navy"
                            >
                              <Edit className="w-2.5 h-2.5" />
                            </button>
                          </div>
                          <div className="text-[10px] font-semibold text-slate-500">
                            {formatDateDisplay(meta.date)}
                          </div>
                          <div className="text-[9px] text-emerald-700 font-mono">
                            {meta.timings || meta.scheduledTime || '4:00 PM'}
                          </div>
                          <div
                            title={meta.topic}
                            className="text-[9px] text-slate-600 font-normal truncate mt-0.5 bg-white/70 px-1 py-0.5 rounded border border-slate-200"
                          >
                            {meta.topic || 'Phonics'}
                          </div>
                        </th>
                      );
                    })}
                    <th className="p-3.5 text-center border-l border-slate-200 min-w-[110px]">Monthly Score</th>
                    <th className="p-3.5 text-right min-w-[110px]">WhatsApp Report</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-medium">
                  {attendanceRecords.map((rec) => {
                    return (
                      <tr key={rec.studentId} className="hover:bg-slate-50/70 transition-colors">
                        <td className="p-3.5">
                          <p className="font-bold text-slate-900 text-xs">{rec.studentName}</p>
                          <div className="flex items-center gap-1.5 mt-0.5">
                            <span className="text-[10px] font-extrabold text-brand-navy bg-slate-100 px-1.5 py-0.2 rounded">
                              {rec.studentIdNumber}
                            </span>
                            <span className="text-[10px] text-slate-400">
                              {rec.level === 'LEVEL_2' ? 'Level 2' : 'Level 1'}
                            </span>
                          </div>
                        </td>

                        {/* 8 Classes Buttons */}
                        {rec.sessions.map((sess: any) => {
                          const statusClass =
                            sess.status === 'PRESENT'
                              ? 'bg-emerald-600 text-white hover:bg-emerald-700 shadow-xs'
                              : sess.status === 'LATE'
                              ? 'bg-amber-500 text-white hover:bg-amber-600 shadow-xs'
                              : sess.status === 'ABSENT'
                              ? 'bg-rose-600 text-white hover:bg-rose-700 shadow-xs'
                              : 'bg-slate-100 text-slate-500 hover:bg-slate-200';

                          const statusSymbol =
                            sess.status === 'PRESENT'
                              ? '✓'
                              : sess.status === 'LATE'
                              ? '⏱'
                              : sess.status === 'ABSENT'
                              ? '✗'
                              : '—';

                          return (
                            <td key={sess.sessionNumber} className="p-2 text-center border-l border-slate-200">
                              <button
                                type="button"
                                onClick={() => cycleSessionStatus(rec.studentId, sess.sessionNumber)}
                                title={`Class ${sess.sessionNumber} (${sess.date || sess.dayName})\nTimings: ${sess.timings || sess.scheduledTime || '4:00 PM - 5:00 PM'}\nTopic: ${sess.topic || 'Phonics'}\nStatus: ${sess.status}\n(Click to cycle status)`}
                                className={`w-9 h-8 rounded-xl font-bold text-[11px] transition-all transform active:scale-95 inline-flex items-center justify-center ${statusClass}`}
                              >
                                {statusSymbol}
                              </button>
                            </td>
                          );
                        })}

                        {/* Summary Score */}
                        <td className="p-3.5 text-center border-l border-slate-200">
                          <div className="font-extrabold text-slate-800 text-xs">
                            {rec.attendedCount} / 8
                          </div>
                          <span
                            className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                              rec.status === 'EXCELLENT'
                                ? 'bg-emerald-100 text-emerald-800'
                                : rec.status === 'GOOD'
                                ? 'bg-blue-100 text-blue-800'
                                : 'bg-rose-100 text-rose-800'
                            }`}
                          >
                            {rec.attendancePercentage}%
                          </span>
                        </td>

                        {/* Parent WhatsApp Report */}
                        <td className="p-3.5 text-right">
                          <a
                            href={getWhatsAppLink(
                              `Hello ${rec.parentName || 'Parent'}, here is ${rec.studentName}'s Phonics monthly attendance report for ${formatMonthTitle(selectedMonth)}:\n• Classes Attended: ${rec.attendedCount} / 8 Classes (${rec.attendancePercentage}%)\n• Schedule Standard: 2 Classes / Week (Tue & Thu)\n• Timings: 04:00 PM - 05:00 PM\n• Status: ${rec.status === 'EXCELLENT' ? 'Outstanding Fluency' : 'Good Participation'}\nThank you! — VIJI PHONICS ACADEMY`
                            )}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 py-1 px-2.5 rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 font-bold text-[11px] border border-emerald-200 transition-colors"
                          >
                            <MessageSquare className="w-3 h-3 text-emerald-600" /> Share
                          </a>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </Card.Content>
        </Card>
      )}

      {/* SESSION DETAIL VIEW */}
      {viewMode === 'SESSION_DETAIL' && (
        <div className="space-y-4">
          {/* Active Session Info Box */}
          <div className="bg-brand-navy p-6 rounded-2xl text-white shadow-sm flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
            <div>
              <div className="flex items-center gap-2">
                <span className="px-2.5 py-0.5 bg-brand-yellow text-slate-900 rounded-full font-black text-xs">
                  Class {activeSessionNumber} of 8
                </span>
                <span className="text-xs text-slate-300 font-semibold">
                  Week {Math.floor((activeSessionNumber - 1) / 2) + 1} • {currentDetailMeta.dayName}
                </span>
              </div>
              <h2 className="text-xl font-bold mt-1 text-white">
                {currentDetailMeta.topic || 'Phonics Interactive Practice'}
              </h2>
              <div className="flex items-center gap-4 mt-2 text-xs text-slate-300">
                <span className="flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-brand-yellow" />
                  Date: {formatDateDisplay(currentDetailMeta.date)} ({currentDetailMeta.dayName})
                </span>
                <span className="flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-brand-yellow" />
                  Timings: {currentDetailMeta.timings || currentDetailMeta.scheduledTime || '04:00 PM - 05:00 PM'}
                </span>
              </div>
            </div>

            <Button
              onClick={() => handleOpenEditModal(activeSessionNumber)}
              className="bg-white/10 hover:bg-white/20 text-white border border-white/20 font-bold text-xs py-2 px-4 rounded-xl flex items-center gap-1.5"
            >
              <Edit className="w-3.5 h-3.5 text-brand-yellow" />
              Edit Topic &amp; Timings
            </Button>
          </div>

          {/* Student Roster for this specific session */}
          <Card>
            <Card.Header className="border-b border-slate-100 flex justify-between items-center">
              <div>
                <h3 className="font-bold text-slate-900 text-sm">Learner Attendance for Class {activeSessionNumber}</h3>
                <p className="text-xs text-slate-500">Record individual student presence and lesson remarks for today's session</p>
              </div>
            </Card.Header>

            <Card.Content className="p-0 overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold uppercase text-[11px]">
                    <th className="p-3.5">Learner</th>
                    <th className="p-3.5 text-center">Status</th>
                    <th className="p-3.5">Today's Lesson Remarks</th>
                    <th className="p-3.5 text-right">Quick WhatsApp</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-medium">
                  {attendanceRecords.map((rec) => {
                    const sess = rec.sessions?.find((s: any) => s.sessionNumber === activeSessionNumber) || {
                      status: 'UPCOMING',
                      notes: '',
                    };

                    return (
                      <tr key={rec.studentId} className="hover:bg-slate-50/70 transition-colors">
                        <td className="p-3.5">
                          <p className="font-bold text-slate-900">{rec.studentName}</p>
                          <span className="text-[10px] text-slate-400 font-mono">{rec.studentIdNumber}</span>
                        </td>
                        <td className="p-3.5 text-center">
                          <button
                            type="button"
                            onClick={() => cycleSessionStatus(rec.studentId, activeSessionNumber)}
                            className={`px-3 py-1.5 rounded-xl font-bold text-xs transition-all ${
                              sess.status === 'PRESENT'
                                ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                                : sess.status === 'LATE'
                                ? 'bg-amber-100 text-amber-800 border border-amber-300'
                                : sess.status === 'ABSENT'
                                ? 'bg-rose-100 text-rose-800 border border-rose-300'
                                : 'bg-slate-100 text-slate-600 border border-slate-200'
                            }`}
                          >
                            {sess.status === 'PRESENT' && '✓ Present'}
                            {sess.status === 'LATE' && '⏱ Late'}
                            {sess.status === 'ABSENT' && '✗ Absent'}
                            {sess.status === 'UPCOMING' && '— Upcoming'}
                          </button>
                        </td>
                        <td className="p-3.5">
                          <input
                            type="text"
                            placeholder="e.g. Read CVC words fluently, sound blending mastered"
                            value={sess.notes || ''}
                            onChange={(e) =>
                              handleUpdateStudentNote(rec.studentId, activeSessionNumber, e.target.value)
                            }
                            className="w-full text-xs bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 focus:bg-white focus:outline-none focus:ring-1 focus:ring-brand-blue"
                          />
                        </td>
                        <td className="p-3.5 text-right">
                          <a
                            href={getWhatsAppLink(
                              `Hello ${rec.parentName || 'Parent'}, regarding ${rec.studentName}'s Phonics Class ${activeSessionNumber} on ${formatDateDisplay(currentDetailMeta.date)}:\n• Topic: ${currentDetailMeta.topic}\n• Timings: ${currentDetailMeta.timings || '04:00 PM - 05:00 PM'}\n• Attendance: ${sess.status}\n${sess.notes ? `• Teacher Remark: "${sess.notes}"\n` : ''}Thank you! — VIJI PHONICS ACADEMY`
                            )}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 py-1 px-2.5 rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 font-bold text-[11px] border border-emerald-200"
                          >
                            <MessageSquare className="w-3 h-3 text-emerald-600" /> Share
                          </a>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </Card.Content>
          </Card>
        </div>
      )}

      {/* EDIT CLASS TOPIC & TIMINGS MODAL */}
      {isEditModalOpen && editingSession && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-slate-100 relative">
            <div className="flex justify-between items-center mb-4">
              <div>
                <span className="text-[10px] font-black uppercase text-brand-navy bg-brand-yellow/30 px-2.5 py-0.5 rounded-full">
                  Class {editingSession.sessionNumber} of 8
                </span>
                <h3 className="text-lg font-black text-slate-900 mt-1">
                  Edit Class Topic &amp; Timings
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsEditModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 p-1"
              >
                <XCircle className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveSessionMeta} className="space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3">
                {/* Session Date */}
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Class Date
                  </label>
                  <input
                    type="date"
                    value={editingSession.date}
                    onChange={(e) =>
                      setEditingSession({ ...editingSession, date: e.target.value })
                    }
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-medium focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-blue"
                  />
                </div>

                {/* Day of Week */}
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Day of Week
                  </label>
                  <select
                    value={editingSession.dayName}
                    onChange={(e) =>
                      setEditingSession({ ...editingSession, dayName: e.target.value })
                    }
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-medium focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-blue"
                  >
                    <option value="Tuesday">Tuesday</option>
                    <option value="Thursday">Thursday</option>
                    <option value="Monday">Monday</option>
                    <option value="Wednesday">Wednesday</option>
                    <option value="Friday">Friday</option>
                    <option value="Saturday">Saturday</option>
                    <option value="Sunday">Sunday</option>
                  </select>
                </div>
              </div>

              {/* Class Timings */}
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Class Timings
                </label>
                <input
                  type="text"
                  placeholder="e.g. 04:00 PM - 05:00 PM"
                  value={editingSession.timings}
                  onChange={(e) =>
                    setEditingSession({ ...editingSession, timings: e.target.value })
                  }
                  required
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-medium focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-blue"
                />
                <div className="flex flex-wrap gap-1.5 mt-1.5">
                  {['04:00 PM - 05:00 PM', '05:00 PM - 06:00 PM', '05:30 PM - 06:30 PM', '06:00 PM - 07:00 PM'].map(
                    (t) => (
                      <button
                        type="button"
                        key={t}
                        onClick={() => setEditingSession({ ...editingSession, timings: t })}
                        className="text-[10px] bg-slate-100 hover:bg-slate-200 px-2 py-0.5 rounded text-slate-600 font-mono"
                      >
                        {t}
                      </button>
                    )
                  )}
                </div>
              </div>

              {/* Topic Taught that Day */}
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Topic Taught That Day
                </label>
                <textarea
                  rows={2}
                  placeholder="e.g. Consonant Digraphs: /sh/ and /ch/ Sound Exploration"
                  value={editingSession.topic}
                  onChange={(e) =>
                    setEditingSession({ ...editingSession, topic: e.target.value })
                  }
                  required
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-medium focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-blue"
                />

                {/* Quick Preset Buttons */}
                <div className="mt-2">
                  <p className="text-[10px] font-bold text-slate-400 uppercase mb-1">
                    Quick Syllabus Presets:
                  </p>
                  <div className="flex flex-wrap gap-1 max-h-24 overflow-y-auto pr-1">
                    {PHONICS_TOPIC_PRESETS.map((p) => (
                      <button
                        type="button"
                        key={p}
                        onClick={() => setEditingSession({ ...editingSession, topic: p })}
                        className="text-[10px] bg-blue-50 text-blue-700 hover:bg-blue-100 border border-blue-200 px-2 py-0.5 rounded font-medium text-left truncate max-w-full"
                        title={p}
                      >
                        {p}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setIsEditModalOpen(false)}
                  className="rounded-xl text-xs py-2 px-4"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={savingSessionMeta}
                  className="bg-brand-navy hover:bg-slate-800 text-white font-bold rounded-xl text-xs py-2 px-5"
                >
                  {savingSessionMeta ? 'Saving...' : 'Save Topic & Timings'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

// ==========================================
// 5. TEACHER NOTICES & ANNOUNCEMENTS
// ==========================================
export const TeacherNotices: React.FC = () => {
  const [notices, setNotices] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // New Notice Form State
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [targetAudience, setTargetAudience] = useState<'STUDENTS' | 'ALL'>('STUDENTS');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Edit Modal State
  const [editingNotice, setEditingNotice] = useState<any | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editContent, setEditContent] = useState('');
  const [editAudience, setEditAudience] = useState<'STUDENTS' | 'ALL'>('STUDENTS');
  const [isUpdating, setIsUpdating] = useState(false);

  // Toast / Alert State
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const fetchNotices = async () => {
    try {
      setLoading(true);
      const token = getMemoryToken();
      const res = await fetch('/api/notices', {
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
      });
      if (res.ok) {
        const json = await res.json();
        if (json.success && Array.isArray(json.data)) setNotices(json.data);
      }
    } catch (err) {
      console.error('Error fetching teacher notices:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchNotices();
  }, []);

  const handleCreateNotice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !content.trim()) return;

    try {
      setIsSubmitting(true);
      const token = getMemoryToken();
      const res = await fetch('/api/notices', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          title: title.trim(),
          content: content.trim(),
          targetAudience,
        }),
      });

      const json = await res.json();
      if (res.ok && json.success && json.data) {
        setNotices((prev) => [json.data, ...prev]);
        setTitle('');
        setContent('');
        setToastMessage('✓ Announcement published to students!');
        setTimeout(() => setToastMessage(null), 3000);
      } else {
        alert(json.message || 'Failed to post notice');
      }
    } catch (err) {
      console.error('Error creating notice:', err);
      alert('Network error while posting notice');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleOpenEdit = (notice: any) => {
    setEditingNotice(notice);
    setEditTitle(notice.title || '');
    setEditContent(notice.content || notice.message || '');
    setEditAudience(notice.targetAudience === 'ALL' ? 'ALL' : 'STUDENTS');
  };

  const handleUpdateNotice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingNotice || !editTitle.trim() || !editContent.trim()) return;

    try {
      setIsUpdating(true);
      const token = getMemoryToken();
      const res = await fetch(`/api/notices/${editingNotice.id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          title: editTitle.trim(),
          content: editContent.trim(),
          targetAudience: editAudience,
        }),
      });

      const json = await res.json();
      if (res.ok && json.success && json.data) {
        setNotices((prev) =>
          prev.map((n) => (n.id === editingNotice.id ? { ...n, ...json.data } : n))
        );
        setEditingNotice(null);
        setToastMessage('✓ Notice updated successfully!');
        setTimeout(() => setToastMessage(null), 3000);
      } else {
        alert(json.message || 'Failed to update notice');
      }
    } catch (err) {
      console.error('Error updating notice:', err);
      alert('Network error while updating notice');
    } finally {
      setIsUpdating(false);
    }
  };

  const handleDeleteNotice = async (id: string, noticeTitle: string) => {
    if (!window.confirm(`Are you sure you want to delete notice: "${noticeTitle}"?`)) return;

    const prev = [...notices];
    setNotices((current) => current.filter((n) => n.id !== id));

    try {
      const token = getMemoryToken();
      const res = await fetch(`/api/notices/${id}`, {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
      });

      if (res.ok) {
        setToastMessage('✓ Notice deleted successfully');
        setTimeout(() => setToastMessage(null), 3000);
      } else {
        const err = await res.json().catch(() => null);
        setNotices(prev);
        alert(err?.message || 'Failed to delete notice from server');
      }
    } catch (err) {
      console.error('Error deleting notice:', err);
      setNotices(prev);
      alert('Network error while deleting notice');
    }
  };

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      {/* Toast Alert */}
      {toastMessage && (
        <div className="fixed top-5 right-5 z-50 p-4 rounded-xl shadow-lg border border-emerald-200 bg-emerald-50 text-emerald-900 flex items-center gap-2 animate-in slide-in-from-top-4">
          <CheckCircle className="w-5 h-5 text-emerald-600 shrink-0" />
          <span className="text-xs font-bold">{toastMessage}</span>
        </div>
      )}

      {/* Header */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <span className="text-[10px] font-black uppercase tracking-wider bg-brand-navy/10 text-brand-navy px-2.5 py-0.5 rounded-full">
            Educator Communication Center
          </span>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight mt-1">
            Teacher Notice Board & Student Announcements
          </h1>
          <p className="text-xs text-slate-500 font-medium mt-0.5">
            Publish reminders, sound blend practice notes, and schedule updates directly to your students.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Create Notice Form (5 cols) */}
        <div className="lg:col-span-5 space-y-4">
          <Card className="border border-slate-200 shadow-xs bg-white">
            <Card.Header className="border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-brand-navy text-brand-yellow flex items-center justify-center font-bold">
                  <Send className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-bold text-slate-900 text-sm">Post Notice for Students</h3>
                  <p className="text-[11px] text-slate-500">Visible on student learning dashboards</p>
                </div>
              </div>
            </Card.Header>

            <Card.Content className="pt-4">
              <form onSubmit={handleCreateNotice} className="space-y-4 text-xs">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">
                    Announcement Title <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. Bring Phonics Group 2 Flashcards Tomorrow"
                    className="w-full p-2.5 rounded-xl border border-slate-200 text-xs focus:outline-hidden focus:ring-2 focus:ring-brand-navy/20 font-medium"
                  />
                </div>

                <div>
                  <label className="font-bold text-slate-700 block mb-1">
                    Target Audience <span className="text-rose-500">*</span>
                  </label>
                  <select
                    value={targetAudience}
                    onChange={(e) => setTargetAudience(e.target.value as 'STUDENTS' | 'ALL')}
                    className="w-full p-2.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold focus:outline-hidden focus:ring-2 focus:ring-brand-navy/20 cursor-pointer"
                  >
                    <option value="STUDENTS">🎓 Students Only (Assigned Learners)</option>
                    <option value="ALL">🌐 All Portals (Students, Parents & Staff)</option>
                  </select>
                </div>

                <div>
                  <label className="font-bold text-slate-700 block mb-1">
                    Notice Content & Instructions <span className="text-rose-500">*</span>
                  </label>
                  <textarea
                    rows={4}
                    required
                    value={content}
                    onChange={(e) => setContent(e.target.value)}
                    placeholder="Write detailed practice tips, class guidelines, or homework expectations..."
                    className="w-full p-2.5 rounded-xl border border-slate-200 text-xs focus:outline-hidden focus:ring-2 focus:ring-brand-navy/20 leading-relaxed font-normal"
                  />
                </div>

                <Button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full bg-brand-navy hover:bg-brand-navy/90 text-white font-bold rounded-xl py-2.5 flex items-center justify-center gap-2 cursor-pointer shadow-xs transition-all"
                >
                  <Send className="w-4 h-4 text-brand-yellow" />
                  <span>{isSubmitting ? 'Publishing...' : 'Publish Announcement'}</span>
                </Button>
              </form>
            </Card.Content>
          </Card>
        </div>

        {/* Right: Notices Stream (7 cols) */}
        <div className="lg:col-span-7 space-y-4">
          {loading ? (
            <Card>
              <Card.Content className="p-8 text-center text-slate-400">
                <div className="animate-spin rounded-full h-8 w-8 border-4 border-brand-yellow border-t-brand-navy mx-auto mb-3"></div>
                <p className="text-xs font-bold text-slate-600">Loading notices...</p>
              </Card.Content>
            </Card>
          ) : notices.length === 0 ? (
            <Card>
              <Card.Content className="p-8 text-center bg-white rounded-2xl border border-slate-100 text-slate-400 text-xs space-y-2">
                <Bell className="w-10 h-10 text-slate-300 mx-auto" />
                <p className="font-bold text-slate-700">No Active Notices</p>
                <p className="text-slate-400">Use the form on the left to broadcast an announcement to your students.</p>
              </Card.Content>
            </Card>
          ) : (
            notices.map((n) => (
              <Card key={n.id} className="border border-slate-200/90 hover:border-slate-300 transition-all bg-white shadow-xs">
                <Card.Content className="p-5 space-y-3">
                  <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
                    <span className="text-[10px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-800 border border-blue-200">
                      {n.targetAudience === 'STUDENTS'
                        ? 'Students'
                        : n.targetAudience === 'ALL'
                        ? 'All Portals'
                        : n.targetAudience || 'Notice'}
                    </span>
                    <span className="text-[11px] text-slate-400 font-mono font-medium">
                      {n.date || (n.createdAt ? new Date(n.createdAt).toLocaleDateString() : 'Recent')}
                    </span>
                  </div>

                  <h3 className="font-extrabold text-slate-900 text-base">{n.title}</h3>
                  <p className="text-xs sm:text-sm text-slate-600 leading-relaxed whitespace-pre-line bg-slate-50/70 p-3 rounded-xl border border-slate-100">
                    {n.content || n.message}
                  </p>

                  <div className="pt-2 flex items-center justify-end gap-2 border-t border-slate-100">
                    <button
                      onClick={() => handleOpenEdit(n)}
                      className="px-3 py-1.5 rounded-xl bg-slate-100 text-slate-700 hover:bg-brand-navy hover:text-white font-bold text-xs flex items-center gap-1.5 transition-all cursor-pointer shadow-2xs"
                      title="Edit Notice"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      <span>Edit</span>
                    </button>

                    <button
                      onClick={() => handleDeleteNotice(n.id, n.title)}
                      className="px-3 py-1.5 rounded-xl bg-rose-50 text-rose-700 hover:bg-rose-600 hover:text-white border border-rose-200 font-bold text-xs flex items-center gap-1.5 transition-all cursor-pointer shadow-2xs"
                      title="Delete Notice"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete</span>
                    </button>
                  </div>
                </Card.Content>
              </Card>
            ))
          )}
        </div>
      </div>

      {/* EDIT NOTICE MODAL */}
      {editingNotice && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-lg w-full overflow-hidden">
            <div className="p-5 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-brand-navy text-brand-yellow flex items-center justify-center font-bold">
                  <Pencil className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-extrabold text-slate-900 text-base">Edit Announcement</h3>
                  <p className="text-[11px] text-slate-500">Notice ID: {editingNotice.id}</p>
                </div>
              </div>
              <button
                onClick={() => setEditingNotice(null)}
                className="w-8 h-8 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200 flex items-center justify-center transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleUpdateNotice} className="p-5 space-y-4 text-xs">
              <div>
                <label className="font-bold text-slate-700 block mb-1">
                  Title <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="w-full p-2.5 rounded-xl border border-slate-200 text-xs font-semibold focus:outline-hidden focus:ring-2 focus:ring-brand-navy/20"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">
                  Target Audience <span className="text-rose-500">*</span>
                </label>
                <select
                  value={editAudience}
                  onChange={(e) => setEditAudience(e.target.value as 'STUDENTS' | 'ALL')}
                  className="w-full p-2.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold focus:outline-hidden focus:ring-2 focus:ring-brand-navy/20 cursor-pointer"
                >
                  <option value="STUDENTS">🎓 Students Only (Assigned Learners)</option>
                  <option value="ALL">🌐 All Portals (Students, Parents & Staff)</option>
                </select>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">
                  Notice Details & Instructions <span className="text-rose-500">*</span>
                </label>
                <textarea
                  rows={4}
                  required
                  value={editContent}
                  onChange={(e) => setEditContent(e.target.value)}
                  className="w-full p-2.5 rounded-xl border border-slate-200 text-xs focus:outline-hidden focus:ring-2 focus:ring-brand-navy/20 leading-relaxed font-normal"
                />
              </div>

              <div className="pt-3 flex items-center justify-end gap-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setEditingNotice(null)}
                  disabled={isUpdating}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-100 font-bold text-xs cursor-pointer"
                >
                  Cancel
                </button>
                <Button
                  type="submit"
                  disabled={isUpdating}
                  className="bg-brand-navy hover:bg-brand-navy/90 text-white font-bold rounded-xl px-5 py-2 flex items-center gap-2 cursor-pointer"
                >
                  <Check className="w-4 h-4 text-brand-yellow" />
                  <span>{isUpdating ? 'Saving...' : 'Save & Update'}</span>
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
