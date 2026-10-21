import React, { useState, useEffect } from 'react';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Trash2 } from 'lucide-react';
import { getMemoryToken } from '../../api/client';

interface NoticeItem {
  id: string;
  title: string;
  targetAudience: 'ALL' | 'STUDENTS' | 'TEACHERS';
  content: string;
  date: string;
}

const INITIAL_NOTICES: NoticeItem[] = [];

export const AdminNoticesManagement: React.FC = () => {
  const [notices, setNotices] = useState<NoticeItem[]>(INITIAL_NOTICES);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [targetAudience, setTargetAudience] = useState<'ALL' | 'STUDENTS' | 'TEACHERS'>('ALL');

  const fetchNotices = async () => {
    try {
      const token = getMemoryToken();
      const res = await fetch('/api/notices', {
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        }
      });
      if (res.ok) {
        const json = await res.json();
        if (json.success && Array.isArray(json.data)) {
          setNotices(json.data);
        }
      }
    } catch (err) {
      console.error('Error fetching notices:', err);
    }
  };

  useEffect(() => {
    fetchNotices();
  }, []);

  const handleCreateNotice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title || !content) return;

    try {
      const token = getMemoryToken();
      const res = await fetch('/api/notices', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: JSON.stringify({ title, content, targetAudience })
      });
      if (res.ok) {
        const json = await res.json();
        if (json.success && json.data) {
          setNotices([json.data, ...notices]);
        }
      }
    } catch (err) {
      console.error('Error posting notice:', err);
    }

    setTitle('');
    setContent('');
  };

  const handleDelete = async (id: string) => {
    setNotices(notices.filter(n => n.id !== id));
    try {
      const token = getMemoryToken();
      await fetch(`/api/notices/${id}`, {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        }
      });
    } catch (err) {
      console.error('Error deleting notice:', err);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Notice Board &amp; Announcements</h1>
          <p className="text-sm text-slate-500">Post announcements visible on Student and Teacher Portals.</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Post Notice Form */}
        <Card>
          <Card.Header>
            <h3 className="font-bold text-slate-900">Post New Notice</h3>
          </Card.Header>
          <Card.Content>
            <form onSubmit={handleCreateNotice} className="space-y-4 text-xs">
              <div>
                <label className="font-bold text-slate-700 block mb-1">Title *</label>
                <input type="text" required value={title} onChange={e => setTitle(e.target.value)} placeholder="Notice title..." className="w-full p-2.5 rounded-xl border border-slate-200" />
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Target Audience</label>
                <select value={targetAudience} onChange={e => setTargetAudience(e.target.value as any)} className="w-full p-2.5 rounded-xl border border-slate-200 bg-white">
                  <option value="ALL">All (Students &amp; Tutors)</option>
                  <option value="STUDENTS">Students Only</option>
                  <option value="TEACHERS">Tutors Only</option>
                </select>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Notice Content *</label>
                <textarea rows={4} required value={content} onChange={e => setContent(e.target.value)} placeholder="Write details..." className="w-full p-2.5 rounded-xl border border-slate-200" />
              </div>

              <Button type="submit" className="w-full bg-brand-navy text-white font-bold rounded-xl py-2.5">
                Publish Notice
              </Button>
            </form>
          </Card.Content>
        </Card>

        {/* Notices Stream */}
        <div className="lg:col-span-2 space-y-4">
          {notices.length === 0 ? (
            <Card>
              <Card.Content className="p-8 text-center text-slate-400 font-medium">
                No active announcements published. Use the form on the left to publish announcements to students and tutors.
              </Card.Content>
            </Card>
          ) : (
            notices.map(n => (
              <Card key={n.id}>
                <Card.Content className="p-5 flex justify-between items-start gap-4">
                  <div className="space-y-2">
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 rounded text-[10px] font-extrabold bg-brand-yellow/20 text-brand-navy uppercase">
                        Target: {n.targetAudience}
                      </span>
                      <span className="text-xs text-slate-400 font-semibold">{n.date}</span>
                    </div>
                    <h4 className="font-extrabold text-slate-900 text-lg">{n.title}</h4>
                    <p className="text-sm text-slate-600 leading-relaxed">{n.content}</p>
                  </div>
                  <button 
                    onClick={() => handleDelete(n.id)} 
                    className="px-2.5 py-1.5 rounded-xl bg-rose-50 text-rose-700 hover:bg-rose-600 hover:text-white border border-rose-200 font-bold text-xs flex items-center gap-1 transition-all cursor-pointer shadow-xs shrink-0"
                    title="Delete Notice"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Delete</span>
                  </button>
                </Card.Content>
              </Card>
            ))
          )}
        </div>

      </div>
    </div>
  );
};
