export type LiveClassPlatform = 'GOOGLE_MEET' | 'ZOOM';
export type LiveClassStatus = 'SCHEDULED' | 'LIVE' | 'COMPLETED' | 'CANCELLED';

export interface LiveClass {
  id: string;
  courseId: string;
  teacherId?: string | null;
  title: string;
  description?: string | null;
  platform: LiveClassPlatform;
  meetingUrl: string;
  meetingId?: string | null;
  scheduledStart: string; // ISO UTC string
  scheduledEnd: string;   // ISO UTC string
  status: LiveClassStatus;
  maxParticipants?: number | null;
  attendeeCount?: number;
  course: {
    id: string;
    title: string;
    code: string;
    level: string;
  };
  teacher?: {
    id: string;
    name: string;
    email: string;
  } | null;
  children?: string[]; // for parent views
  createdAt: string;
  updatedAt: string;
}

export interface CreateLiveClassPayload {
  courseId: string;
  teacherId?: string;
  title: string;
  description?: string;
  platform: LiveClassPlatform;
  meetingUrl: string;
  meetingId?: string;
  scheduledStart: string; // ISO string
  scheduledEnd: string;   // ISO string
  maxParticipants?: number;
}

export interface UpdateLiveClassPayload {
  title?: string;
  description?: string;
  platform?: LiveClassPlatform;
  meetingUrl?: string;
  meetingId?: string;
  maxParticipants?: number;
}

// ==========================================
// 1. TIMEZONE & COUNTDOWN UTILITIES
// ==========================================

export function getUserTimezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Kolkata';
  } catch {
    return 'Asia/Kolkata';
  }
}

/**
 * Format UTC ISO string to User's local date and time
 */
export function formatLocalDateTime(isoString: string): string {
  if (!isoString) return '';
  const d = new Date(isoString);
  if (isNaN(d.getTime())) return isoString;

  const tz = getUserTimezone();
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: tz,
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
    timeZoneName: 'short',
  }).format(d);
}

/**
 * Format UTC ISO string to User's local date only
 */
export function formatLocalDate(isoString: string): string {
  if (!isoString) return '';
  const d = new Date(isoString);
  if (isNaN(d.getTime())) return isoString;

  const tz = getUserTimezone();
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: tz,
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(d);
}

/**
 * Format UTC ISO string to User's local time only
 */
export function formatLocalTime(isoString: string): string {
  if (!isoString) return '';
  const d = new Date(isoString);
  if (isNaN(d.getTime())) return isoString;

  const tz = getUserTimezone();
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: tz,
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }).format(d);
}

/**
 * Format time range in user local timezone: "4:00 PM – 5:00 PM IST"
 */
export function formatLocalTimeRange(startIso: string, endIso: string): string {
  const startTime = formatLocalTime(startIso);
  const endTime = formatLocalTime(endIso);
  const tz = getUserTimezone();
  const tzAbbr = new Intl.DateTimeFormat('en-IN', {
    timeZone: tz,
    timeZoneName: 'short',
  })
    .formatToParts(new Date(startIso))
    .find((p) => p.type === 'timeZoneName')?.value || 'IST';

  return `${startTime} – ${endTime} ${tzAbbr}`;
}

export interface CountdownState {
  label: string;
  badgeClass: string;
  isLive: boolean;
  canJoin: boolean;
  isPast: boolean;
  isCancelled: boolean;
}

/**
 * Real-time countdown helper based on user's current clock vs class scheduledStart/scheduledEnd
 */
