import React, { useState, useEffect } from 'react';
import { ParentService } from '../../services/parentService';
import type { ParentNotification } from '../../services/parentService';
import {
  Bell,
  CheckCircle2,
  Calendar,
  CreditCard,
  Info,
  CheckCheck,
  AlertCircle
} from 'lucide-react';

export const ParentNotifications: React.FC = () => {
  const [notifications, setNotifications] = useState<ParentNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchNotifications = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await ParentService.getNotifications();
      setNotifications(res.notifications || []);
      setUnreadCount(res.unreadCount || 0);
    } catch (err: any) {
      console.error('Error fetching parent notifications:', err);
      setError(err?.response?.data?.message || 'Failed to load notifications');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchNotifications();
  }, []);

  const handleMarkRead = async (id: string) => {
    try {
      await ParentService.markNotificationRead(id);
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, isRead: true } : n))
      );
      setUnreadCount((prev) => Math.max(0, prev - 1));
    } catch (err) {
      console.error('Failed to mark read:', err);
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await ParentService.markAllNotificationsRead();
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadCount(0);
    } catch (err) {
      console.error('Failed to mark all read:', err);
    }
  };

  if (loading && notifications.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[50vh]">
        <div className="animate-spin rounded-full h-10 w-10 border-4 border-brand-yellow border-t-brand-navy"></div>
        <p className="mt-3 text-sm font-bold text-slate-500">Loading notifications...</p>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Header */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-[11px] font-black uppercase tracking-wider text-brand-blue bg-blue-50 px-2.5 py-0.5 rounded-full">
            Notification Center
          </span>
          <h2 className="text-xl md:text-2xl font-black text-slate-800 mt-1">
            Parent Alerts & Announcements
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Stay updated with live class reminders, homework grading alerts, and payment receipts.
          </p>
        </div>

        {unreadCount > 0 && (
          <button
            onClick={handleMarkAllRead}
            className="bg-brand-navy/5 hover:bg-brand-navy hover:text-white text-brand-navy font-bold text-xs px-3.5 py-2 rounded-xl border border-slate-200 transition-all flex items-center gap-1.5 cursor-pointer self-start sm:self-auto"
          >
            <CheckCheck className="w-4 h-4" />
            Mark All as Read ({unreadCount})
          </button>
        )}
      </div>

      {error && (
        <div className="bg-rose-50 border border-rose-200 text-rose-800 text-sm p-4 rounded-xl flex items-center gap-3">
          <AlertCircle className="w-5 h-5 text-rose-500 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Notifications List */}
      {notifications.length === 0 ? (
        <div className="bg-white rounded-2xl p-10 border border-slate-200 text-center shadow-xs">
          <Bell className="w-12 h-12 text-slate-300 mx-auto mb-3" />
          <h3 className="text-base font-bold text-slate-700">No Notifications</h3>
          <p className="text-xs text-slate-400 mt-1">You are all caught up!</p>
        </div>
      ) : (
        <div className="space-y-3">
          {notifications.map((item) => {
            const isClassReminder = item.type === 'CLASS_REMINDER';
            const isPayment = item.type === 'PAYMENT';

            return (
              <div
                key={item.id}
                className={`p-4 rounded-2xl border transition-all flex items-start gap-4 ${
                  item.isRead
                    ? 'bg-white border-slate-200/80'
                    : 'bg-amber-50/30 border-amber-200/80 shadow-xs'
                }`}
              >
                {/* Type Icon */}
                <div
                  className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                    isClassReminder
                      ? 'bg-blue-100 text-blue-700'
                      : isPayment
                      ? 'bg-emerald-100 text-emerald-700'
                      : 'bg-purple-100 text-purple-700'
                  }`}
                >
                  {isClassReminder && <Calendar className="w-5 h-5" />}
                  {isPayment && <CreditCard className="w-5 h-5" />}
                  {!isClassReminder && !isPayment && <Info className="w-5 h-5" />}
                </div>

                <div className="flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="text-sm font-extrabold text-slate-800">{item.title}</h4>
                    <span className="text-[10px] text-slate-400 shrink-0">
                      {new Date(item.createdAt).toLocaleDateString()} at{' '}
                      {new Date(item.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>

                  <p className="text-xs text-slate-600 mt-1 leading-relaxed">{item.message}</p>

                  {!item.isRead && (
                    <div className="mt-2.5 flex items-center justify-end">
                      <button
                        onClick={() => handleMarkRead(item.id)}
                        className="text-[11px] font-bold text-brand-blue hover:underline flex items-center gap-1 cursor-pointer"
                      >
                        <CheckCircle2 className="w-3 h-3" /> Mark as Read
                      </button>
                    </div>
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
