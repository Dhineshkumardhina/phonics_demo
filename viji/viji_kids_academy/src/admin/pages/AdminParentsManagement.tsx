import React, { useState, useEffect } from 'react';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { 
  Users, UserPlus, Search, Phone, Mail, MessageSquare, 
  Link as LinkIcon, CheckCircle, AlertCircle, 
  MapPin, Briefcase, X, RefreshCw, Trash2
} from 'lucide-react';
import { getWhatsAppLink } from '../../services/phonicsService';
import { getMemoryToken } from '../../api/client';

export interface LinkedStudent {
  id: string;
  studentIdNumber: string;
  name: string;
  email: string;
  status: string;
  age?: number;
  gradeOrLevel?: string;
}

export interface ParentItem {
  id: string;
  userId: string;
  name: string;
  email: string;
  phone: string;
  occupation: string;
  status: 'ACTIVE' | 'INACTIVE';
  isActive: boolean;
  address?: string | null;
  city?: string | null;
  state?: string | null;
  createdAt: string;
  linkedStudents: LinkedStudent[];
}

export interface SimpleStudent {
  id: string;
  studentIdNumber?: string;
  studentId?: string;
  name: string;
  gradeOrLevel?: string;
  level?: string;
}

export const AdminParentsManagement: React.FC = () => {
  const [parents, setParents] = useState<ParentItem[]>([]);
  const [students, setStudents] = useState<SimpleStudent[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'INACTIVE'>('ALL');
  const [linkFilter, setLinkFilter] = useState<'ALL' | 'LINKED' | 'UNLINKED'>('ALL');

  // Add Parent Modal State
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [parentName, setParentName] = useState('');
  const [parentEmail, setParentEmail] = useState('');
  const [parentPassword, setParentPassword] = useState('');
  const [parentPhone, setParentPhone] = useState('');
  const [parentOccupation, setParentOccupation] = useState('Parent/Guardian');
  const [parentCity, setParentCity] = useState('');
  const [parentState, setParentState] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Link Student Modal State
  const [isLinkModalOpen, setIsLinkModalOpen] = useState(false);
  const [selectedParent, setSelectedParent] = useState<ParentItem | null>(null);
  const [selectedStudentId, setSelectedStudentId] = useState('');
  const [linkSubmitting, setLinkSubmitting] = useState(false);
  const [linkError, setLinkError] = useState<string | null>(null);

  // Success Notification banner
  const [bannerSuccess, setBannerSuccess] = useState<string | null>(null);

  const fetchParentsAndStudents = async () => {
    try {
      setLoading(true);
      const token = getMemoryToken();
      const authHeaders: HeadersInit = {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {})
      };

      const [parentsRes, studentsRes] = await Promise.all([
        fetch('/api/parents', { credentials: 'include', headers: authHeaders }),
        fetch('/api/students', { credentials: 'include', headers: authHeaders })
      ]);

      if (parentsRes.ok) {
        const pJson = await parentsRes.json();
        if (pJson.success && Array.isArray(pJson.data)) {
          setParents(pJson.data);
        }
      }

      if (studentsRes.ok) {
        const sJson = await studentsRes.json();
        if (sJson.success && Array.isArray(sJson.data)) {
          setStudents(sJson.data);
        }
      }
    } catch (err) {
      console.error('Error fetching parent data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchParentsAndStudents();
  }, []);

  const handleCreateParent = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!parentName.trim() || !parentEmail.trim() || !parentPassword.trim()) {
      setFormError('Parent name, email, and password are required.');
      return;
    }

    try {
      setIsSubmitting(true);
      const token = getMemoryToken();
      const res = await fetch('/api/parents', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: JSON.stringify({
          name: parentName.trim(),
          email: parentEmail.trim().toLowerCase(),
          password: parentPassword,
          phone: parentPhone.trim(),
          occupation: parentOccupation.trim() || 'Parent',
          city: parentCity.trim() || undefined,
          state: parentState.trim() || undefined
        })
      });

      const json = await res.json();
      if (res.ok && json.success) {
        setBannerSuccess(`Parent account created for "${parentName.trim()}". Login credentials active.`);
        setIsAddModalOpen(false);
        setParentName('');
        setParentEmail('');
        setParentPhone('');
        setParentOccupation('Parent/Guardian');
        setParentCity('');
        setParentState('');
        await fetchParentsAndStudents();
        setTimeout(() => setBannerSuccess(null), 5000);
      } else {
        setFormError(json.message || 'Failed to create parent account.');
      }
    } catch (err: any) {
      setFormError(err.message || 'Network error while creating parent.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleOpenLinkModal = (parent: ParentItem) => {
    setSelectedParent(parent);
    setSelectedStudentId(students[0]?.id || '');
    setLinkError(null);
    setIsLinkModalOpen(true);
  };

  const handleLinkStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedParent || !selectedStudentId) {
      setLinkError('Please select a student to link.');
      return;
    }

    try {
      setLinkSubmitting(true);
      setLinkError(null);
      const token = getMemoryToken();
      const res = await fetch(`/api/parents/${selectedParent.id}/link-student`, {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: JSON.stringify({ studentId: selectedStudentId })
      });

      const json = await res.json();
      if (res.ok && json.success) {
        setBannerSuccess(`Child successfully linked to parent ${selectedParent.name}!`);
        setIsLinkModalOpen(false);
        setSelectedParent(null);
        await fetchParentsAndStudents();
        setTimeout(() => setBannerSuccess(null), 4000);
      } else {
        setLinkError(json.message || 'Failed to link student.');
      }
    } catch (err: any) {
      setLinkError(err.message || 'Error linking student.');
    } finally {
      setLinkSubmitting(false);
    }
  };

  const handleUnlinkStudent = async (parentId: string, studentId: string, studentName: string) => {
    if (!window.confirm(`Are you sure you want to unlink "${studentName}" from this parent?`)) {
      return;
    }

    try {
      const token = getMemoryToken();
      const res = await fetch(`/api/parents/${parentId}/unlink-student/${studentId}`, {
        method: 'DELETE',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        }
      });

      const json = await res.json();
      if (res.ok && json.success) {
        setBannerSuccess(`Student unlinked successfully.`);
        await fetchParentsAndStudents();
        setTimeout(() => setBannerSuccess(null), 3000);
      } else {
        alert(json.message || 'Failed to unlink student.');
      }
    } catch (err: any) {
      alert(err.message || 'Error unlinking student.');
    }
  };

  const handleDeleteParent = async (parentId: string, parentName: string) => {
    if (!window.confirm(`Are you sure you want to permanently delete parent "${parentName}"? Any linked children will be safely unlinked, and this parent user account will be completely removed.`)) {
      return;
    }

    try {
      const token = getMemoryToken();
      const res = await fetch(`/api/parents/${parentId}`, {
        method: 'DELETE',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        }
      });

      const json = await res.json().catch(() => null);
      if (res.ok && json?.success) {
        setBannerSuccess(`Parent "${parentName}" was successfully deleted.`);
        setParents(prev => prev.filter(p => p.id !== parentId && p.userId !== parentId));
        setTimeout(() => setBannerSuccess(null), 3500);
      } else {
        alert(json?.message || 'Failed to delete parent account.');
      }
    } catch (err: any) {
      console.error('Delete parent error:', err);
      alert(err.message || 'Error deleting parent account.');
    }
  };

  // Filtered Parents
  const filteredParents = parents.filter(p => {
    const parentNameMatch = (p.name || '').toLowerCase().includes(searchTerm.toLowerCase());
    const emailMatch = (p.email || '').toLowerCase().includes(searchTerm.toLowerCase());
    const phoneMatch = (p.phone || '').includes(searchTerm);
    const childMatch = (p.linkedStudents || []).some(s => 
      (s.name || '').toLowerCase().includes(searchTerm.toLowerCase()) || 
      (s.studentIdNumber || '').toLowerCase().includes(searchTerm.toLowerCase())
    );
    const matchesSearch = parentNameMatch || emailMatch || phoneMatch || childMatch;

    const matchesStatus = statusFilter === 'ALL' || p.status === statusFilter;
    const isLinked = (p.linkedStudents || []).length > 0;
    const matchesLink = linkFilter === 'ALL' || (linkFilter === 'LINKED' ? isLinked : !isLinked);

    return matchesSearch && matchesStatus && matchesLink;
  });

  const totalLinkedChildren = parents.reduce((acc, p) => acc + (p.linkedStudents?.length || 0), 0);

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white p-6 rounded-3xl border border-slate-100 shadow-sm">
        <div className="min-w-0 flex-1">
          <div className="inline-flex items-center gap-2 px-3 py-1 bg-amber-50 text-amber-900 border border-amber-200/60 rounded-full text-xs font-bold mb-2">
            <Users className="w-3.5 h-3.5 text-amber-600" />
            Family &amp; Guardian Directory
          </div>
          <h1 className="text-2xl font-black text-slate-900">Parent Management</h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            Manage registered parent accounts, contact details, and link children to guardian profiles.
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <Button
            variant="outline"
            onClick={fetchParentsAndStudents}
            className="rounded-xl text-xs font-bold border-slate-200 hover:bg-slate-50 flex items-center gap-1.5"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-brand-blue' : ''}`} />
            Refresh
          </Button>

          <Button 
            onClick={() => setIsAddModalOpen(true)}
            className="bg-brand-navy hover:bg-slate-800 text-white font-black text-xs rounded-xl shadow-md flex items-center gap-1.5"
          >
            <UserPlus className="w-4 h-4 text-brand-yellow" />
            Add Parent
          </Button>
        </div>
      </div>

      {/* Banner message */}
      {bannerSuccess && (
        <div className="p-4 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-2xl text-xs font-bold flex items-center gap-2.5 animate-in fade-in">
          <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{bannerSuccess}</span>
        </div>
      )}

      {/* Summary Stats Row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <Card className="p-4 bg-white border border-slate-200/80 rounded-2xl">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Total Parents</p>
          <p className="text-2xl font-black text-slate-900 mt-1">{parents.length}</p>
        </Card>
        <Card className="p-4 bg-white border border-slate-200/80 rounded-2xl">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Active Accounts</p>
          <p className="text-2xl font-black text-emerald-600 mt-1">
            {parents.filter(p => p.isActive).length}
          </p>
        </Card>
        <Card className="p-4 bg-white border border-slate-200/80 rounded-2xl">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Linked Students</p>
          <p className="text-2xl font-black text-brand-blue mt-1">{totalLinkedChildren}</p>
        </Card>
        <Card className="p-4 bg-white border border-slate-200/80 rounded-2xl">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Unlinked Parents</p>
          <p className="text-2xl font-black text-amber-600 mt-1">
            {parents.filter(p => (p.linkedStudents || []).length === 0).length}
          </p>
        </Card>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row gap-3 bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search by parent name, child name, email, or phone..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-4 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-brand-blue"
          />
        </div>

        <div className="flex items-center gap-2">
          <select
            value={statusFilter}
            onChange={(e: any) => setStatusFilter(e.target.value)}
            className="text-xs border rounded-xl p-2 bg-white font-medium text-slate-700 focus:outline-none focus:ring-1 focus:ring-brand-blue"
          >
            <option value="ALL">All Statuses</option>
            <option value="ACTIVE">Active</option>
            <option value="INACTIVE">Inactive</option>
          </select>

          <select
            value={linkFilter}
            onChange={(e: any) => setLinkFilter(e.target.value)}
            className="text-xs border rounded-xl p-2 bg-white font-medium text-slate-700 focus:outline-none focus:ring-1 focus:ring-brand-blue"
          >
            <option value="ALL">All Linkages</option>
            <option value="LINKED">Has Linked Children</option>
            <option value="UNLINKED">No Children Linked</option>
          </select>
        </div>
      </div>

      {/* Parents Directory Table */}
      <Card className="border border-slate-200 overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-black uppercase tracking-wider text-slate-500">
                <th className="py-3 px-4">Parent Details</th>
                <th className="py-3 px-4">Contact Info</th>
                <th className="py-3 px-4">Occupation &amp; City</th>
                <th className="py-3 px-4">Linked Students</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-400 font-bold">
                    Loading parent accounts...
                  </td>
                </tr>
              ) : filteredParents.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-400 font-bold">
                    No parents match the filter criteria.
                  </td>
                </tr>
              ) : (
                filteredParents.map((parent) => (
                  <tr key={parent.id} className="hover:bg-slate-50/60 transition-colors">
                    {/* Name & ID */}
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-3">
                        <div className="h-9 w-9 rounded-xl bg-amber-100 text-amber-900 font-black text-sm flex items-center justify-center shrink-0">
                          {parent.name.charAt(0)}
                        </div>
                        <div>
                          <p className="font-bold text-slate-900">{parent.name}</p>
                          <p className="text-[10px] text-slate-400">ID: {parent.id.slice(0, 12)}</p>
                        </div>
                      </div>
                    </td>

                    {/* Contact */}
                    <td className="py-3.5 px-4 space-y-1">
                      <div className="flex items-center gap-1.5 text-slate-700">
                        <Mail className="w-3.5 h-3.5 text-slate-400" />
                        <span>{parent.email}</span>
                      </div>
                      <div className="flex items-center gap-1.5 text-slate-500 text-[11px]">
                        <Phone className="w-3 h-3 text-slate-400" />
                        <span>{parent.phone || 'Not provided'}</span>
                      </div>
                    </td>

                    {/* Occupation & City */}
                    <td className="py-3.5 px-4 space-y-1">
                      <div className="flex items-center gap-1.5 text-slate-700 font-medium">
                        <Briefcase className="w-3 h-3 text-slate-400" />
                        <span>{parent.occupation || 'Guardian'}</span>
                      </div>
                      {(parent.city || parent.state) && (
                        <div className="flex items-center gap-1.5 text-slate-500 text-[11px]">
                          <MapPin className="w-3 h-3 text-slate-400" />
                          <span>{[parent.city, parent.state].filter(Boolean).join(', ')}</span>
                        </div>
                      )}
                    </td>

                    {/* Linked Students */}
                    <td className="py-3.5 px-4">
                      <div className="space-y-1.5">
                        {parent.linkedStudents && parent.linkedStudents.length > 0 ? (
                          parent.linkedStudents.map((child) => (
                            <div 
                              key={child.id} 
                              className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-blue-50 border border-blue-200 text-blue-900 rounded-lg text-[11px] font-bold mr-1 mb-1"
                            >
                              <span>🧒 {child.name}</span>
                              <span className="text-[10px] text-blue-600 bg-white px-1.5 py-0.2 rounded border border-blue-100">
                                {child.studentIdNumber || 'ID'}
                              </span>
                              <button
                                type="button"
                                onClick={() => handleUnlinkStudent(parent.id, child.id, child.name)}
                                title="Unlink Student"
                                className="text-blue-400 hover:text-rose-600 hover:bg-rose-50 rounded p-0.5 ml-0.5 cursor-pointer"
                              >
                                <X className="w-3 h-3" />
                              </button>
                            </div>
                          ))
                        ) : (
                          <span className="text-[11px] text-amber-600 font-semibold italic">
                            No children linked
                          </span>
                        )}
                      </div>
                    </td>

                    {/* Status */}
                    <td className="py-3.5 px-4">
                      <span className={`px-2.5 py-1 rounded-full text-[10px] font-black ${
                        parent.isActive 
                          ? 'bg-emerald-100 text-emerald-800' 
                          : 'bg-rose-100 text-rose-800'
                      }`}>
                        {parent.isActive ? 'ACTIVE' : 'INACTIVE'}
                      </span>
                    </td>

                    {/* Actions */}
                    <td className="py-3.5 px-4 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleOpenLinkModal(parent)}
                          className="text-[11px] font-bold text-brand-navy border-slate-200 hover:bg-slate-100 px-2 py-1 rounded-lg flex items-center gap-1"
                          title="Link Child to this Parent"
                        >
                          <LinkIcon className="w-3 h-3 text-brand-blue" />
                          Link Child
                        </Button>

                        {parent.phone && (
                          <a
                            href={getWhatsAppLink(`Hello ${parent.name}, greetings from Demo Platform!`)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="p-1.5 rounded-lg text-emerald-600 hover:bg-emerald-50 border border-emerald-200 transition-colors"
                            title="Chat on WhatsApp"
                          >
                            <MessageSquare className="w-3.5 h-3.5" />
                          </a>
                        )}

                        <button
                          type="button"
                          onClick={() => handleDeleteParent(parent.id, parent.name)}
                          className="p-1.5 rounded-lg text-rose-500 hover:text-white hover:bg-rose-600 border border-rose-200 transition-colors cursor-pointer"
                          title={`Delete parent account ${parent.name}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* MODAL 1: ADD PARENT */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-100 animate-in fade-in zoom-in-95">
            <div className="flex justify-between items-center pb-4 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <div className="h-8 w-8 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center">
                  <UserPlus className="w-4 h-4" />
                </div>
                <h3 className="text-base font-black text-slate-900">Add Parent Account</h3>
              </div>
              <button 
                onClick={() => setIsAddModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-600 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {formError && (
              <div className="mt-4 p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold rounded-xl flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{formError}</span>
              </div>
            )}

            <form onSubmit={handleCreateParent} className="mt-4 space-y-3.5">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Parent Full Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Ramesh Kumar"
                  value={parentName}
                  onChange={(e) => setParentName(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 focus:ring-1 focus:ring-brand-blue"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Email Address *</label>
                <input
                  type="email"
                  required
                  placeholder="parent@example.com"
                  value={parentEmail}
                  onChange={(e) => setParentEmail(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 focus:ring-1 focus:ring-brand-blue"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">WhatsApp / Phone</label>
                  <input
                    type="tel"
                    placeholder="Enter phone number"
                    value={parentPhone}
                    onChange={(e) => setParentPhone(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 focus:ring-1 focus:ring-brand-blue"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Occupation</label>
                  <input
                    type="text"
                    placeholder="e.g. Engineer"
                    value={parentOccupation}
                    onChange={(e) => setParentOccupation(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 focus:ring-1 focus:ring-brand-blue"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">City</label>
                  <input
                    type="text"
                    placeholder="e.g. Chennai"
                    value={parentCity}
                    onChange={(e) => setParentCity(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 focus:ring-1 focus:ring-brand-blue"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">State</label>
                  <input
                    type="text"
                    placeholder="e.g. Tamil Nadu"
                    value={parentState}
                    onChange={(e) => setParentState(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 focus:ring-1 focus:ring-brand-blue"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Initial Password</label>
                <input
                  type="password"
                  autoComplete="new-password"
                  required
                  value={parentPassword}
                  onChange={(e) => setParentPassword(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 focus:ring-1 focus:ring-brand-blue font-mono"
                />
                <p className="text-[10px] text-slate-400 mt-1">Enter a temporary password for the new account.</p>
              </div>

              <div className="flex justify-end gap-2.5 pt-3 border-t border-slate-100">
                <Button 
                  type="button" 
                  variant="outline"
                  onClick={() => setIsAddModalOpen(false)}
                  className="rounded-xl text-xs font-bold"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={isSubmitting}
                  className="bg-brand-navy hover:bg-slate-800 text-white font-black text-xs rounded-xl"
                >
                  {isSubmitting ? 'Creating...' : 'Create Parent'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: LINK STUDENT TO PARENT */}
      {isLinkModalOpen && selectedParent && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-100 animate-in fade-in zoom-in-95">
            <div className="flex justify-between items-center pb-4 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <div className="h-8 w-8 rounded-xl bg-blue-100 text-blue-800 flex items-center justify-center">
                  <LinkIcon className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-black text-slate-900">Link Child to Parent</h3>
                  <p className="text-[11px] text-slate-500">Parent: {selectedParent.name}</p>
                </div>
              </div>
              <button 
                onClick={() => setIsLinkModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-600 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {linkError && (
              <div className="mt-4 p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold rounded-xl flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{linkError}</span>
              </div>
            )}

            <form onSubmit={handleLinkStudent} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Select Student from Academy Roster:
                </label>
                <select
                  value={selectedStudentId}
                  onChange={(e) => setSelectedStudentId(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-brand-blue"
                  required
                >
                  <option value="">-- Choose a student --</option>
                  {students.map((st) => (
                    <option key={st.id} value={st.id}>
                      {st.name} ({st.studentIdNumber || st.studentId || 'ID'}) {st.gradeOrLevel ? `• ${st.gradeOrLevel}` : ''}
                    </option>
                  ))}
                </select>
                <p className="text-[10px] text-slate-400 mt-1">
                  Once linked, this parent can monitor their child's attendance, assignments, and courses via the Parent Portal.
                </p>
              </div>

              <div className="flex justify-end gap-2.5 pt-3 border-t border-slate-100">
                <Button 
                  type="button" 
                  variant="outline"
                  onClick={() => setIsLinkModalOpen(false)}
                  className="rounded-xl text-xs font-bold"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={linkSubmitting}
                  className="bg-brand-blue hover:bg-blue-600 text-white font-black text-xs rounded-xl"
                >
                  {linkSubmitting ? 'Linking...' : 'Confirm Link'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