export function getLiveClassCountdown(
  startIso: string,
  endIso: string,
  status: LiveClassStatus
): CountdownState {
  if (status === 'CANCELLED') {
    return {
      label: 'Cancelled',
      badgeClass: 'bg-rose-50 text-rose-700 border border-rose-200',
      isLive: false,
      canJoin: false,
      isPast: true,
      isCancelled: true,
    };
  }

  if (status === 'COMPLETED') {
    return {
      label: 'Completed',
      badgeClass: 'bg-slate-100 text-slate-600 border border-slate-200',
      isLive: false,
      canJoin: false,
      isPast: true,
      isCancelled: false,
    };
  }

  const now = Date.now();
  const start = new Date(startIso).getTime();
  const end = new Date(endIso).getTime();

  if (status === 'LIVE' || (now >= start && now <= end)) {
    return {
      label: 'LIVE NOW',
      badgeClass: 'bg-emerald-600 text-white font-extrabold shadow-sm animate-pulse',
      isLive: true,
      canJoin: true,
      isPast: false,
      isCancelled: false,
    };
  }

  // Already ended
  if (now > end) {
    return {
      label: 'Ended',
      badgeClass: 'bg-slate-100 text-slate-600 border border-slate-200',
      isLive: false,
      canJoin: false,
      isPast: true,
      isCancelled: false,
    };
  }

  // Future countdown
  const diffMs = start - now;
  const diffMinutes = Math.floor(diffMs / (1000 * 60));
  const diffHours = Math.floor(diffMinutes / 60);
  const diffDays = Math.floor(diffHours / 24);

  // If starts within 15 minutes, allow joining now
  if (diffMinutes <= 15) {
    return {
      label: `Starts in ${diffMinutes}m (Join Open)`,
      badgeClass: 'bg-amber-500 text-white font-bold animate-pulse',
      isLive: false,
      canJoin: true,
      isPast: false,
      isCancelled: false,
    };
  }

  if (diffDays > 0) {
    return {
      label: `Starts in ${diffDays}d ${diffHours % 24}h`,
      badgeClass: 'bg-blue-50 text-blue-700 border border-blue-200 font-semibold',
      isLive: false,
      canJoin: false,
      isPast: false,
      isCancelled: false,
    };
  }

  if (diffHours > 0) {
    return {
      label: `Starts in ${diffHours}h ${diffMinutes % 60}m`,
      badgeClass: 'bg-indigo-50 text-indigo-700 border border-indigo-200 font-semibold',
      isLive: false,
      canJoin: false,
      isPast: false,
      isCancelled: false,
    };
  }

  return {
    label: `Starts in ${diffMinutes}m`,
    badgeClass: 'bg-amber-50 text-amber-700 border border-amber-200 font-bold',
    isLive: false,
    canJoin: false,
    isPast: false,
    isCancelled: false,
  };
}

// ==========================================
// 2. HTTP CLIENT SERVICE & CACHE FALLBACK
// ==========================================

import { getMemoryToken } from '../api/client';

export function generateDefaultScheduleClasses(): LiveClass[] {
  return [];
}

export const LIVE_CLASSES_CACHE_KEY = 'vka_live_classes_cache';
export const INITIAL_LIVE_CLASSES: LiveClass[] = [];

// Auto-purge stale mock live classes from browser storage
if (typeof window !== 'undefined') {
  try {
    const raw = localStorage.getItem(LIVE_CLASSES_CACHE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        const cleaned = parsed.filter((c: any) => !c.id?.startsWith('vka-sched-live-'));
        localStorage.setItem(LIVE_CLASSES_CACHE_KEY, JSON.stringify(cleaned));
      }
    }
  } catch {}
}

export function getLocalCachedClasses(): LiveClass[] {
  try {
    if (typeof localStorage !== 'undefined') {
      const raw = localStorage.getItem(LIVE_CLASSES_CACHE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    }
  } catch {}
  return [];
}

function saveLocalCachedClasses(list: LiveClass[]) {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(LIVE_CLASSES_CACHE_KEY, JSON.stringify(list));
    }
  } catch {}
}

function filterLocalClasses(
  list: LiveClass[],
  params?: {
    status?: string;
    timeFilter?: 'upcoming' | 'past' | 'cancelled' | 'live' | 'all';
    courseId?: string;
  }
): LiveClass[] {
  let filtered = [...list];
  const now = Date.now();

  if (params?.courseId) {
    filtered = filtered.filter((c) => c.courseId === params.courseId);
  }

  if (params?.status) {
    const statuses = params.status.split(',').map((s) => s.trim().toUpperCase());
    filtered = filtered.filter((c) => statuses.includes(c.status));
  }

  if (params?.timeFilter && params.timeFilter !== 'all') {
    if (params.timeFilter === 'upcoming') {
      filtered = filtered.filter(
        (c) => c.status !== 'CANCELLED' && new Date(c.scheduledEnd).getTime() >= now
      );
    } else if (params.timeFilter === 'past') {
      filtered = filtered.filter(
        (c) => c.status === 'COMPLETED' || new Date(c.scheduledEnd).getTime() < now
      );
    } else if (params.timeFilter === 'cancelled') {
      filtered = filtered.filter((c) => c.status === 'CANCELLED');
    } else if (params.timeFilter === 'live') {
      filtered = filtered.filter(
        (c) =>
          c.status === 'LIVE' ||
          (new Date(c.scheduledStart).getTime() <= now &&
            new Date(c.scheduledEnd).getTime() >= now &&
            c.status !== 'CANCELLED' &&
            c.status !== 'COMPLETED')
      );
    }
  }

  // Sort
  filtered.sort((a, b) => {
    if (params?.timeFilter === 'past') {
      return new Date(b.scheduledStart).getTime() - new Date(a.scheduledStart).getTime();
    }
    return new Date(a.scheduledStart).getTime() - new Date(b.scheduledStart).getTime();
  });

  return filtered;
}

