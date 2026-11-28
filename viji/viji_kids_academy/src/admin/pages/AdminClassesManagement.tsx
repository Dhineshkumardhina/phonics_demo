import React, { useState, useEffect, useMemo } from 'react';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import {
  Users,
  Plus,
  Video,
  Clock,
  Calendar,
  AlertCircle,
  Trash2,
  Edit,
  CheckCircle,
  RefreshCw,
  Search,
  Copy,
  Check,
  ExternalLink,
  X,
  Share2,
  Eye,
  EyeOff,
} from 'lucide-react';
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
  deleteLiveClass,
  joinLiveClass,
  formatLocalDateTime,
  formatLocalTimeRange,
  getLiveClassCountdown,
  getUserTimezone,
} from '../../services/liveClassService';
import { CourseService } from '../../services/courseService';
import { PhonicsService } from '../../services/phonicsService';
import { getMemoryToken } from '../../api/client';
import type { LmsCourse, ClassTimingSlot } from '../../types/phonics.types';

interface TeacherOption {
  id: string;
  name: string;
}

export const AdminClassesManagement: React.FC = () => {
  const [classes, setClasses] = useState<LiveClass[]>([]);
  const [courses, setCourses] = useState<LmsCourse[]>([]);
  const [teachers, setTeachers] = useState<TeacherOption[]>([
    { id: 'teacher-viji', name: 'Demo Instructor (Academy Director & Lead Trainer)' },
  ]);
  const [timings, setTimings] = useState<ClassTimingSlot[]>(() => PhonicsService.getTimings());
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Filters & Search
  const [activeTab, setActiveTab] = useState<'upcoming' | 'live' | 'past' | 'cancelled' | 'all' | 'timings'>('upcoming');
  const [searchQuery, setSearchQuery] = useState('');
  const [platformFilter, setPlatformFilter] = useState<'ALL' | 'ZOOM' | 'GOOGLE_MEET'>('ALL');
  const [copiedClassId, setCopiedClassId] = useState<string | null>(null);

  // Modals
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isRescheduleOpen, setIsRescheduleOpen] = useState(false);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [selectedClass, setSelectedClass] = useState<LiveClass | null>(null);

  // Form State for Create
  const [courseId, setCourseId] = useState('');
  const [teacherId, setTeacherId] = useState('teacher-viji');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [platform, setPlatform] = useState<LiveClassPlatform>('ZOOM');
  const [meetingUrl, setMeetingUrl] = useState('');
  const [scheduledStart, setScheduledStart] = useState('');
  const [scheduledEnd, setScheduledEnd] = useState('');
  const [maxParticipants, setMaxParticipants] = useState<number>(15);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Reschedule Form State
  const [rescheduleStart, setRescheduleStart] = useState('');
  const [rescheduleEnd, setRescheduleEnd] = useState('');
  const [rescheduleError, setRescheduleError] = useState<string | null>(null);

  // Edit Form State
  const [editTitle, setEditTitle] = useState('');
  const [editPlatform, setEditPlatform] = useState<LiveClassPlatform>('ZOOM');
  const [editMeetingUrl, setEditMeetingUrl] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editError, setEditError] = useState<string | null>(null);

  const userTimezone = getUserTimezone();

  const showToast = (message: string) => {
    setToast(message);
    setTimeout(() => {
      setToast(null);
    }, 3000);
  };

  // Load Classes, Courses, and Teachers
  const loadData = async (isManual = false) => {
    try {
      if (isManual) setRefreshing(true);
      else setLoading(true);
      setError(null);

      const [fetchedClasses, fetchedCoursesRes] = await Promise.allSettled([
        fetchLiveClasses({ timeFilter: 'all' }),
        CourseService.getCourses(),
      ]);

      if (fetchedClasses.status === 'fulfilled') {
        setClasses(fetchedClasses.value);
      } else {
        setClasses([]);
      }

      // Handle courses with fallback to PhonicsService
      let finalCourses: LmsCourse[] = [];
      if (fetchedCoursesRes.status === 'fulfilled' && Array.isArray(fetchedCoursesRes.value) && fetchedCoursesRes.value.length > 0) {
        finalCourses = fetchedCoursesRes.value;
      } else {
        const localCourses = PhonicsService.getCourses();
        finalCourses = localCourses.map((c) => ({
          id: c.id,
          title: c.title,
          code: c.id.toUpperCase().replace('COURSE-', '').replace('PHONICS-', ''),
          level: c.level,
          fee: c.feeAmount || 1000,
          isPublished: true,
          modulesCount: 5,
          lessonsCount: 20,
        })) as any;
      }

      setCourses(finalCourses);
      if (finalCourses.length > 0 && !courseId) {
        setCourseId(finalCourses[0].id);
      }

      // Load teachers
      try {
        const token = getMemoryToken() || localStorage.getItem('token') || localStorage.getItem('access_token');
        const tRes = await fetch('/api/teachers', {
          credentials: 'include',
          headers: {
            'Content-Type': 'application/json',
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
        });
        if (tRes.ok) {
          const tJson = await tRes.json();
          if (tJson.success && Array.isArray(tJson.data) && tJson.data.length > 0) {
            setTeachers(tJson.data.map((t: any) => ({ id: t.id, name: t.name })));
          }
        }
      } catch {
        // use fallback teachers
      }

      if (isManual) {
        showToast('Classes refreshed');
      }
    } catch (err: any) {
      console.error('Error loading live classes:', err);
      setError(err.message || 'Failed to load live classes');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  // Pre-fill tomorrow 4:00 PM - 5:00 PM for new session
  useEffect(() => {
    if (!isCreateOpen) return;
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

    if (courses.length > 0 && !courseId) {
      setCourseId(courses[0].id);
    }
  }, [isCreateOpen, courses, courseId]);

  const [nowTimestamp, setNowTimestamp] = useState(() => Date.now());

  useEffect(() => {
    const timer = setInterval(() => {
      setNowTimestamp(Date.now());
    }, 30000);
    return () => clearInterval(timer);
  }, []);

  // Tab count calculations
  const counts = useMemo(() => {
    return {
      upcoming: classes.filter((c) => c.status !== 'CANCELLED' && new Date(c.scheduledEnd).getTime() >= nowTimestamp).length,
      live: classes.filter(
        (c) =>
          c.status === 'LIVE' ||
          (new Date(c.scheduledStart).getTime() <= nowTimestamp &&
            new Date(c.scheduledEnd).getTime() >= nowTimestamp &&
            c.status !== 'CANCELLED' &&
            c.status !== 'COMPLETED')
      ).length,
      past: classes.filter((c) => c.status === 'COMPLETED' || new Date(c.scheduledEnd).getTime() < nowTimestamp).length,
      cancelled: classes.filter((c) => c.status === 'CANCELLED').length,
      all: classes.length,
    };
  }, [classes, nowTimestamp]);

  // Filtered classes list
  const filteredClasses = useMemo(() => {
    return classes.filter((cls) => {
      if (activeTab === 'upcoming') {
        if (cls.status === 'CANCELLED' || new Date(cls.scheduledEnd).getTime() < nowTimestamp) return false;
      } else if (activeTab === 'live') {
        const isLive =
          cls.status === 'LIVE' ||
          (new Date(cls.scheduledStart).getTime() <= nowTimestamp &&
            new Date(cls.scheduledEnd).getTime() >= nowTimestamp &&
            cls.status !== 'CANCELLED' &&
            cls.status !== 'COMPLETED');
        if (!isLive) return false;
      } else if (activeTab === 'past') {
        const isPast = cls.status === 'COMPLETED' || new Date(cls.scheduledEnd).getTime() < nowTimestamp;
        if (!isPast) return false;
      } else if (activeTab === 'cancelled') {
        if (cls.status !== 'CANCELLED') return false;
      }

      if (platformFilter !== 'ALL' && cls.platform !== platformFilter) {
        return false;
      }

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchesTitle = cls.title?.toLowerCase().includes(q);
        const matchesCourse =
          cls.course?.title?.toLowerCase().includes(q) || cls.course?.code?.toLowerCase().includes(q);
        const matchesDesc = cls.description?.toLowerCase().includes(q);
        const matchesTeacher = cls.teacher?.name?.toLowerCase().includes(q);
        return matchesTitle || matchesCourse || matchesDesc || matchesTeacher;
      }

      return true;
    });
  }, [classes, activeTab, platformFilter, searchQuery, nowTimestamp]);

  // Create Live Class Submit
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
      const selectedTeacher = teachers.find((t) => t.id === teacherId);
      const created = await createLiveClass({
        courseId,
        teacherId: teacherId || undefined,
        title: title.trim(),
        description: description.trim() || undefined,
        platform,
        meetingUrl: meetingUrl.trim(),
        scheduledStart: startUtc,
        scheduledEnd: endUtc,
        maxParticipants: Number(maxParticipants) || 15,
      });

      if (selectedTeacher && (!created.teacher || created.teacher.id === 'teacher-admin')) {
        created.teacher = {
          id: selectedTeacher.id,
          name: selectedTeacher.name,
          email: 'demo@example.com',
        };
      }

      setIsCreateOpen(false);
      setTitle('');
      setDescription('');
      setMeetingUrl('');
      setClasses((prev) => [created, ...prev.filter((c) => c.id !== created.id)]);
      showToast('Live session scheduled successfully');
    } catch (err: any) {
      setFormError(err.message || 'Failed to create live class');
    } finally {
      setSubmitting(false);
    }
  };

  // Reschedule Submit
  const handleRescheduleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedClass || !rescheduleStart || !rescheduleEnd) return;
    setRescheduleError(null);

    const startUtc = new Date(rescheduleStart).toISOString();
    const endUtc = new Date(rescheduleEnd).toISOString();

    if (new Date(endUtc).getTime() <= new Date(startUtc).getTime()) {
      setRescheduleError('Scheduled end time must be after start time');
      return;
    }

    try {
      setSubmitting(true);
      const updated = await rescheduleLiveClass(selectedClass.id, startUtc, endUtc);
      setIsRescheduleOpen(false);
      setSelectedClass(null);
      setClasses((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
      showToast('Session rescheduled successfully');
    } catch (err: any) {
      setRescheduleError(err.message || 'Failed to reschedule class');
    } finally {
      setSubmitting(false);
    }
  };

  // Edit Submit
  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedClass) return;
    setEditError(null);

    if (!editTitle.trim() || !editMeetingUrl.trim()) {
      setEditError('Title and Meeting URL are required');
      return;
    }

    try {
      setSubmitting(true);
      const updated = await updateLiveClass(selectedClass.id, {
        title: editTitle.trim(),
        platform: editPlatform,
        meetingUrl: editMeetingUrl.trim(),
        description: editDescription.trim() || undefined,
      });
      setIsEditOpen(false);
      setSelectedClass(null);
      setClasses((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
      showToast('Session details updated');
    } catch (err: any) {
      setEditError(err.message || 'Failed to update live class');
    } finally {
      setSubmitting(false);
    }
  };

  // Status Changes
  const handleStatusChange = async (id: string, newStatus: LiveClassStatus) => {
    try {
      setClasses((prev) => prev.map((c) => (c.id === id ? { ...c, status: newStatus } : c)));
      await updateLiveClassStatus(id, newStatus);
      showToast(`Status updated to ${newStatus}`);
    } catch (err: any) {
      showToast(err.message || 'Failed to update class status');
      loadData();
    }
  };

  // Delete
  const handleDelete = async (id: string, classTitle: string) => {
    if (!window.confirm(`Permanently delete the live class "${classTitle}"?`)) {
      return;
    }
    try {
      setClasses((prev) => prev.filter((c) => c.id !== id));
      await deleteLiveClass(id);
      showToast(`Class "${classTitle}" deleted`);
    } catch (err: any) {
      showToast(err.message || 'Failed to delete live class');
      loadData();
    }
  };

  // Copy Meeting Link helper
  const handleCopyLink = async (cls: LiveClass) => {
    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(cls.meetingUrl);
      } else {
        const textArea = document.createElement('textarea');
        textArea.value = cls.meetingUrl;
        document.body.appendChild(textArea);
        textArea.select();
        document.execCommand('copy');
        document.body.removeChild(textArea);
      }
      setCopiedClassId(cls.id);
      showToast('Meeting link copied to clipboard');
      setTimeout(() => {
        setCopiedClassId((prev) => (prev === cls.id ? null : prev));
      }, 2000);
    } catch {
      showToast('Failed to copy link');
    }
  };

  // Share via WhatsApp helper
  const getWhatsAppShareUrl = (cls: LiveClass) => {
    const dateStr = formatLocalDateTime(cls.scheduledStart);
    const timeStr = formatLocalTimeRange(cls.scheduledStart, cls.scheduledEnd);
    const msg = `*Demo Platform - Live Class*\n\nClass: ${cls.title}\nCourse: ${cls.course?.title || 'Phonics'}\nTime: ${dateStr} (${timeStr})\nJoin Link: ${cls.meetingUrl}`;
    return `https://api.whatsapp.com/send?text=${encodeURIComponent(msg)}`;
  };

  // Open Reschedule Modal
  const openRescheduleModal = (c: LiveClass) => {
    setSelectedClass(c);
    setRescheduleError(null);
    const toInputVal = (iso: string) => {
      const d = new Date(iso);
      const pad = (n: number) => String(n).padStart(2, '0');
      return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
    };
    setRescheduleStart(toInputVal(c.scheduledStart));
    setRescheduleEnd(toInputVal(c.scheduledEnd));
    setIsRescheduleOpen(true);
  };

  // Open Edit Modal
  const openEditModal = (c: LiveClass) => {
    setSelectedClass(c);
    setEditError(null);
    setEditTitle(c.title);
    setEditPlatform(c.platform);
    setEditMeetingUrl(c.meetingUrl);
    setEditDescription(c.description || '');
    setIsEditOpen(true);
  };

  return (
    <div className="space-y-5">
      {/* Toast Notification */}
      {toast && (
        <div className="fixed bottom-6 right-6 z-50 flex items-center gap-2 px-4 py-2.5 bg-slate-900 text-white text-xs font-medium rounded-xl shadow-lg border border-slate-700 animate-fade-in">
          <CheckCircle className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      {/* Clean Top Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white p-5 rounded-xl border border-slate-200">
        <div className="min-w-0 flex-1">
          <h1 className="text-xl font-bold text-slate-900">Classes &amp; Live Sessions</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Manage interactive Zoom and Google Meet video classes for students.
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <Button
            onClick={() => loadData(true)}
            variant="outline"
            disabled={refreshing || loading}
            className="text-xs font-semibold text-slate-700 border-slate-200 hover:bg-slate-50 rounded-lg gap-1.5 h-9 cursor-pointer"
            title="Refresh"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            Refresh
          </Button>

          <Button
            onClick={() => {
              setFormError(null);
              setIsCreateOpen(true);
            }}
            className="bg-brand-navy text-white hover:bg-slate-800 font-semibold gap-1.5 rounded-lg h-9 text-xs px-3.5 cursor-pointer shadow-xs"
          >
            <Plus className="w-3.5 h-3.5" /> Schedule Live Session
          </Button>
        </div>
      </div>

      {/* Tabs & Search Filter Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-3 rounded-xl border border-slate-200">
        <div className="flex flex-wrap items-center gap-1">
          {[
            { key: 'upcoming', label: 'Upcoming', count: counts.upcoming },
            { key: 'live', label: 'Live Now', count: counts.live },
            { key: 'past', label: 'Past', count: counts.past },
            { key: 'cancelled', label: 'Cancelled', count: counts.cancelled },
            { key: 'all', label: 'All', count: counts.all },
            { key: 'timings', label: 'Class Timings & Slots', count: timings.filter(t => t.isAvailable).length },
          ].map((tab) => {
            const isActive = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                onClick={() => setActiveTab(tab.key as any)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-medium text-xs transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-slate-900 text-white font-semibold'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`px-1.5 py-0.2 rounded-full text-[10px] ${
                    isActive ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-500'
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          <div className="relative flex-1 sm:w-56">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter classes..."
              className="w-full pl-8 pr-6 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-slate-400"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>

          <select
            value={platformFilter}
            onChange={(e) => setPlatformFilter(e.target.value as any)}
            className="px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-medium text-slate-700 cursor-pointer focus:outline-none focus:bg-white"
          >
            <option value="ALL">All Platforms</option>
            <option value="ZOOM">Zoom</option>
            <option value="GOOGLE_MEET">Google Meet</option>
          </select>
        </div>
      </div>

      {/* Loading & Error States */}
      {loading && (
        <div className="p-10 text-center bg-white rounded-xl border border-slate-200">
          <div className="animate-spin rounded-full h-6 w-6 border-2 border-slate-300 border-t-brand-navy mx-auto mb-2"></div>
          <p className="text-xs text-slate-500">Loading live classes...</p>
        </div>
      )}

      {error && !loading && (
        <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl text-xs flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
          <Button onClick={() => loadData()} variant="outline" className="text-xs h-7 px-2">
            Retry
          </Button>
        </div>
      )}

      {/* TIMINGS SLOT MANAGEMENT VIEW */}
      {activeTab === 'timings' && (
        <div className="space-y-4">
          <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <span className="px-2.5 py-0.5 bg-brand-yellow/30 text-brand-navy font-black text-[11px] rounded-full uppercase tracking-wider">
                  Public Website Sync
                </span>
                <span className="text-xs text-slate-400 font-semibold">• Direct Slot Control</span>
              </div>
              <h3 className="font-extrabold text-brand-navy text-sm sm:text-base flex items-center gap-2">
                <Clock className="w-4 h-4 text-brand-orange" /> Public Available Class Timings Control
              </h3>
              <p className="text-xs text-slate-500 mt-0.5 max-w-2xl">
                Slots set to <strong>Available</strong> are shown to students and parents on the Phonics website. Unavailable slots are <strong>hidden from public view</strong>.
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <Button
                variant="outline"
                className="text-xs h-8"
                onClick={() => {
                  timings.forEach(t => PhonicsService.setTimingAvailability(t.id, true));
                  setTimings(PhonicsService.getTimings());
                  setToast('All slots set to Available and visible on website.');
                }}
              >
                Set All Available
              </Button>
              <Button
                variant="outline"
                className="text-xs h-8"
                onClick={() => {
                  timings.forEach(t => PhonicsService.setTimingAvailability(t.id, false));
                  setTimings(PhonicsService.getTimings());
                  setToast('All slots hidden from public view.');
                }}
              >
                Set All Hidden
              </Button>
              <a
                href="/phonics"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-brand-navy hover:bg-slate-900 text-white font-bold text-xs shadow-xs"
              >
                <ExternalLink className="w-3.5 h-3.5 text-brand-yellow" />
                Live Preview
              </a>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {['MONDAY - TUESDAY', 'WEDNESDAY - THURSDAY', 'FRIDAY'].map((dayGroup) => {
              const groupSlots = timings.filter(t => t.dayGroup === dayGroup);
              const availableCount = groupSlots.filter(t => t.isAvailable).length;

              return (
                <div key={dayGroup} className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
                  <div className="p-4 bg-slate-50 border-b border-slate-100 flex items-center justify-between">
                    <div>
                      <h4 className="font-black text-brand-navy text-xs sm:text-sm">{dayGroup}</h4>
                      <p className="text-[11px] text-slate-500">{availableCount} active slots</p>
                    </div>
                    <span className={`text-[10px] font-black px-2 py-0.5 rounded-full ${
                      availableCount > 0 ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-600'
                    }`}>
                      {availableCount > 0 ? 'Visible' : 'No Open Slots'}
                    </span>
                  </div>

                  <div className="p-3 space-y-2">
                    {groupSlots.map((slot) => (
                      <div
                        key={slot.id}
                        className={`p-2.5 rounded-xl border flex items-center justify-between text-xs transition-all ${
                          slot.isAvailable ? 'bg-emerald-50/50 border-emerald-200' : 'bg-slate-50 border-slate-200 opacity-60'
                        }`}
                      >
                        <span className={`font-extrabold ${slot.isAvailable ? 'text-slate-900' : 'text-slate-500'}`}>
                          {slot.slotTime}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            PhonicsService.toggleTimingAvailability(slot.id);
                            setTimings(PhonicsService.getTimings());
                            setToast(`Slot "${slot.slotTime}" set to ${!slot.isAvailable ? 'Available' : 'Hidden'}.`);
                          }}
                          className={`px-2.5 py-1 rounded-lg font-black text-[11px] flex items-center gap-1 cursor-pointer transition-colors ${
                            slot.isAvailable
                              ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                              : 'bg-slate-300 hover:bg-slate-400 text-slate-700'
                          }`}
                        >
                          {slot.isAvailable ? (
                            <>
                              <Eye className="w-3 h-3" />
                              <span>Available</span>
                            </>
                          ) : (
                            <>
                              <EyeOff className="w-3 h-3" />
                              <span>Hidden</span>
                            </>
                          )}
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Empty State */}
      {activeTab !== 'timings' && !loading && !error && filteredClasses.length === 0 && (
        <div className="text-center p-10 bg-white rounded-xl border border-slate-200 text-slate-500">
          <Calendar className="w-10 h-10 text-slate-300 mx-auto mb-2" />
          <p className="font-semibold text-sm text-slate-700">No {activeTab} live classes found</p>
          <p className="text-xs text-slate-400 mt-1">
            {searchQuery
              ? 'No sessions match your search criteria.'
              : 'Schedule a Zoom or Google Meet session to begin.'}
          </p>
          <Button
            onClick={() => {
              setFormError(null);
              setIsCreateOpen(true);
            }}
            className="mt-3 bg-brand-navy hover:bg-slate-800 text-white text-xs font-semibold rounded-lg px-3.5 py-1.5 cursor-pointer inline-flex items-center gap-1.5"
          >
            <Plus className="w-3.5 h-3.5" /> Schedule Session
          </Button>
        </div>
      )}

      {/* Classes Grid */}
      {activeTab !== 'timings' && !loading && !error && filteredClasses.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredClasses.map((cls) => {
            const countdown = getLiveClassCountdown(cls.scheduledStart, cls.scheduledEnd, cls.status);
            const isGoogleMeet = cls.platform === 'GOOGLE_MEET';
            const isCopied = copiedClassId === cls.id;

            return (
              <Card key={cls.id} className="bg-white border border-slate-200 rounded-xl hover:border-slate-300 transition-colors flex flex-col justify-between">
                <div>
                  <div className="p-4 border-b border-slate-100">
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-md ${
                            isGoogleMeet
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : 'bg-sky-50 text-sky-700 border border-sky-200'
                          }`}
                        >
                          <Video className="w-3 h-3" />
                          {isGoogleMeet ? 'Google Meet' : 'Zoom'}
                        </span>

                        <span className={`text-[11px] font-medium px-2 py-0.5 rounded-md ${countdown.badgeClass}`}>
                          {countdown.label}
                        </span>
                      </div>

                      <div className="flex items-center gap-1 text-slate-500 text-xs">
                        <Users className="w-3.5 h-3.5" />
                        <span>{cls.attendeeCount || 0} enrolled</span>
                      </div>
                    </div>

                    <h3 className="text-sm font-bold text-slate-900 leading-snug">{cls.title}</h3>

                    <div className="flex items-center gap-2 text-xs text-slate-500 mt-1">
                      <span className="font-medium text-slate-700">{cls.course?.title || 'Phonics'}</span>
                      <span className="text-slate-300">•</span>
                      <span>Teacher: {cls.teacher?.name || 'Demo Instructor'}</span>
                    </div>
                  </div>

                  <div className="p-4 space-y-2.5 text-xs">
                    {/* Time Schedule Banner */}
                    <div className="bg-slate-50 p-2.5 rounded-lg border border-slate-100 flex items-center justify-between">
                      <div className="flex items-center gap-1.5 text-slate-700 font-semibold">
                        <Calendar className="w-3.5 h-3.5 text-slate-400" />
                        <span>{formatLocalDateTime(cls.scheduledStart)}</span>
                      </div>
                      <div className="text-slate-500 font-medium">
                        {formatLocalTimeRange(cls.scheduledStart, cls.scheduledEnd)}
                      </div>
                    </div>

                    {cls.description && (
                      <p className="text-slate-600 line-clamp-2 text-xs bg-slate-50/50 p-2 rounded-lg border border-slate-100">
                        {cls.description}
                      </p>
                    )}
                  </div>
                </div>

                {/* Bottom Actions Bar */}
                <div className="p-3 bg-slate-50/70 border-t border-slate-100 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    {cls.status !== 'CANCELLED' ? (
                      <a
                        href={cls.meetingUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => joinLiveClass(cls.id).catch(() => {})}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-brand-navy hover:bg-slate-800 text-white rounded-lg text-xs font-semibold cursor-pointer shadow-xs transition-colors"
                      >
                        <ExternalLink className="w-3 h-3" />
                        Join Class
                      </a>
                    ) : (
                      <span className="text-xs text-slate-400 font-medium px-2 py-1 bg-slate-100 rounded-lg">
                        Cancelled
                      </span>
                    )}

                    <button
                      onClick={() => handleCopyLink(cls)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 rounded-lg text-xs font-medium cursor-pointer transition-colors"
                      title="Copy meeting link"
                    >
                      {isCopied ? (
                        <>
                          <Check className="w-3 h-3 text-emerald-600" />
                          <span className="text-emerald-700">Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3 text-slate-500" />
                          <span>Copy Link</span>
                        </>
                      )}
                    </button>

                    <a
                      href={getWhatsAppShareUrl(cls)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="p-1.5 bg-white hover:bg-slate-100 text-emerald-600 border border-slate-200 rounded-lg cursor-pointer transition-colors"
                      title="Share via WhatsApp"
                    >
                      <Share2 className="w-3.5 h-3.5" />
                    </a>
                  </div>

                  <div className="flex items-center gap-1">
                    {cls.status !== 'LIVE' && cls.status !== 'COMPLETED' && cls.status !== 'CANCELLED' && (
                      <button
                        onClick={() => handleStatusChange(cls.id, 'LIVE')}
                        className="px-2 py-1 rounded-md bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200 text-[11px] font-semibold cursor-pointer"
                        title="Mark session as Live now"
                      >
                        Start Live
                      </button>
                    )}
                    {cls.status === 'LIVE' && (
                      <button
                        onClick={() => handleStatusChange(cls.id, 'COMPLETED')}
                        className="px-2 py-1 rounded-md bg-blue-50 text-blue-700 hover:bg-blue-100 border border-blue-200 text-[11px] font-semibold cursor-pointer"
                        title="Mark session as Completed"
                      >
                        Complete
                      </button>
                    )}
                    <button
                      onClick={() => openRescheduleModal(cls)}
                      className="p-1.5 text-slate-500 hover:text-slate-800 hover:bg-slate-200/70 rounded-md cursor-pointer transition-colors"
                      title="Reschedule session"
                    >
                      <Clock className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => openEditModal(cls)}
                      className="p-1.5 text-slate-500 hover:text-slate-800 hover:bg-slate-200/70 rounded-md cursor-pointer transition-colors"
                      title="Edit details"
                    >
                      <Edit className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => handleDelete(cls.id, cls.title)}
                      className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-md cursor-pointer transition-colors"
                      title="Delete class"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* SCHEDULE LIVE SESSION MODAL - CLEAN & PROFESSIONAL */}
      {isCreateOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-lg w-full p-6 shadow-xl border border-slate-200 space-y-4 max-h-[90vh] overflow-y-auto">
            {/* Modal Header */}
            <div className="flex justify-between items-center border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-base font-bold text-slate-900">Schedule Live Session</h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Set up a Zoom or Google Meet class for students ({userTimezone})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsCreateOpen(false)}
                className="text-slate-400 hover:text-slate-600 cursor-pointer p-1 rounded-md"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {formError && (
              <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 rounded-lg text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{formError}</span>
              </div>
            )}

            <form onSubmit={handleCreateSubmit} className="space-y-3.5 text-xs">
              {/* Target Course */}
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Target Course *</label>
                <select
                  value={courseId}
                  onChange={(e) => setCourseId(e.target.value)}
                  required
                  className="w-full p-2.5 rounded-lg border border-slate-200 bg-white font-medium text-xs focus:outline-none focus:border-brand-navy"
                >
                  {courses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.title} ({c.code})
                    </option>
                  ))}
                </select>
              </div>

              {/* Title */}
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Session Title *</label>
                <input
                  required
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Batch A - Level 1 Phonics 42 Sounds Practice"
                  className="w-full p-2.5 rounded-lg border border-slate-200 text-xs focus:outline-none focus:border-brand-navy"
                />
              </div>

              {/* Platform Selector */}
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Meeting Platform *</label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setPlatform('ZOOM')}
                    className={`py-2 px-3 rounded-lg border font-semibold text-xs cursor-pointer flex items-center justify-center gap-1.5 transition-colors ${
                      platform === 'ZOOM'
                        ? 'bg-sky-50 border-sky-400 text-sky-900'
                        : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <Video className="w-3.5 h-3.5 text-sky-600" />
                    Zoom Video
                  </button>

                  <button
                    type="button"
                    onClick={() => setPlatform('GOOGLE_MEET')}
                    className={`py-2 px-3 rounded-lg border font-semibold text-xs cursor-pointer flex items-center justify-center gap-1.5 transition-colors ${
                      platform === 'GOOGLE_MEET'
                        ? 'bg-emerald-50 border-emerald-400 text-emerald-900'
                        : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <Video className="w-3.5 h-3.5 text-emerald-600" />
                    Google Meet
                  </button>
                </div>
              </div>

              {/* Meeting URL */}
              <div>
                <label className="font-semibold text-slate-700 block mb-1">
                  {platform === 'GOOGLE_MEET' ? 'Google Meet URL *' : 'Zoom Meeting URL *'}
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
                  className="w-full p-2.5 rounded-lg border border-slate-200 text-xs font-mono focus:outline-none focus:border-brand-navy"
                />
              </div>

              {/* Start & End Times */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">
                    Start Time *
                  </label>
                  <input
                    required
                    type="datetime-local"
                    value={scheduledStart}
                    onChange={(e) => setScheduledStart(e.target.value)}
                    className="w-full p-2 rounded-lg border border-slate-200 text-xs focus:outline-none focus:border-brand-navy"
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">
                    End Time *
                  </label>
                  <input
                    required
                    type="datetime-local"
                    value={scheduledEnd}
                    onChange={(e) => setScheduledEnd(e.target.value)}
                    className="w-full p-2 rounded-lg border border-slate-200 text-xs focus:outline-none focus:border-brand-navy"
                  />
                </div>
              </div>

              {/* Assigned Educator & Max Capacity */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Assigned Educator</label>
                  <select
                    value={teacherId}
                    onChange={(e) => setTeacherId(e.target.value)}
                    className="w-full p-2 rounded-lg border border-slate-200 bg-white text-xs font-medium focus:outline-none focus:border-brand-navy"
                  >
                    {teachers.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Max Capacity</label>
                  <input
                    type="number"
                    min="1"
                    max="100"
                    value={maxParticipants}
                    onChange={(e) => setMaxParticipants(Number(e.target.value))}
                    className="w-full p-2 rounded-lg border border-slate-200 text-xs focus:outline-none focus:border-brand-navy"
                  />
                </div>
              </div>

              {/* Description */}
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Notes / Description (Optional)</label>
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  rows={2}
                  placeholder="Optional notes or instructions for students..."
                  className="w-full p-2.5 rounded-lg border border-slate-200 text-xs focus:outline-none focus:border-brand-navy"
                />
              </div>

              {/* Actions */}
              <div className="flex items-center gap-2 pt-2 border-t border-slate-100">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setIsCreateOpen(false)}
                  className="flex-1 text-xs cursor-pointer rounded-lg h-9"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={submitting}
                  className="flex-1 bg-brand-navy hover:bg-slate-800 text-white text-xs font-semibold rounded-lg h-9 cursor-pointer"
                >
                  {submitting ? 'Scheduling...' : 'Schedule Session'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* RESCHEDULE MODAL */}
      {isRescheduleOpen && selectedClass && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-md w-full p-5 shadow-xl space-y-3.5 border border-slate-200">
            <div className="flex justify-between items-center border-b border-slate-100 pb-2.5">
              <div>
                <h3 className="text-sm font-bold text-slate-900">Reschedule Session</h3>
                <p className="text-xs text-slate-500 truncate max-w-xs">{selectedClass.title}</p>
              </div>
              <button
                onClick={() => setIsRescheduleOpen(false)}
                className="text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {rescheduleError && (
              <div className="p-2.5 bg-rose-50 border border-rose-200 text-rose-700 rounded-lg text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{rescheduleError}</span>
              </div>
            )}

            <form onSubmit={handleRescheduleSubmit} className="space-y-3 text-xs">
              <div>
                <label className="font-semibold text-slate-700 block mb-1">
                  New Start Time ({userTimezone}) *
                </label>
                <input
                  required
                  type="datetime-local"
                  value={rescheduleStart}
                  onChange={(e) => setRescheduleStart(e.target.value)}
                  className="w-full p-2 rounded-lg border border-slate-200 text-xs focus:outline-none focus:border-brand-navy"
                />
              </div>

              <div>
                <label className="font-semibold text-slate-700 block mb-1">
                  New End Time ({userTimezone}) *
                </label>
                <input
                  required
                  type="datetime-local"
                  value={rescheduleEnd}
                  onChange={(e) => setRescheduleEnd(e.target.value)}
                  className="w-full p-2 rounded-lg border border-slate-200 text-xs focus:outline-none focus:border-brand-navy"
                />
              </div>

              <div className="flex gap-2 pt-2 border-t border-slate-100">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setIsRescheduleOpen(false)}
                  className="flex-1 text-xs cursor-pointer rounded-lg h-9"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={submitting}
                  className="flex-1 bg-brand-navy text-white hover:bg-slate-800 text-xs font-semibold rounded-lg h-9 cursor-pointer"
                >
                  {submitting ? 'Updating...' : 'Save Reschedule'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* EDIT MODAL */}
      {isEditOpen && selectedClass && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-md w-full p-5 shadow-xl space-y-3.5 border border-slate-200">
            <div className="flex justify-between items-center border-b border-slate-100 pb-2.5">
              <div>
                <h3 className="text-sm font-bold text-slate-900">Edit Class Details</h3>
                <p className="text-xs text-slate-500">Update title, platform, or link</p>
              </div>
              <button
                onClick={() => setIsEditOpen(false)}
                className="text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {editError && (
              <div className="p-2.5 bg-rose-50 border border-rose-200 text-rose-700 rounded-lg text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{editError}</span>
              </div>
            )}

            <form onSubmit={handleEditSubmit} className="space-y-3 text-xs">
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Session Title *</label>
                <input
                  required
                  type="text"
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="w-full p-2 rounded-lg border border-slate-200 text-xs focus:outline-none focus:border-brand-navy"
                />
              </div>

              <div>
                <label className="font-semibold text-slate-700 block mb-1">Platform *</label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setEditPlatform('ZOOM')}
                    className={`py-1.5 px-3 rounded-lg border font-semibold text-xs cursor-pointer ${
                      editPlatform === 'ZOOM' ? 'bg-sky-50 border-sky-400 text-sky-900' : 'border-slate-200 text-slate-600'
                    }`}
                  >
                    Zoom
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditPlatform('GOOGLE_MEET')}
                    className={`py-1.5 px-3 rounded-lg border font-semibold text-xs cursor-pointer ${
                      editPlatform === 'GOOGLE_MEET' ? 'bg-emerald-50 border-emerald-400 text-emerald-900' : 'border-slate-200 text-slate-600'
                    }`}
                  >
                    Google Meet
                  </button>
                </div>
              </div>

              <div>
                <label className="font-semibold text-slate-700 block mb-1">Meeting Link *</label>
                <input
                  required
                  type="url"
                  value={editMeetingUrl}
                  onChange={(e) => setEditMeetingUrl(e.target.value)}
                  className="w-full p-2 rounded-lg border border-slate-200 font-mono text-xs focus:outline-none focus:border-brand-navy"
                />
              </div>

              <div>
                <label className="font-semibold text-slate-700 block mb-1">Description (Optional)</label>
                <textarea
                  value={editDescription}
                  onChange={(e) => setEditDescription(e.target.value)}
                  rows={2}
                  className="w-full p-2 rounded-lg border border-slate-200 text-xs focus:outline-none focus:border-brand-navy"
                />
              </div>

              <div className="flex gap-2 pt-2 border-t border-slate-100">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setIsEditOpen(false)}
                  className="flex-1 text-xs cursor-pointer rounded-lg h-9"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={submitting}
                  className="flex-1 bg-brand-navy text-white hover:bg-slate-800 text-xs font-semibold rounded-lg h-9 cursor-pointer"
                >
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
