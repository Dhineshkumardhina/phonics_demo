import React, { useState, useEffect } from 'react';
import { useParent } from '../context/ParentContext';
import {
  fetchLiveClasses,
  joinLiveClass,
  getLiveClassCountdown,
  formatLocalDateTime,
  formatLocalTimeRange,
  getUserTimezone,
  getLocalCachedClasses
} from '../../services/liveClassService';
import type { LiveClass } from '../../services/liveClassService';
import {
  Video,
  Clock,
  Globe,
  ExternalLink,
  AlertCircle,
  Calendar
} from 'lucide-react';

export const ParentLiveClasses: React.FC = () => {
  const { activeChild } = useParent();
  const [classes, setClasses] = useState<LiveClass[]>(() => {
    return getLocalCachedClasses();
  });
  const [loading, setLoading] = useState<boolean>(() => {
    return getLocalCachedClasses().length === 0;
  });
  const [error, setError] = useState<string | null>(null);
  const [timeFilter, setTimeFilter] = useState<'upcoming' | 'live' | 'past' | 'all'>('upcoming');
  const [joiningClassId, setJoiningClassId] = useState<string | null>(null);

  const localTz = getUserTimezone();

  useEffect(() => {
    let isMounted = true;
    const loadClasses = async () => {
      try {
        setLoading(true);
        setError(null);
        const res = await fetchLiveClasses({ timeFilter });
        if (isMounted) {
          setClasses(res);
        }
      } catch (err: any) {
        if (isMounted) {
          console.error('Error fetching parent live classes:', err);
          setError(err?.response?.data?.message || 'Failed to load live classes');
        }
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    loadClasses();
    return () => {
      isMounted = false;
    };
  }, [timeFilter]);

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

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Header with Timezone Banner */}
      <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <span className="text-[11px] font-black uppercase tracking-wider text-brand-orange bg-amber-50 px-2.5 py-0.5 rounded-full">
            Live 1-on-1 Sessions
          </span>
          <h2 className="text-xl md:text-2xl font-black text-slate-800 mt-1">
            {activeChild ? `${activeChild.name}'s Live Classes` : "Live Phonics Sessions"}
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Interactive Zoom & Google Meet 1-on-1 phonics training with your child.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 px-3.5 py-2 rounded-xl text-xs text-slate-600">
            <Globe className="w-4 h-4 text-brand-blue shrink-0" />
            <div>
              <p className="font-bold text-slate-700">Timezone: {localTz}</p>
              <p className="text-[10px] text-slate-400">Class timings match your local clock</p>
            </div>
          </div>

          <a
            href="https://wa.me/918220853392?text=Hello%20Teacher%20Viji,%20I%20have%20a%20question%20regarding%20today's%20live%20class."
            target="_blank"
            rel="noopener noreferrer"
            className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-xs font-bold transition-all"
          >
            WhatsApp Tutor
          </a>
        </div>
      </div>

      {error && (
        <div className="bg-rose-50 border border-rose-200 text-rose-800 text-sm p-4 rounded-xl flex items-center gap-3">
          <AlertCircle className="w-5 h-5 text-rose-500 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Filter Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        {[
          { id: 'upcoming', label: 'Upcoming Classes' },
          { id: 'live', label: '🔴 Live Right Now' },
          { id: 'past', label: 'Past Completed Sessions' },
          { id: 'all', label: 'All Classes' }
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setTimeFilter(tab.id as any)}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              timeFilter === tab.id
                ? 'bg-brand-navy text-brand-yellow shadow-xs'
                : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200/80'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Classes Grid */}
      {loading ? (
        <div className="flex flex-col items-center justify-center min-h-[40vh]">
          <div className="animate-spin rounded-full h-10 w-10 border-4 border-brand-yellow border-t-brand-navy"></div>
          <p className="mt-3 text-sm font-bold text-slate-500">Loading schedule...</p>
        </div>
      ) : classes.length === 0 ? (
        <div className="bg-white rounded-2xl p-10 border border-slate-200 text-center shadow-xs">
          <Video className="w-12 h-12 text-slate-300 mx-auto mb-3" />
          <h3 className="text-base font-bold text-slate-700">No {timeFilter} classes found</h3>
          <p className="text-xs text-slate-400 mt-1">
            Classes scheduled for courses your children are enrolled in will appear here.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {classes.map((cls) => {
            const isLive = cls.status === 'LIVE';
            const isCancelled = cls.status === 'CANCELLED';
            const countdownText = getLiveClassCountdown(cls.scheduledStart, cls.scheduledEnd, cls.status).label;

            return (
              <div
                key={cls.id}
                className={`bg-white rounded-2xl p-5 border transition-all shadow-xs flex flex-col justify-between ${
                  isLive
                    ? 'border-red-400 ring-2 ring-red-100'
                    : isCancelled
                    ? 'border-slate-200 opacity-60'
                    : 'border-slate-200/80 hover:border-slate-300'
                }`}
              >
                <div>
                  {/* Top Bar: Platform & Status */}
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <span
                      className={`text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full flex items-center gap-1 ${
                        cls.platform === 'GOOGLE_MEET'
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-blue-100 text-blue-800'
                      }`}
                    >
                      <Video className="w-3 h-3" />
                      {cls.platform === 'GOOGLE_MEET' ? 'Google Meet' : 'Zoom'}
                    </span>

                    <span
                      className={`text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full ${
                        isLive
                          ? 'bg-red-500 text-white animate-pulse'
                          : cls.status === 'SCHEDULED'
                          ? 'bg-amber-100 text-amber-800'
                          : cls.status === 'COMPLETED'
                          ? 'bg-slate-100 text-slate-700'
                          : 'bg-rose-100 text-rose-700'
                      }`}
                    >
                      {cls.status}
                    </span>
                  </div>

                  <h3 className="text-base font-black text-slate-800 leading-snug">{cls.title}</h3>
                  {cls.description && (
                    <p className="text-xs text-slate-500 mt-1 line-clamp-2">{cls.description}</p>
                  )}

                  {/* Child indicator if multiple children enrolled */}
                  {cls.children && cls.children.length > 0 && (
                    <p className="text-[11px] font-bold text-brand-orange mt-2">
                      Enrolled: {cls.children.join(', ')}
                    </p>
                  )}

                  {/* Date & Time */}
                  <div className="mt-3 pt-3 border-t border-slate-100 space-y-1.5 text-xs text-slate-600">
                    <p className="font-semibold text-slate-700 flex items-center gap-2">
                      <Calendar className="w-3.5 h-3.5 text-brand-blue" />
                      {formatLocalDateTime(cls.scheduledStart)}
                    </p>
                    <p className="text-[11px] text-slate-500 flex items-center gap-2">
                      <Clock className="w-3.5 h-3.5 text-slate-400" />
                      {formatLocalTimeRange(cls.scheduledStart, cls.scheduledEnd)}
                    </p>
                    <p className="text-[11px] font-bold text-amber-600 flex items-center gap-1">
                      ⏱ {countdownText}
                    </p>
                  </div>
                </div>

                {/* Join / Action button */}
                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between">
                  <span className="text-xs text-slate-400 font-medium">
                    {cls.teacher?.name ? `Tutor: ${cls.teacher.name}` : 'Live Class'}
                  </span>

                  {!isCancelled && cls.status !== 'COMPLETED' && (
                    <button
                      onClick={() => handleJoinClass(cls.id)}
                      disabled={joiningClassId === cls.id}
                      className="bg-brand-navy hover:bg-slate-800 text-brand-yellow font-black text-xs px-4 py-2 rounded-xl transition-all flex items-center gap-1.5 cursor-pointer shadow-xs"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      {joiningClassId === cls.id ? 'Connecting...' : 'Join with Child'}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