function getAuthHeader(): Record<string, string> {
  const token = getMemoryToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export async function fetchLiveClasses(params?: {
  status?: string;
  timeFilter?: 'upcoming' | 'past' | 'cancelled' | 'live' | 'all';
  courseId?: string;
}): Promise<LiveClass[]> {
  const query = new URLSearchParams();
  if (params?.status) query.set('status', params.status);
  if (params?.timeFilter && params.timeFilter !== 'all') query.set('timeFilter', params.timeFilter);
  if (params?.courseId) query.set('courseId', params.courseId);

  try {
    const res = await fetch(`/api/live-classes?${query.toString()}`, {
      headers: {
        'Content-Type': 'application/json',
        ...getAuthHeader(),
      },
    });

    if (res.ok) {
      const json = await res.json();
      if (json.success && Array.isArray(json.data)) {
        if (!params?.timeFilter || params.timeFilter === 'all') {
          saveLocalCachedClasses(json.data);
        }
        return json.data;
      }
    }
  } catch {
    // Backend offline / network unreachable - use resilient local fallback
  }

  return filterLocalClasses(getLocalCachedClasses(), params);
}

export async function fetchLiveClassById(id: string): Promise<LiveClass> {
  try {
    const res = await fetch(`/api/live-classes/${id}`, {
      headers: {
        'Content-Type': 'application/json',
        ...getAuthHeader(),
      },
    });

    if (res.ok) {
      const json = await res.json();
      if (json.success && json.data) return json.data;
    }
  } catch {}

  const cached = getLocalCachedClasses().find((c) => c.id === id);
  if (cached) return cached;
  throw new Error('Live class not found');
}

export async function createLiveClass(payload: CreateLiveClassPayload): Promise<LiveClass> {
  try {
    const res = await fetch('/api/live-classes', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...getAuthHeader(),
      },
      body: JSON.stringify(payload),
    });

    if (res.ok) {
      const json = await res.json();
      if (json.success && json.data) {
        const cached = getLocalCachedClasses();
        saveLocalCachedClasses([json.data, ...cached.filter((c) => c.id !== json.data.id)]);
        return json.data;
      }
    } else {
      const errJson = await res.json().catch(() => null);
      if (errJson?.message) throw new Error(errJson.message);
    }
  } catch (err: any) {
    if (err.message && !err.message.includes('fetch') && !err.message.includes('network')) {
      throw err;
    }
  }

  // Offline / local fallback creation
  const newClass: LiveClass = {
    id: `live-class-${Date.now()}`,
    courseId: payload.courseId,
    title: payload.title,
    description: payload.description,
    platform: payload.platform,
    meetingUrl: payload.meetingUrl,
    meetingId: payload.meetingId || (payload.meetingUrl.includes('/j/') ? payload.meetingUrl.split('/j/')[1]?.split('?')[0] : 'Direct URL'),
    scheduledStart: payload.scheduledStart,
    scheduledEnd: payload.scheduledEnd,
    status: 'SCHEDULED',
    maxParticipants: payload.maxParticipants || 15,
    attendeeCount: 0,
    course: {
      id: payload.courseId,
      title: 'Phonics Interactive Course',
      code: 'PHON',
      level: 'LEVEL_1',
    },
    teacher: {
      id: 'teacher-admin',
      name: 'Viji (Academy Director)',
      email: 'director@vijikidsacademy.com',
    },
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  const cached = getLocalCachedClasses();
  saveLocalCachedClasses([newClass, ...cached]);
  return newClass;
}

