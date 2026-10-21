import React, { useState, useEffect, useRef } from 'react';
import {
  Bell,
  CheckCheck,
  GraduationCap,
  Video,
  Calendar,
  XCircle,
  FileText,
  Award,
  CreditCard,
  AlertTriangle,
  ShieldCheck,
  X,
  Loader2,
} from 'lucide-react';
import {
  NotificationService,
  formatNotificationTime,
} from '../../services/notificationService';
import type {
  AppNotification,
  NotificationType,
} from '../../services/notificationService';

import { useAuth } from '../../app/providers';

interface NotificationDropdownProps {
  buttonClassName?: string;
  badgeClassName?: string;
}

export const NotificationDropdown: React.FC<NotificationDropdownProps> = ({
  buttonClassName = 'p-2 rounded-full text-slate-500 hover:text-slate-700 hover:bg-slate-100 transition-colors relative',
  badgeClassName = 'absolute top-1.5 right-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-black text-white ring-2 ring-white shadow-xs',
}) => {
  const { isAuthenticated } = useAuth();
  const [isOpen, setIsOpen] = useState(false);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState<number>(0);
  const [loading, setLoading] = useState(false);
  const [filter, setFilter] = useState<'all' | 'unread'>('all');
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Fetch unread count on mount and polling only if authenticated
  useEffect(() => {
    if (!isAuthenticated) {
      setUnreadCount(0);
      return;
    }

    let isMounted = true;
    const loadUnreadCount = async () => {
      try {
        const count = await NotificationService.getUnreadCount();
        if (isMounted) setUnreadCount(count);
      } catch {
        // silent background failure
      }
    };

    loadUnreadCount();
    const interval = setInterval(loadUnreadCount, 60000); // 60s background sync

    return () => {
      isMounted = false;
      clearInterval(interval);
    };
  }, [isAuthenticated]);

  // Fetch full list when dropdown opens or filter changes
  useEffect(() => {
    if (!isOpen) return;

    let isMounted = true;
    const loadList = async () => {
      try {
        setLoading(true);
        const data = await NotificationService.getNotifications({
          unreadOnly: filter === 'unread',
          limit: 20,
        });
        if (isMounted) {
          setNotifications(data.notifications);
          setUnreadCount(data.unreadCount);
        }
      } catch (err) {
        console.error('Failed to load notifications:', err);
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    loadList();
    return () => {
      isMounted = false;
    };
  }, [isOpen, filter]);

  // Click outside listener to close dropdown
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen]);

  const handleMarkAsRead = async (id: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    try {
      await NotificationService.markAsRead(id);
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, isRead: true, readAt: new Date().toISOString() } : n))
      );
      setUnreadCount((c) => Math.max(0, c - 1));
    } catch (err) {
      console.error('Error marking as read:', err);
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await NotificationService.markAllAsRead();
      setNotifications((prev) =>
        prev.map((n) => ({ ...n, isRead: true, readAt: new Date().toISOString() }))
      );
      setUnreadCount(0);
    } catch (err) {
      console.error('Error marking all read:', err);
    }
  };

  const handleDelete = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await NotificationService.deleteNotification(id);
      const item = notifications.find((n) => n.id === id);
      if (item && !item.isRead) {
        setUnreadCount((c) => Math.max(0, c - 1));
      }
      setNotifications((prev) => prev.filter((n) => n.id !== id));
    } catch (err) {
      console.error('Error deleting notification:', err);
    }
  };

  // Helper to render type-specific icons and colors
  const getTypeMeta = (type: NotificationType) => {
    switch (type) {
      case 'COURSE_ENROLLED':
        return {
          icon: <GraduationCap className="w-4 h-4 text-emerald-600" />,
          bg: 'bg-emerald-50 border-emerald-200',
          badgeText: 'Course Enrollment',
          badgeClass: 'text-emerald-700 bg-emerald-100',
        };
      case 'LIVE_CLASS_CREATED':
      case 'LIVE_CLASS_REMINDER':
        return {
          icon: <Video className="w-4 h-4 text-sky-600" />,
          bg: 'bg-sky-50 border-sky-200',
          badgeText: type === 'LIVE_CLASS_REMINDER' ? 'Class Reminder' : 'Live Class',
          badgeClass: 'text-sky-700 bg-sky-100',
        };
      case 'LIVE_CLASS_UPDATED':
        return {
          icon: <Calendar className="w-4 h-4 text-amber-600" />,
          bg: 'bg-amber-50 border-amber-200',
          badgeText: 'Schedule Change',
          badgeClass: 'text-amber-700 bg-amber-100',
        };
      case 'LIVE_CLASS_CANCELLED':
        return {
          icon: <XCircle className="w-4 h-4 text-rose-600" />,
          bg: 'bg-rose-50 border-rose-200',
          badgeText: 'Class Cancelled',
          badgeClass: 'text-rose-700 bg-rose-100',
        };
      case 'ASSIGNMENT_CREATED':
      case 'ASSIGNMENT_DEADLINE':
        return {
          icon: <FileText className="w-4 h-4 text-purple-600" />,
          bg: 'bg-purple-50 border-purple-200',
          badgeText: type === 'ASSIGNMENT_DEADLINE' ? 'Due Soon' : 'New Assignment',
          badgeClass: 'text-purple-700 bg-purple-100',
        };
      case 'ASSIGNMENT_GRADED':
        return {
          icon: <Award className="w-4 h-4 text-amber-600" />,
          bg: 'bg-amber-50 border-amber-200',
          badgeText: 'Assignment Graded',
          badgeClass: 'text-amber-800 bg-amber-100',
        };
      case 'PAYMENT_SUCCESS':
      case 'INVOICE_CREATED':
        return {
          icon: <CreditCard className="w-4 h-4 text-emerald-600" />,
          bg: 'bg-emerald-50 border-emerald-200',
          badgeText: 'Receipt & Invoice',
          badgeClass: 'text-emerald-700 bg-emerald-100',
        };
      case 'PAYMENT_FAILED':
        return {
          icon: <AlertTriangle className="w-4 h-4 text-rose-600" />,
          bg: 'bg-rose-50 border-rose-200',
          badgeText: 'Payment Alert',
          badgeClass: 'text-rose-700 bg-rose-100',
        };
      case 'PASSWORD_CHANGED':
      case 'ACCOUNT_SECURITY':
        return {
          icon: <ShieldCheck className="w-4 h-4 text-indigo-600" />,
          bg: 'bg-indigo-50 border-indigo-200',
          badgeText: 'Account Security',
          badgeClass: 'text-indigo-700 bg-indigo-100',
        };
      default:
        return {
          icon: <Bell className="w-4 h-4 text-brand-blue" />,
          bg: 'bg-slate-50 border-slate-200',
          badgeText: 'Announcement',
          badgeClass: 'text-slate-700 bg-slate-100',
        };
    }
  };

  return (
    <div className="relative" ref={dropdownRef}>
      {/* Bell Button */}
      <button
        onClick={() => setIsOpen((prev) => !prev)}
        className={buttonClassName}
        title="View Notifications"
        aria-label="View notifications"
      >
        <Bell className="w-5 h-5 transition-transform hover:scale-110" />
        {unreadCount > 0 && (
          <span className={badgeClassName}>
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {/* Fixed backdrop click overlay to ensure dropdown is on top and closes on outside click */}
      {isOpen && (
        <div
          className="fixed inset-0 z-[9998] bg-transparent"
          onClick={() => setIsOpen(false)}
        />
      )}

      {/* Dropdown Panel */}
      {isOpen && (
        <div className="absolute right-0 mt-2 w-80 sm:w-96 max-h-[85vh] rounded-2xl bg-white shadow-2xl border border-slate-200/90 z-[9999] overflow-hidden flex flex-col animate-in fade-in slide-in-from-top-2 duration-150">
          {/* Header */}
          <div className="p-4 border-b border-slate-100 bg-slate-50/70 flex items-center justify-between shrink-0">
            <div className="flex items-center gap-2">
              <h3 className="font-extrabold text-slate-800 text-sm">Notifications</h3>
              {unreadCount > 0 && (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-rose-500 text-white">
                  {unreadCount} new
                </span>
              )}
            </div>

            {unreadCount > 0 && (
              <button
                onClick={handleMarkAllRead}
                className="text-xs font-bold text-brand-navy hover:text-brand-orange flex items-center gap-1 transition-colors cursor-pointer"
                title="Mark all notifications as read"
              >
                <CheckCheck className="w-3.5 h-3.5" />
                Mark all read
              </button>
            )}
          </div>

          {/* Filter Tabs */}
          <div className="flex border-b border-slate-100 px-4 pt-2 gap-4 text-xs font-bold">
            <button
              onClick={() => setFilter('all')}
              className={`pb-2 transition-colors border-b-2 cursor-pointer ${
                filter === 'all'
                  ? 'border-brand-navy text-brand-navy'
                  : 'border-transparent text-slate-400 hover:text-slate-600'
              }`}
            >
              All
            </button>
            <button
              onClick={() => setFilter('unread')}
              className={`pb-2 transition-colors border-b-2 cursor-pointer ${
                filter === 'unread'
                  ? 'border-brand-navy text-brand-navy'
                  : 'border-transparent text-slate-400 hover:text-slate-600'
              }`}
            >
              Unread ({unreadCount})
            </button>
          </div>

          {/* Notifications List */}
          <div className="max-h-[380px] overflow-y-auto divide-y divide-slate-100">
            {loading && notifications.length === 0 ? (
              <div className="py-12 flex flex-col items-center justify-center text-slate-400">
                <Loader2 className="w-6 h-6 animate-spin mb-2" />
                <p className="text-xs font-semibold">Loading updates...</p>
              </div>
            ) : notifications.length === 0 ? (
              <div className="py-12 px-6 text-center text-slate-400">
                <Bell className="w-8 h-8 mx-auto text-slate-300 mb-2 stroke-1" />
                <p className="text-xs font-bold text-slate-600">No notifications yet</p>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  {filter === 'unread'
                    ? "You're all caught up with your classes and tasks!"
                    : 'Class schedules, assignments, and updates will appear here.'}
                </p>
              </div>
            ) : (
              notifications.map((item) => {
                const meta = getTypeMeta(item.type);
                return (
                  <div
                    key={item.id}
                    onClick={() => {
                      if (!item.isRead) handleMarkAsRead(item.id);
                    }}
                    className={`p-3.5 transition-all flex gap-3 items-start group cursor-pointer ${
                      item.isRead ? 'bg-white hover:bg-slate-50/80' : 'bg-blue-50/40 hover:bg-blue-50/70'
                    }`}
                  >
                    {/* Icon */}
                    <div
                      className={`w-8 h-8 rounded-xl shrink-0 flex items-center justify-center border shadow-2xs ${meta.bg}`}
                    >
                      {meta.icon}
                    </div>

                    {/* Content */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-1 mb-0.5">
                        <span
                          className={`text-[9px] font-black uppercase px-2 py-0.5 rounded-md ${meta.badgeClass}`}
                        >
                          {meta.badgeText}
                        </span>
                        <span className="text-[10px] text-slate-400 font-semibold shrink-0">
                          {formatNotificationTime(item.createdAt)}
                        </span>
                      </div>

                      <h4
                        className={`text-xs ${
                          item.isRead ? 'font-bold text-slate-700' : 'font-extrabold text-slate-900'
                        }`}
                      >
                        {item.title}
                      </h4>
                      <p className="text-[11px] text-slate-500 mt-0.5 leading-snug line-clamp-2">
                        {item.message}
                      </p>
                    </div>

                    {/* Actions */}
                    <div className="flex flex-col items-center gap-1.5 pt-0.5 shrink-0">
                      {!item.isRead && (
                        <span
                          className="w-2 h-2 rounded-full bg-brand-orange ring-2 ring-white"
                          title="Unread"
                        />
                      )}
                      <button
                        onClick={(e) => handleDelete(item.id, e)}
                        className="opacity-0 group-hover:opacity-100 text-slate-300 hover:text-rose-500 transition-opacity p-0.5"
                        title="Dismiss notification"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
};
