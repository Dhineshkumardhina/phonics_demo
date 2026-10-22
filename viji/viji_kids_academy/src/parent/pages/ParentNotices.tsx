import React, { useState, useEffect } from 'react';
import { Card } from '../../components/ui/Card';
import { Bell, Search, Users, Calendar, Sparkles, MessageCircle } from 'lucide-react';
import { getMemoryToken } from '../../api/client';

interface NoticeItem {
  id: string;
  title: string;
  targetAudience: 'ALL' | 'STUDENTS' | 'PARENTS' | 'TEACHERS';
  content: string;
  date: string;
  createdAt?: string;
}

export const ParentNotices: React.FC = () => {
  const [notices, setNotices] = useState<NoticeItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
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
      .catch((err) => {
        console.error('Error fetching parent notices:', err);
      })
      .finally(() => setLoading(false));
  }, []);

  const filteredNotices = notices.filter((n) => {
    const q = searchQuery.toLowerCase().trim();
    return !q || n.title.toLowerCase().includes(q) || n.content.toLowerCase().includes(q);
  });

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Header */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-[11px] font-black uppercase tracking-wider text-purple-700 bg-purple-50 px-2.5 py-0.5 rounded-full border border-purple-200">
            Academy Notice Board
          </span>
          <h1 className="text-xl md:text-2xl font-black text-slate-900 mt-1.5 tracking-tight">
            Parent Announcements & Updates
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Important notices from Teacher Viji and Academy Administration for parents and families.
          </p>
        </div>

        <a
          href="https://wa.me/918220853392?text=Hello%20Teacher%20Viji,%20I%20have%20a%20query%20about%20the%20recent%20announcements."
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs px-4 py-2.5 rounded-xl shadow-xs transition-colors self-start sm:self-auto cursor-pointer"
        >
          <MessageCircle className="w-4 h-4" />
          <span>Ask Teacher Viji</span>
        </a>
      </div>

      {/* Search Input */}
      {notices.length > 0 && (
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search announcements..."
            className="w-full bg-white pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 text-xs focus:outline-hidden focus:ring-2 focus:ring-purple-500/20 shadow-xs"
          />
        </div>
      )}

      {/* Notices Stream */}
      {loading ? (
        <div className="p-12 text-center bg-white rounded-2xl border border-slate-200">
          <div className="animate-spin rounded-full h-8 w-8 border-4 border-brand-yellow border-t-brand-navy mx-auto mb-3"></div>
          <p className="text-xs text-slate-500 font-bold">Loading academy announcements...</p>
        </div>
      ) : filteredNotices.length === 0 ? (
        <div className="p-12 text-center bg-white rounded-2xl border border-slate-200 text-slate-500 space-y-2">
          <Bell className="w-10 h-10 text-slate-300 mx-auto" />
          <h3 className="text-base font-bold text-slate-800">No Announcements at this time</h3>
          <p className="text-xs text-slate-400 max-w-sm mx-auto">
            {searchQuery
              ? 'No notices match your search term. Clear the search to view all announcements.'
              : 'You are all caught up! New notices and holiday announcements from Teacher Viji will appear here.'}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredNotices.map((n) => (
            <Card
              key={n.id}
              className="border border-slate-200/90 hover:border-slate-300 transition-all bg-white shadow-xs overflow-hidden"
            >
              <Card.Content className="p-6 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                  <span className="text-[10px] font-black px-2.5 py-0.5 rounded-full uppercase tracking-wider bg-purple-50 text-purple-700 border border-purple-200 flex items-center gap-1.5">
                    <Sparkles className="w-3 h-3 text-purple-500" />
                    {n.targetAudience === 'ALL'
                      ? 'All Academy Members'
                      : n.targetAudience === 'PARENTS'
                      ? 'Parent Notice'
                      : 'Student & Family Notice'}
                  </span>
                  <span className="text-xs text-slate-400 font-mono font-medium flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5" />
                    {n.date || 'Active'}
                  </span>
                </div>

                <h2 className="text-lg font-black text-slate-900 tracking-tight">{n.title}</h2>

                <p className="text-xs sm:text-sm text-slate-700 leading-relaxed whitespace-pre-line bg-slate-50/70 p-4 rounded-xl border border-slate-100">
                  {n.content}
                </p>
              </Card.Content>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
};

export default ParentNotices;
