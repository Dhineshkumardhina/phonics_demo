import React, { useState, useEffect, useMemo } from 'react';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import {
  Trash2,
  Pencil,
  Plus,
  Search,
  Filter,
  CheckCircle2,
  AlertCircle,
  X,
  Bell,
  Send,
  Users,
  GraduationCap,
  HeartHandshake,
  BookOpen
} from 'lucide-react';
import { getMemoryToken } from '../../api/client';

export type NoticeAudience = 'ALL' | 'STUDENTS' | 'PARENTS' | 'TEACHERS';

export interface NoticeItem {
  id: string;
  title: string;
  targetAudience: NoticeAudience;
  content: string;
  date: string;
  createdAt?: string;
}

export const AdminNoticesManagement: React.FC = () => {
  const [notices, setNotices] = useState<NoticeItem[]>([]);
  const [loading, setLoading] = useState(true);

  // Form State for New Notice
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [targetAudience, setTargetAudience] = useState<NoticeAudience>('ALL');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Edit Modal State
  const [editingNotice, setEditingNotice] = useState<NoticeItem | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editContent, setEditContent] = useState('');
  const [editAudience, setEditAudience] = useState<NoticeAudience>('ALL');
  const [isUpdating, setIsUpdating] = useState(false);

  // Filter & Search State
  const [selectedFilter, setSelectedFilter] = useState<string>('ANY');
  const [searchQuery, setSearchQuery] = useState('');

  // Toast / Alert Notification State
  const [toast, setToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const showToast = (message: string, type: 'success' | 'error' = 'success') => {
    setToast({ message, type });
    setTimeout(() => {
      setToast(null);
    }, 4000);
  };

  const fetchNotices = async () => {
    try {
      setLoading(true);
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
      showToast('Could not load announcements from server', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchNotices();
  }, []);

  // Create Notice Handler
  const handleCreateNotice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !content.trim()) {
      showToast('Please provide both notice title and content', 'error');
      return;
    }

    try {
      setIsSubmitting(true);
      const token = getMemoryToken();
      const res = await fetch('/api/notices', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: JSON.stringify({
          title: title.trim(),
          content: content.trim(),
          targetAudience
        })
      });

      if (res.ok) {
        const json = await res.json();
        if (json.success && json.data) {
          setNotices((prev) => [json.data, ...prev]);
          setTitle('');
          setContent('');
          setTargetAudience('ALL');
          showToast('Notice published successfully and is now active across target portals!');
        } else {
          showToast(json.message || 'Failed to publish notice', 'error');
        }
      } else {
        const errJson = await res.json().catch(() => null);
        showToast(errJson?.message || 'Error publishing notice', 'error');
      }
    } catch (err) {
      console.error('Error posting notice:', err);
      showToast('Network error while publishing notice', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Open Edit Modal
  const openEditModal = (notice: NoticeItem) => {
    setEditingNotice(notice);
    setEditTitle(notice.title);
    setEditContent(notice.content);
    setEditAudience(notice.targetAudience);
  };

  // Close Edit Modal
  const closeEditModal = () => {
    setEditingNotice(null);
    setEditTitle('');
    setEditContent('');
    setEditAudience('ALL');
  };

  // Update Notice Handler
  const handleUpdateNotice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingNotice) return;
    if (!editTitle.trim() || !editContent.trim()) {
      showToast('Notice title and content cannot be empty', 'error');
      return;
    }

    try {
      setIsUpdating(true);
      const token = getMemoryToken();
      const res = await fetch(`/api/notices/${editingNotice.id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: JSON.stringify({
          title: editTitle.trim(),
          content: editContent.trim(),
          targetAudience: editAudience
        })
      });

      if (res.ok) {
        const json = await res.json();
        if (json.success && json.data) {
          setNotices((prev) =>
            prev.map((n) => (n.id === editingNotice.id ? { ...n, ...json.data } : n))
          );
          showToast('Notice updated successfully!');
          closeEditModal();
        } else {
          showToast(json.message || 'Failed to update notice', 'error');
        }
      } else {
        const errJson = await res.json().catch(() => null);
        showToast(errJson?.message || 'Error updating notice', 'error');
      }
    } catch (err) {
      console.error('Error updating notice:', err);
      showToast('Network error while updating notice', 'error');
    } finally {
      setIsUpdating(false);
    }
  };

  // Delete Notice Handler
  const handleDelete = async (id: string, noticeTitle: string) => {
    const confirmDelete = window.confirm(`Are you sure you want to delete notice: "${noticeTitle}"?`);
    if (!confirmDelete) return;

    // Optimistically remove from state
    const previousNotices = [...notices];
    setNotices((prev) => prev.filter((n) => n.id !== id));

    try {
      const token = getMemoryToken();
      const res = await fetch(`/api/notices/${id}`, {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        }
      });

      if (res.ok) {
        showToast('Notice deleted successfully');
      } else {
        setNotices(previousNotices);
        showToast('Failed to delete notice from server', 'error');
      }
    } catch (err) {
      console.error('Error deleting notice:', err);
      setNotices(previousNotices);
      showToast('Network error while deleting notice', 'error');
    }
  };

  // Audience Badge Styling Helper
  const getAudienceBadge = (audience: NoticeAudience) => {
    switch (audience) {
      case 'ALL':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-50 text-emerald-800 border border-emerald-200">
            <Users className="w-3 h-3 text-emerald-600" />
            All Portals (Students, Parents & Teachers)
          </span>
        );
      case 'STUDENTS':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-blue-50 text-blue-800 border border-blue-200">
            <GraduationCap className="w-3 h-3 text-blue-600" />
            Students Only
          </span>
        );
      case 'PARENTS':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-purple-50 text-purple-800 border border-purple-200">
            <HeartHandshake className="w-3 h-3 text-purple-600" />
            Parents Only
          </span>
        );
      case 'TEACHERS':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-amber-50 text-amber-800 border border-amber-200">
            <BookOpen className="w-3 h-3 text-amber-600" />
            Teachers & Tutors Only
          </span>
        );
      default:
        return (
          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-100 text-slate-700">
            {audience}
          </span>
        );
    }
  };

  // Filtered & Searched Notices
  const filteredNotices = useMemo(() => {
    return notices.filter((n) => {
      const matchesFilter = selectedFilter === 'ANY' || n.targetAudience === selectedFilter;
      const q = searchQuery.toLowerCase().trim();
      const matchesSearch =
        !q ||
        n.title.toLowerCase().includes(q) ||
        n.content.toLowerCase().includes(q) ||
        n.targetAudience.toLowerCase().includes(q);
      return matchesFilter && matchesSearch;
    });
  }, [notices, selectedFilter, searchQuery]);

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Toast Notification */}
      {toast && (
        <div
          className={`fixed top-5 right-5 z-50 p-4 rounded-xl shadow-lg border flex items-center gap-3 transition-all animate-in slide-in-from-top-4 ${
            toast.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-rose-50 border-rose-200 text-rose-900'
          }`}
        >
          {toast.type === 'success' ? (
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
          ) : (
            <AlertCircle className="w-5 h-5 text-rose-600 shrink-0" />
          )}
          <span className="text-xs font-bold">{toast.message}</span>
          <button
            onClick={() => setToast(null)}
            className="text-slate-400 hover:text-slate-700 cursor-pointer ml-2"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Header Banner */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-brand-navy/10 text-brand-navy">
              Academy Communication
            </span>
            <span className="text-xs font-semibold text-slate-500">
              Total Announcements: <strong>{notices.length}</strong>
            </span>
          </div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">
            Notice Board & Announcements Management
          </h1>
          <p className="text-xs text-slate-500 font-medium mt-0.5">
            Create, edit, update, or remove announcements visible to Students, Parents, and Teachers across their respective portals.
          </p>
        </div>
      </div>

      {/* Main Grid: Form on Left, Notices Stream on Right */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        
        {/* Left Column: Post Notice Form (5 cols on lg) */}
        <div className="lg:col-span-5 space-y-6">
          <Card className="border border-slate-200 shadow-xs bg-white">
            <Card.Header className="border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-brand-navy text-brand-yellow flex items-center justify-center font-bold">
                  <Send className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-bold text-slate-900 text-sm">Publish New Announcement</h3>
                  <p className="text-[11px] text-slate-500">Broadcast updates to target audience</p>
                </div>
              </div>
            </Card.Header>

            <Card.Content className="pt-4">
              <form onSubmit={handleCreateNotice} className="space-y-4 text-xs">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">
                    Notice Title <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. Jolly Phonics Term 2 Schedule & Sound Blending Practice"
                    className="w-full p-3 rounded-xl border border-slate-200 text-xs focus:outline-hidden focus:ring-2 focus:ring-brand-navy/20 font-medium"
                  />
                </div>

                <div>
                  <label className="font-bold text-slate-700 block mb-1">
                    Target Portal Audience <span className="text-rose-500">*</span>
                  </label>
                  <select
                    value={targetAudience}
                    onChange={(e) => setTargetAudience(e.target.value as NoticeAudience)}
                    className="w-full p-3 rounded-xl border border-slate-200 bg-white text-xs font-semibold focus:outline-hidden focus:ring-2 focus:ring-brand-navy/20 cursor-pointer"
                  >
                    <option value="ALL">🌐 All Portals (Students, Parents & Teachers)</option>
                    <option value="STUDENTS">🎓 Students Only</option>
                    <option value="PARENTS">👨‍👩‍👧 Parents Only</option>
                    <option value="TEACHERS">👩‍🏫 Teachers / Tutors Only</option>
                  </select>
                  <p className="text-[10px] text-slate-400 mt-1">
                    "All Portals" will display this notice on Student, Parent, and Teacher dashboards.
                  </p>
                </div>

                <div>
                  <label className="font-bold text-slate-700 block mb-1">
                    Notice Content & Details <span className="text-rose-500">*</span>
                  </label>
                  <textarea
                    rows={5}
                    required
                    value={content}
                    onChange={(e) => setContent(e.target.value)}
                    placeholder="Write detailed instructions, class timing changes, holiday dates, or homework instructions..."
                    className="w-full p-3 rounded-xl border border-slate-200 text-xs focus:outline-hidden focus:ring-2 focus:ring-brand-navy/20 leading-relaxed font-normal"
                  />
                </div>

                <Button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full bg-brand-navy hover:bg-brand-navy/90 text-white font-bold rounded-xl py-3 flex items-center justify-center gap-2 cursor-pointer shadow-xs transition-all"
                >
                  <Send className="w-4 h-4 text-brand-yellow" />
                  <span>{isSubmitting ? 'Publishing Notice...' : 'Publish Announcement'}</span>
                </Button>
              </form>
            </Card.Content>
          </Card>

          {/* Quick Visibility Helper Guide */}
          <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-2 text-xs">
            <h4 className="font-bold text-slate-800 flex items-center gap-1.5">
              <Bell className="w-4 h-4 text-brand-orange" />
              Audience Visibility Rules
            </h4>
            <ul className="space-y-1.5 text-[11px] text-slate-600 leading-normal">
              <li>• <strong>All Portals:</strong> Visible on Student Notice Board, Parent Dashboard & Notice Board, and Teacher Workspace.</li>
              <li>• <strong>Parents Only:</strong> Visible exclusively in the Parent Portal for tuition, milestones, and home tips.</li>
              <li>• <strong>Students Only:</strong> Visible to enrolled learners for fun drills and class schedules.</li>
              <li>• <strong>Teachers Only:</strong> Visible to tutors for pedagogical memos and syllabus instructions.</li>
            </ul>
          </div>
        </div>

        {/* Right Column: Notices Stream & Filter Controls (7 cols on lg) */}
        <div className="lg:col-span-7 space-y-4">
          
          {/* Search & Filter Bar */}
          <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search announcements by title or keywords..."
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-xs focus:outline-hidden focus:ring-2 focus:ring-brand-navy/20"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 text-xs"
                >
                  ✕
                </button>
              )}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <Filter className="w-4 h-4 text-slate-500" />
              <select
                value={selectedFilter}
                onChange={(e) => setSelectedFilter(e.target.value)}
                className="py-2 px-3 rounded-xl border border-slate-200 bg-white text-xs font-semibold focus:outline-hidden focus:ring-2 focus:ring-brand-navy/20 cursor-pointer"
              >
                <option value="ANY">All Audiences ({notices.length})</option>
                <option value="ALL">🌐 All Portals</option>
                <option value="STUDENTS">🎓 Students Only</option>
                <option value="PARENTS">👨‍👩‍👧 Parents Only</option>
                <option value="TEACHERS">👩‍🏫 Teachers Only</option>
              </select>
            </div>
          </div>

          {/* Notices Stream */}
          {loading ? (
            <Card>
              <Card.Content className="p-12 text-center text-slate-400">
                <div className="animate-spin rounded-full h-8 w-8 border-4 border-brand-yellow border-t-brand-navy mx-auto mb-3"></div>
                <p className="text-xs font-bold text-slate-600">Loading notices...</p>
              </Card.Content>
            </Card>
          ) : filteredNotices.length === 0 ? (
            <Card>
              <Card.Content className="p-10 text-center text-slate-400 font-medium space-y-2">
                <Bell className="w-10 h-10 text-slate-300 mx-auto" />
                <h4 className="text-sm font-bold text-slate-700">No Announcements Found</h4>
                <p className="text-xs text-slate-500 max-w-sm mx-auto">
                  {searchQuery || selectedFilter !== 'ANY'
                    ? 'No notices match your current search or audience filter. Try clearing filters.'
                    : 'No notices published yet. Use the form on the left to broadcast your first announcement.'}
                </p>
                {(searchQuery || selectedFilter !== 'ANY') && (
                  <Button
                    onClick={() => {
                      setSearchQuery('');
                      setSelectedFilter('ANY');
                    }}
                    className="mt-2 text-xs bg-slate-100 hover:bg-slate-200 text-slate-700 py-1.5 px-3 rounded-lg"
                  >
                    Reset Filters
                  </Button>
                )}
              </Card.Content>
            </Card>
          ) : (
            filteredNotices.map((n) => (
              <Card
                key={n.id}
                className="border border-slate-200/90 shadow-xs hover:border-slate-300 transition-all bg-white"
              >
                <Card.Content className="p-5 space-y-3">
                  {/* Top Bar: Target Audience Badge & Date */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>{getAudienceBadge(n.targetAudience)}</div>
                    <span className="text-[11px] text-slate-400 font-mono font-medium">
                      Date: {n.date || 'Active'}
                    </span>
                  </div>

                  {/* Notice Title */}
                  <h3 className="font-black text-slate-900 text-base sm:text-lg tracking-tight">
                    {n.title}
                  </h3>

                  {/* Notice Content */}
                  <p className="text-xs sm:text-sm text-slate-600 leading-relaxed whitespace-pre-line bg-slate-50/60 p-3.5 rounded-xl border border-slate-100">
                    {n.content}
                  </p>

                  {/* Actions: Edit & Delete */}
                  <div className="pt-2 flex items-center justify-end gap-2 border-t border-slate-100">
                    <button
                      onClick={() => openEditModal(n)}
                      className="px-3 py-1.5 rounded-xl bg-slate-100 text-slate-700 hover:bg-brand-navy hover:text-white font-bold text-xs flex items-center gap-1.5 transition-all cursor-pointer shadow-2xs"
                      title="Edit Notice"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      <span>Edit Notice</span>
                    </button>

                    <button
                      onClick={() => handleDelete(n.id, n.title)}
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
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-lg w-full overflow-hidden animate-in zoom-in-95 duration-150">
            {/* Modal Header */}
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
                onClick={closeEditModal}
                className="w-8 h-8 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200 flex items-center justify-center transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Form */}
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
                  className="w-full p-3 rounded-xl border border-slate-200 text-xs font-semibold focus:outline-hidden focus:ring-2 focus:ring-brand-navy/20"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">
                  Target Audience <span className="text-rose-500">*</span>
                </label>
                <select
                  value={editAudience}
                  onChange={(e) => setEditAudience(e.target.value as NoticeAudience)}
                  className="w-full p-3 rounded-xl border border-slate-200 bg-white text-xs font-semibold focus:outline-hidden focus:ring-2 focus:ring-brand-navy/20 cursor-pointer"
                >
                  <option value="ALL">🌐 All Portals (Students, Parents & Teachers)</option>
                  <option value="STUDENTS">🎓 Students Only</option>
                  <option value="PARENTS">👨‍👩‍👧 Parents Only</option>
                  <option value="TEACHERS">👩‍🏫 Teachers / Tutors Only</option>
                </select>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">
                  Notice Content & Announcement Details <span className="text-rose-500">*</span>
                </label>
                <textarea
                  rows={5}
                  required
                  value={editContent}
                  onChange={(e) => setEditContent(e.target.value)}
                  className="w-full p-3 rounded-xl border border-slate-200 text-xs focus:outline-hidden focus:ring-2 focus:ring-brand-navy/20 leading-relaxed font-normal"
                />
              </div>

              {/* Modal Action Buttons */}
              <div className="pt-3 flex items-center justify-end gap-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={closeEditModal}
                  disabled={isUpdating}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-100 font-bold text-xs transition-colors cursor-pointer"
                >
                  Cancel
                </button>

                <Button
                  type="submit"
                  disabled={isUpdating}
                  className="bg-brand-navy hover:bg-brand-navy/90 text-white font-bold rounded-xl px-5 py-2.5 flex items-center gap-2 cursor-pointer transition-all"
                >
                  <CheckCircle2 className="w-4 h-4 text-brand-yellow" />
                  <span>{isUpdating ? 'Updating Notice...' : 'Save & Update Notice'}</span>
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminNoticesManagement;