export async function updateLiveClass(id: string, payload: UpdateLiveClassPayload): Promise<LiveClass> {
  try {
    const res = await fetch(`/api/live-classes/${id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        ...getAuthHeader(),
      },
      body: JSON.stringify(payload),
    });

    if (res.ok) {
      const json = await res.json();
      if (json.success && json.data) {
        const cached = getLocalCachedClasses().map((c) => (c.id === id ? json.data : c));
        saveLocalCachedClasses(cached);
        return json.data;
      }
    } else {
      const errJson = await res.json().catch(() => null);
      if (errJson?.message) throw new Error(errJson.message);
    }
  } catch (err: any) {
    if (err.message && !err.message.includes('fetch') && !err.message.includes('network')) {
      throw err;
    }
  }

  const cached = getLocalCachedClasses();
  const index = cached.findIndex((c) => c.id === id);
  if (index === -1) throw new Error('Live class not found');

  const updated: LiveClass = {
    ...cached[index],
    ...payload,
    updatedAt: new Date().toISOString(),
  };
  cached[index] = updated;
  saveLocalCachedClasses(cached);
  return updated;
}

export async function rescheduleLiveClass(
  id: string,
  scheduledStart: string,
  scheduledEnd: string
): Promise<LiveClass> {
  try {
    const res = await fetch(`/api/live-classes/${id}/reschedule`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        ...getAuthHeader(),
      },
      body: JSON.stringify({ scheduledStart, scheduledEnd }),
    });

    if (res.ok) {
      const json = await res.json();
      if (json.success && json.data) {
        const cached = getLocalCachedClasses().map((c) => (c.id === id ? json.data : c));
        saveLocalCachedClasses(cached);
        return json.data;
      }
    } else {
      const errJson = await res.json().catch(() => null);
      if (errJson?.message) throw new Error(errJson.message);
    }
  } catch (err: any) {
    if (err.message && !err.message.includes('fetch') && !err.message.includes('network')) {
      throw err;
    }
  }

  const cached = getLocalCachedClasses();
  const index = cached.findIndex((c) => c.id === id);
  if (index === -1) throw new Error('Live class not found');

  const updated: LiveClass = {
    ...cached[index],
    scheduledStart,
    scheduledEnd,
    status: cached[index].status === 'CANCELLED' ? 'SCHEDULED' : cached[index].status,
    updatedAt: new Date().toISOString(),
  };
  cached[index] = updated;
  saveLocalCachedClasses(cached);
  return updated;
}

export async function updateLiveClassStatus(id: string, status: LiveClassStatus): Promise<LiveClass> {
  try {
    const res = await fetch(`/api/live-classes/${id}/status`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        ...getAuthHeader(),
      },
      body: JSON.stringify({ status }),
    });

    if (res.ok) {
      const json = await res.json();
      if (json.success && json.data) {
        const cached = getLocalCachedClasses().map((c) => (c.id === id ? json.data : c));
        saveLocalCachedClasses(cached);
        return json.data;
      }
    } else {
      const errJson = await res.json().catch(() => null);
      if (errJson?.message) throw new Error(errJson.message);
    }
  } catch (err: any) {
    if (err.message && !err.message.includes('fetch') && !err.message.includes('network')) {
      throw err;
    }
  }

  const cached = getLocalCachedClasses();
  const index = cached.findIndex((c) => c.id === id);
  if (index === -1) throw new Error('Live class not found');

  const updated: LiveClass = {
    ...cached[index],
    status,
    updatedAt: new Date().toISOString(),
  };
  cached[index] = updated;
  saveLocalCachedClasses(cached);
  return updated;
}

export async function deleteLiveClass(id: string): Promise<void> {
  try {
    const res = await fetch(`/api/live-classes/${id}`, {
      method: 'DELETE',
      headers: {
        'Content-Type': 'application/json',
        ...getAuthHeader(),
      },
    });

    if (res.ok) {
      const cached = getLocalCachedClasses().filter((c) => c.id !== id);
      saveLocalCachedClasses(cached);
      return;
    }
  } catch {}

  const cached = getLocalCachedClasses().filter((c) => c.id !== id);
  saveLocalCachedClasses(cached);
}

export async function joinLiveClass(id: string): Promise<{ meetingUrl: string; platform: LiveClassPlatform; title: string }> {
  try {
    const res = await fetch(`/api/live-classes/${id}/join`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...getAuthHeader(),
      },
    });

    if (res.ok) {
      const json = await res.json();
      if (json.success && json.data) return json.data;
    }
  } catch {}

  const cached = getLocalCachedClasses().find((c) => c.id === id);
  if (cached) {
    return {
      meetingUrl: cached.meetingUrl,
      platform: cached.platform,
      title: cached.title,
    };
  }
  throw new Error('Class not found');
}
