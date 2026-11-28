import React, { useState, useEffect } from 'react';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { 
  Search, Plus, MessageSquare, Shield, Lock, Eye, EyeOff, 
  UserPlus, CheckCircle, XCircle, AlertCircle, Copy, UserCheck, Check, Trash2
} from 'lucide-react';
import { getWhatsAppLink } from '../../services/phonicsService';
import { getMemoryToken } from '../../api/client';

interface StudentItem {
  id: string;
  studentId: string;
  name: string;
  email?: string;
  parentName: string;
  parentId?: string | null;
  parentEmail?: string | null;
  parentPhone?: string | null;
  hasParentAccount?: boolean;
  age: string;
  phone: string;
  level: 'LEVEL_1' | 'LEVEL_2';
  teacherAssigned: string;
  feeStatus: 'PAID' | 'PENDING' | 'OVERDUE';
  joinedDate: string;
}

export const AdminStudentsManagement: React.FC = () => {
  const [students, setStudents] = useState<StudentItem[]>([]);
  const [teachersList, setTeachersList] = useState<Array<{ id: string; name: string; specialization?: string }>>([
    { id: 'teacher-viji-01', name: 'Demo Instructor', specialization: 'Lead Phonics Specialist' }
  ]);
  const [searchTerm, setSearchTerm] = useState('');
  const [levelFilter, setLevelFilter] = useState('ALL');
  const [feeFilter, setFeeFilter] = useState('ALL');
  const [loading, setLoading] = useState(true);

  // New Student Enrollment Modal State
  const [isEnrollModalOpen, setIsEnrollModalOpen] = useState(false);
  const [newStudentId, setNewStudentId] = useState('DEMO-2026-001');
  const [name, setName] = useState('');
  const [studentEmail, setStudentEmail] = useState('');
  const [studentPassword, setStudentPassword] = useState('');
  const [showStudentPassword, setShowStudentPassword] = useState(false);
  const [parentName, setParentName] = useState('');
  const [age, setAge] = useState('');
  const [phone, setPhone] = useState('');
  const [level, setLevel] = useState<'LEVEL_1' | 'LEVEL_2'>('LEVEL_1');
  const [teacher, setTeacher] = useState('Demo Instructor');
  const [enrollFeeStatus, setEnrollFeeStatus] = useState<StudentItem['feeStatus']>('PAID');
  const [enrollSubmitting, setEnrollSubmitting] = useState(false);
  const [enrollError, setEnrollError] = useState<string | null>(null);

  const STUDENTS_FEE_OVERRIDES_KEY = 'vka_students_fee_overrides';
  const STUDENTS_TEACHER_OVERRIDES_KEY = 'vka_students_teacher_overrides';

  const getFeeOverrides = (): Record<string, StudentItem['feeStatus']> => {
    try {
      const raw = localStorage.getItem(STUDENTS_FEE_OVERRIDES_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  };

  const saveFeeOverride = (studentId: string, status: StudentItem['feeStatus']) => {
    try {
      const overrides = getFeeOverrides();
      overrides[studentId] = status;
      localStorage.setItem(STUDENTS_FEE_OVERRIDES_KEY, JSON.stringify(overrides));
    } catch {}
  };

  const getTeacherOverrides = (): Record<string, string> => {
    try {
      const raw = localStorage.getItem(STUDENTS_TEACHER_OVERRIDES_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  };

  const saveTeacherOverride = (studentId: string, teacherName: string) => {
    try {
      const overrides = getTeacherOverrides();
      overrides[studentId] = teacherName;
      localStorage.setItem(STUDENTS_TEACHER_OVERRIDES_KEY, JSON.stringify(overrides));
    } catch {}
  };

  // Parent Creation Modal State (1-to-1 link for Super Admin)
  const [selectedStudentForParent, setSelectedStudentForParent] = useState<StudentItem | null>(null);
  const [newParentName, setNewParentName] = useState('');
  const [newParentEmail, setNewParentEmail] = useState('');
  const [newParentPassword, setNewParentPassword] = useState('');
  const [showParentPassword, setShowParentPassword] = useState(false);
  const [newParentPhone, setNewParentPhone] = useState('');
  const [parentSubmitting, setParentSubmitting] = useState(false);
  const [parentError, setParentError] = useState<string | null>(null);

  // Success Feedback
  const [createdCredentials, setCreatedCredentials] = useState<{
    studentName: string;
    studentId: string;
    email: string;
    password: string;
    rawStudentObj: any;
  } | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const fetchTeachers = async () => {
    try {
      const token = getMemoryToken() || localStorage.getItem('token') || localStorage.getItem('access_token');
      const res = await fetch('/api/teachers', {
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        }
      });
      if (res.ok) {
        const json = await res.json();
        if (json.success && Array.isArray(json.data) && json.data.length > 0) {
          setTeachersList(json.data);
          setTeacher(prev => prev || json.data[0].name);
        }
      }
    } catch (err) {
      console.error('Error fetching teachers:', err);
    }
  };

  const fetchStudents = async () => {
    try {
      setLoading(true);
      const token = getMemoryToken();
      const res = await fetch('/api/students', {
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        }
      });
      if (res.ok) {
        const json = await res.json();
        if (json.success && Array.isArray(json.data)) {
          const feeOverrides = getFeeOverrides();
          const teacherOverrides = getTeacherOverrides();
          const merged = json.data.map((s: StudentItem) => ({
            ...s,
            feeStatus: feeOverrides[s.id] || feeOverrides[s.studentId] || s.feeStatus || 'PAID',
            teacherAssigned: teacherOverrides[s.id] || teacherOverrides[s.studentId] || s.teacherAssigned || 'Demo Instructor',
          }));
          setStudents(merged);
          setNewStudentId(`DEMO-2026-00${json.data.length + 1}`);
        }
      }
    } catch (err) {
      console.error('Error fetching students:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStudents();
    fetchTeachers();
  }, []);

  const openEnrollModal = () => {
    setNewStudentId(`DEMO-2026-00${students.length + 1}`);
    setName('');
    setStudentEmail('');
    setStudentPassword('');
    setParentName('');
    setAge('');
    setPhone('');
    setLevel('LEVEL_1');
    setTeacher(teachersList.length > 0 ? teachersList[0].name : 'Demo Instructor');
    setEnrollFeeStatus('PAID');
    setEnrollError(null);
    setIsEnrollModalOpen(true);
  };

  const handleTeacherChange = async (id: string, nextTeacher: string) => {
    setStudents(prev => prev.map(s => s.id === id ? { ...s, teacherAssigned: nextTeacher } : s));
    saveTeacherOverride(id, nextTeacher);

    setToastMessage(`✓ Assigned tutor updated to ${nextTeacher}`);
    setTimeout(() => setToastMessage(null), 3000);

    try {
      const token = getMemoryToken();
      await fetch(`/api/students/${id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: JSON.stringify({ teacherAssigned: nextTeacher })
      });
    } catch (err) {
      console.error('Error updating assigned teacher:', err);
    }
  };

  const handleEnrollStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !studentEmail.trim() || !studentPassword.trim()) {
      setEnrollError('Student name, login email, and password are required');
      return;
    }

    try {
      setEnrollSubmitting(true);
      setEnrollError(null);
      const token = getMemoryToken();
      const res = await fetch('/api/students', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: JSON.stringify({
          studentId: newStudentId,
          name: name.trim(),
          email: studentEmail.trim().toLowerCase(),
          password: studentPassword,
          parentName: parentName ? parentName.trim() : 'Parent',
          age: age || '5 years',
          phone,
          level,
          teacherAssigned: teacher,
          feeStatus: enrollFeeStatus
        })
      });

      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.message || 'Failed to enroll student');
      }

      if (json.data?.id) {
        saveFeeOverride(json.data.id, enrollFeeStatus);
        saveTeacherOverride(json.data.id, teacher || 'Demo Instructor');
      }
      if (json.data?.studentId || newStudentId) {
        saveTeacherOverride(json.data?.studentId || newStudentId, teacher || 'Demo Instructor');
      }

      setIsEnrollModalOpen(false);
      await fetchStudents();

      setCreatedCredentials({
        studentName: json.data?.name || name,
        studentId: json.data?.studentId || newStudentId,
        email: json.data?.email || studentEmail,
        password: studentPassword,
        rawStudentObj: json.data
      });
    } catch (err: any) {
      setEnrollError(err.message || 'Error enrolling student');
    } finally {
      setEnrollSubmitting(false);
    }
  };

  const handleFeeStatusChange = async (id: string, nextStatus: StudentItem['feeStatus']) => {
    setStudents(prev => prev.map(s => s.id === id ? { ...s, feeStatus: nextStatus } : s));
    saveFeeOverride(id, nextStatus);

    setToastMessage(`✓ Fee status updated to ${nextStatus}`);
    setTimeout(() => setToastMessage(null), 3000);

    try {
      const token = getMemoryToken();
      await fetch(`/api/students/${id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: JSON.stringify({ feeStatus: nextStatus })
      });
    } catch (err) {
      console.error('Error updating fee status:', err);
    }
  };

  const openParentModal = (student: StudentItem) => {
    setSelectedStudentForParent(student);
    setNewParentName(student.parentName && student.parentName !== 'Parent' ? student.parentName : `${student.name}'s Parent`);
    setNewParentEmail(`parent.${student.studentId?.toLowerCase() || (student.id ? student.id.slice(-4) : 'student')}@example.com`);
    setNewParentPassword('');
    setNewParentPhone(student.phone || '');
    setParentError(null);
  };

  const handleCreateParentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedStudentForParent) return;

    if (!newParentName.trim() || !newParentEmail.trim()) {
      setParentError('Parent full name and login email are required');
      return;
    }

    try {
      setParentSubmitting(true);
      setParentError(null);
      const token = getMemoryToken();
      const res = await fetch(`/api/students/${selectedStudentForParent.id}/parent`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: JSON.stringify({
          name: newParentName.trim(),
          email: newParentEmail.trim().toLowerCase(),
          password: newParentPassword,
          phone: newParentPhone || selectedStudentForParent.phone
        })
      });

      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        if (json?.code === 'PARENT_ALREADY_LINKED') {
          setSelectedStudentForParent(null);
          await fetchStudents();
          setToastMessage(`✓ Exclusive parent login is already active for ${selectedStudentForParent.name}.`);
          setTimeout(() => setToastMessage(null), 6000);
          return;
        }
        throw new Error(json?.message || 'Failed to create parent account');
      }

      setSelectedStudentForParent(null);
      await fetchStudents();

      setToastMessage(`✓ Exclusive parent login created for ${json.data?.studentName || 'student'}. Parent Login: ${newParentEmail}`);
      setTimeout(() => setToastMessage(null), 6000);
    } catch (err: any) {
      // If a timeout occurred, check if the server completed the transaction in the background
      if (err?.name === 'TimeoutError' || err?.message?.toLowerCase().includes('timed out')) {
        try {
          const checkRes = await fetch('/api/students');
          if (checkRes.ok) {
            const checkJson = await checkRes.json();
            const found = checkJson.data?.find((s: any) => s.id === selectedStudentForParent.id || s.studentId === selectedStudentForParent.studentId);
            if (found && (found.hasParentAccount || found.parentId)) {
              setStudents(checkJson.data);
              setSelectedStudentForParent(null);
              setToastMessage(`✓ Exclusive parent login created for ${found.name}. Parent Login: ${found.parentEmail || newParentEmail}`);
              setTimeout(() => setToastMessage(null), 6000);
              return;
            }
          }
        } catch {
          // Fall through to display error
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

  const handleDeleteStudent = async (id: string, studentName: string) => {
    if (!window.confirm(`Are you sure you want to permanently remove "${studentName}"? This will delete all attendance, progress, and account records for this student.`)) {
      return;
    }
    try {
      const token = getMemoryToken();
      const res = await fetch(`/api/students/${id}`, {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        }
      });
      if (res.ok) {
        setStudents(prev => prev.filter(s => s.id !== id));
        setToastMessage(`Student "${studentName}" has been removed.`);
      } else {
        const err = await res.json();
        alert(err.message || 'Failed to delete student');
      }
    } catch (err) {
      console.error('Error deleting student:', err);
      alert('Error connecting to server to delete student.');
    }
  };

  const filteredStudents = students.filter(s => {
    const matchesSearch =
      s.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
      s.studentId.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (s.email && s.email.toLowerCase().includes(searchTerm.toLowerCase())) ||
      s.parentName.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesLevel = levelFilter === 'ALL' || s.level === levelFilter;
    const matchesFee = feeFilter === 'ALL' || s.feeStatus === feeFilter;
    return matchesSearch && matchesLevel && matchesFee;
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl font-bold text-slate-900">Student Directory &amp; Account Oversight</h1>
          <p className="text-sm text-slate-500">
            Super Admin access: Manage student credentials and exclusive 1-to-1 linked parent logins.
          </p>
        </div>
        <Button onClick={openEnrollModal} className="bg-brand-navy text-white hover:bg-brand-navy/90 text-sm font-bold gap-2 rounded-xl shrink-0">
          <Plus className="w-4 h-4 text-brand-yellow" /> Enroll New Student
        </Button>
      </div>

      {toastMessage && (
        <div className="p-4 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-2xl text-xs font-bold flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CheckCircle className="w-4 h-4 text-emerald-600" />
            <span>{toastMessage}</span>
          </div>
          <button onClick={() => setToastMessage(null)} className="text-emerald-600 hover:text-emerald-800">
            <XCircle className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Filters */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-white p-4 rounded-2xl border border-slate-200">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
          <input
            type="text"
            placeholder="Search student ID, name, email or parent..."
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-3 py-2 text-sm rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-brand-blue"
          />
        </div>

        <div>
          <select
            value={levelFilter}
            onChange={e => setLevelFilter(e.target.value)}
            className="w-full py-2 px-3 text-sm rounded-xl border border-slate-200 bg-white font-medium focus:outline-none"
          >
            <option value="ALL">All Levels</option>
            <option value="LEVEL_1">Level 1 (Basic Phonics)</option>
            <option value="LEVEL_2">Level 2 (Advanced Phonics)</option>
          </select>
        </div>

        <div>
          <select
            value={feeFilter}
            onChange={e => setFeeFilter(e.target.value)}
            className="w-full py-2 px-3 text-sm rounded-xl border border-slate-200 bg-white font-medium focus:outline-none"
          >
            <option value="ALL">All Fee Statuses</option>
            <option value="PAID">PAID</option>
            <option value="PENDING">PENDING</option>
            <option value="OVERDUE">OVERDUE</option>
          </select>
        </div>
      </div>

      {/* Table */}
      <Card>
        <Card.Content className="p-0">
          <div className="overflow-x-auto">
          <table className="w-full min-w-[800px] text-left border-collapse text-xs sm:text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold uppercase text-[11px]">
              <tr>
                <th className="p-4">Student &amp; Login Details</th>
                <th className="p-4">1-to-1 Linked Parent Login</th>
                <th className="p-4">Course Level</th>
                <th className="p-4">Tutor Assigned</th>
                <th className="p-4">Fee Status</th>
                <th className="p-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 font-medium text-xs">
              {loading ? (
                <tr>
                  <td colSpan={6} className="p-8 text-center text-slate-500">
                    Loading student directory...
                  </td>
                </tr>
              ) : filteredStudents.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-8 text-center text-slate-500">
                    No enrolled students in database. Click "Enroll New Student" above to register a learner.
                  </td>
                </tr>
              ) : (
                filteredStudents.map(student => {
                  const hasParent = Boolean(student.parentId || student.hasParentAccount);

                  return (
                    <tr key={student.id} className="hover:bg-slate-50/80 transition-colors">
                      {/* Student Info & Credentials */}
                      <td className="p-4">
                        <div className="flex items-center gap-1.5">
                          <span className="font-extrabold text-brand-navy">{student.studentId}</span>
                          <span className="text-[10px] text-slate-400">({student.age})</span>
                        </div>
                        <p className="font-bold text-slate-900 text-sm mt-0.5">{student.name}</p>
                        <div className="flex items-center gap-1 text-[11px] text-slate-500 mt-1 font-mono">
                          <Lock className="w-3 h-3 text-brand-blue" />
                          <span>{student.email || `${student.studentId}@example.com`}</span>
                        </div>
                      </td>

                      {/* 1-to-1 Parent Account Status */}
                      <td className="p-4">
                        {hasParent ? (
                          <div className="space-y-1">
                            <span className="inline-flex items-center gap-1 text-[10px] font-extrabold text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded-full">
                              <Shield className="w-3 h-3" /> ✓ Parent Login Active
                            </span>
                            <p className="font-bold text-slate-800">{student.parentName}</p>
                            <p className="text-[11px] font-mono text-slate-600">{student.parentEmail || student.phone}</p>
                            <p className="text-[10px] text-slate-400">Only this parent has portal access</p>
                          </div>
                        ) : (
                          <div className="space-y-1.5">
                            <span className="inline-flex items-center gap-1 text-[10px] font-extrabold text-amber-800 bg-amber-100 px-2 py-0.5 rounded-full">
                              ⚠️ No Parent Login Linked
                            </span>
                            <p className="text-[11px] text-slate-500">Profile ready. Create single parent login:</p>
                            <button
                              type="button"
                              onClick={() => openParentModal(student)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-600 text-white font-bold text-[11px] shadow-xs transition-colors cursor-pointer"
                            >
                              <UserPlus className="w-3 h-3" /> + Create Parent Login
                            </button>
                          </div>
                        )}
                      </td>

                      {/* Level */}
                      <td className="p-4">
                        <span className={`px-2.5 py-1 rounded-full text-xs font-extrabold ${student.level === 'LEVEL_1' ? 'bg-blue-100 text-blue-800' : 'bg-orange-100 text-orange-800'}`}>
                          {student.level === 'LEVEL_1' ? 'Level 1 (Basic)' : 'Level 2 (Advanced)'}
                        </span>
                      </td>

                      {/* Tutor */}
                      <td className="p-4">
                        <select
                          value={student.teacherAssigned || 'Demo Instructor'}
                          onChange={(e) => handleTeacherChange(student.id, e.target.value)}
                          className="px-2.5 py-1.5 rounded-xl text-xs font-bold border border-slate-200 bg-slate-50 text-slate-800 cursor-pointer hover:border-slate-300 focus:ring-2 focus:ring-brand-navy outline-none shadow-xs"
                          title="Assign tutor/teacher to this student"
                        >
                          {teachersList.map(t => (
                            <option key={t.id || t.name} value={t.name}>
                              {t.name}
                            </option>
                          ))}
                          {!teachersList.some(t => t.name === 'Demo Instructor') && (
                            <option value="Demo Instructor">Demo Instructor</option>
                          )}
                          {student.teacherAssigned &&
                           student.teacherAssigned !== 'Demo Instructor' &&
                           !teachersList.some(t => t.name === student.teacherAssigned) && (
                            <option value={student.teacherAssigned}>{student.teacherAssigned}</option>
                          )}
                        </select>
                      </td>

                      {/* Fee Status Dropdown */}
                      <td className="p-4">
                        <select
                          value={student.feeStatus}
                          onChange={(e) => handleFeeStatusChange(student.id, e.target.value as any)}
                          className={`px-3 py-1.5 rounded-full text-xs font-black border cursor-pointer transition-all outline-none shadow-xs ${
                            student.feeStatus === 'PAID'
                              ? 'bg-emerald-50 text-emerald-800 border-emerald-300 focus:ring-2 focus:ring-emerald-400'
                              : student.feeStatus === 'PENDING'
                              ? 'bg-amber-50 text-amber-800 border-amber-300 focus:ring-2 focus:ring-amber-400'
                              : 'bg-rose-50 text-rose-800 border-rose-300 focus:ring-2 focus:ring-rose-400'
                          }`}
                          title="Change student fee status (PAID, PENDING, OVERDUE)"
                        >
                          <option value="PAID" className="bg-white text-emerald-800 font-bold">● PAID</option>
                          <option value="PENDING" className="bg-white text-amber-800 font-bold">● PENDING</option>
                          <option value="OVERDUE" className="bg-white text-rose-800 font-bold">● OVERDUE</option>
                        </select>
                      </td>

                      {/* WhatsApp / Actions */}
                      <td className="p-4 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <a
                            href={getWhatsAppLink(`Hello ${student.parentName}, regarding ${student.name}'s Phonics classes (ID: ${student.studentId})...`)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-500 text-white font-bold text-xs hover:bg-emerald-600 transition-all cursor-pointer shadow-xs"
                            title="Chat with Parent on WhatsApp"
                          >
                            <MessageSquare className="w-3.5 h-3.5" /> WhatsApp
                          </a>
                          <button
                            type="button"
                            onClick={() => handleDeleteStudent(student.id, student.name)}
                            className="inline-flex items-center p-1.5 rounded-xl text-rose-500 hover:text-white hover:bg-rose-600 border border-rose-200 transition-all cursor-pointer"
                            title={`Delete student ${student.name}`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
          </div>
        </Card.Content>
      </Card>

      {/* ENROLL STUDENT MODAL */}
      {isEnrollModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-100 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-xl font-bold text-slate-900">Enroll New Student</h3>
                <p className="text-xs text-slate-500">Generates login credentials &amp; learner profile</p>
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

            <form onSubmit={handleEnrollStudent} className="space-y-3.5 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-700 mb-1 block">Student ID</label>
                  <input
                    type="text"
                    required
                    value={newStudentId}
                    onChange={e => setNewStudentId(e.target.value)}
                    className="w-full p-2.5 rounded-xl border border-slate-200 font-bold text-brand-navy"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 mb-1 block">Student Full Name *</label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={e => {
                      setName(e.target.value);
                      if (!studentEmail.includes('@') || studentEmail.startsWith('student.')) {
                        const clean = e.target.value.toLowerCase().replace(/[^a-z0-9]/g, '');
                        if (clean) setStudentEmail(`${clean}@example.com`);
                      }
                    }}
                    placeholder="Child's Name"
                    className="w-full p-2.5 rounded-xl border border-slate-200"
                  />
                </div>
              </div>

              {/* Login Credentials Box */}
              <div className="p-3 bg-slate-50 rounded-2xl border border-slate-200 space-y-2.5">
                <div className="flex items-center gap-1.5 font-bold text-slate-700 text-xs">
                  <Lock className="w-3.5 h-3.5 text-brand-blue" /> Student Portal Login Credentials
                </div>
                <div>
                  <label className="font-bold text-slate-600 mb-1 block">Login Email *</label>
                  <input
                    type="email"
                    required
                    value={studentEmail}
                    onChange={e => setStudentEmail(e.target.value)}
                    className="w-full p-2.5 rounded-xl border border-slate-200 bg-white font-mono"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-600 mb-1 block">Login Password *</label>
                  <div className="relative">
                    <input
                      type={showStudentPassword ? 'text' : 'password'}
                      required
                      value={studentPassword}
                      onChange={e => setStudentPassword(e.target.value)}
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
                  <span className="text-[10px] text-slate-400 mt-1 block">Choose a password for this account.</span>
                </div>
              </div>

              <div>
                <label className="font-bold text-slate-700 mb-1 block">Initial Parent Name</label>
                <input
                  type="text"
                  value={parentName}
                  onChange={e => setParentName(e.target.value)}
                  placeholder="Parent's Name"
                  className="w-full p-2.5 rounded-xl border border-slate-200"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-700 mb-1 block">Age</label>
                  <input
                    type="text"
                    value={age}
                    onChange={e => setAge(e.target.value)}
                    placeholder="e.g. 5 years"
                    className="w-full p-2.5 rounded-xl border border-slate-200"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 mb-1 block">WhatsApp / Phone</label>
                  <input
                    type="text"
                    value={phone}
                    onChange={e => setPhone(e.target.value)}
                    placeholder="Parent/Student phone"
                    className="w-full p-2.5 rounded-xl border border-slate-200"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-700 mb-1 block">Level</label>
                  <select
                    value={level}
                    onChange={e => setLevel(e.target.value as any)}
                    className="w-full p-2.5 rounded-xl border border-slate-200 bg-white"
                  >
                    <option value="LEVEL_1">Level 1 (Basic)</option>
                    <option value="LEVEL_2">Level 2 (Advanced)</option>
                  </select>
                </div>
                <div>
                  <label className="font-bold text-slate-700 mb-1 block">Tutor / Teacher Assigned</label>
                  <select
                    value={teacher}
                    onChange={e => setTeacher(e.target.value)}
                    className="w-full p-2.5 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-800"
                  >
                    {teachersList.map(t => (
                      <option key={t.id || t.name} value={t.name}>
                        {t.name} {t.specialization ? `(${t.specialization})` : ''}
                      </option>
                    ))}
                    {!teachersList.some(t => t.name === 'Demo Instructor') && (
                      <option value="Demo Instructor">Demo Instructor (Lead Phonics Specialist)</option>
                    )}
                  </select>
                </div>
              </div>

              <div>
                <label className="font-bold text-slate-700 mb-1 block">Fee Payment Status</label>
                <select
                  value={enrollFeeStatus}
                  onChange={e => setEnrollFeeStatus(e.target.value as any)}
                  className="w-full p-2.5 rounded-xl border border-slate-200 bg-white font-bold"
                >
                  <option value="PAID">PAID</option>
                  <option value="PENDING">PENDING</option>
                  <option value="OVERDUE">OVERDUE</option>
                </select>
              </div>

              <div className="flex gap-3 pt-3">
                <Button type="button" variant="outline" onClick={() => setIsEnrollModalOpen(false)} className="flex-1 rounded-xl">
                  Cancel
                </Button>
                <Button type="submit" disabled={enrollSubmitting} className="flex-1 bg-brand-navy text-white rounded-xl font-bold">
                  {enrollSubmitting ? 'Enrolling...' : 'Enroll Student'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CREATE 1-TO-1 PARENT ACCOUNT MODAL */}
      {selectedStudentForParent && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-100 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-xl font-bold text-slate-900">Create Parent Account</h3>
                <p className="text-xs text-slate-500">Exclusively for {selectedStudentForParent.name} ({selectedStudentForParent.studentId})</p>
              </div>
              <button onClick={() => setSelectedStudentForParent(null)} className="text-slate-400 hover:text-slate-600">
                <XCircle className="w-5 h-5" />
              </button>
            </div>

            {/* 1-to-1 Privacy Link Enforced Notice */}
            <div className="p-3 bg-blue-50 border border-blue-200 text-blue-900 rounded-xl text-xs space-y-1">
              <div className="font-bold flex items-center gap-1.5 text-blue-800">
                <Shield className="w-4 h-4 text-blue-600" />
                1-to-1 Link Enforced
              </div>
              <p className="text-[11px] text-blue-700 leading-snug">
                One particular student has only one parent login. When this parent logs in at <code>/parent/login</code>, they will exclusively see {selectedStudentForParent.name}'s attendance and classes.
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
                <label className="font-bold text-slate-700 mb-1 block">Parent Full Name *</label>
                <input
                  type="text"
                  required
                  value={newParentName}
                  onChange={e => setNewParentName(e.target.value)}
                  className="w-full p-2.5 rounded-xl border border-slate-200"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 mb-1 block">Parent Login Email *</label>
                <input
                  type="email"
                  required
                  value={newParentEmail}
                  onChange={e => setNewParentEmail(e.target.value)}
                  className="w-full p-2.5 rounded-xl border border-slate-200 font-mono"
                />
                <span className="text-[10px] text-slate-400 mt-1 block">Used by parent to log in at /parent/login</span>
              </div>

              <div>
                <label className="font-bold text-slate-700 mb-1 block">Parent Login Password *</label>
                <div className="relative">
                  <input
                    type={showParentPassword ? 'text' : 'password'}
                    required
                    value={newParentPassword}
                    onChange={e => setNewParentPassword(e.target.value)}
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
                <span className="text-[10px] text-slate-400 mt-1 block">Choose a password for this account.</span>
              </div>

              <div>
                <label className="font-bold text-slate-700 mb-1 block">WhatsApp / Phone *</label>
                <input
                  type="text"
                  required
                  value={newParentPhone}
                  onChange={e => setNewParentPhone(e.target.value)}
                  className="w-full p-2.5 rounded-xl border border-slate-200"
                />
              </div>

              <div className="flex gap-3 pt-3">
                <Button type="button" variant="outline" onClick={() => setSelectedStudentForParent(null)} className="flex-1 rounded-xl">
                  Cancel
                </Button>
                <Button type="submit" disabled={parentSubmitting} className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold">
                  {parentSubmitting ? 'Creating...' : 'Create Parent Login'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CREDENTIALS SUCCESS DIALOG */}
      {createdCredentials && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-100 space-y-4">
            <div className="flex items-center gap-3 border-b border-slate-100 pb-3">
              <div className="w-10 h-10 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
                <Check className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900">Student Profile Enrolled!</h3>
                <p className="text-xs text-slate-500">{createdCredentials.studentName}</p>
              </div>
            </div>

            <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 space-y-2 text-xs">
              <div className="flex justify-between items-center">
                <span className="text-slate-500">Student ID:</span>
                <strong className="font-mono text-brand-navy">{createdCredentials.studentId}</strong>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-500">Login Email:</span>
                <strong className="font-mono text-slate-800">{createdCredentials.email}</strong>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-500">Login Password:</span>
                <strong className="font-mono text-slate-800">{createdCredentials.password}</strong>
              </div>
              <button
                type="button"
                onClick={() => copyToClipboard(`Student: ${createdCredentials.studentName}\nID: ${createdCredentials.studentId}\nEmail: ${createdCredentials.email}\nPassword: ${createdCredentials.password}\nLogin URL: ${window.location.origin}/student/login`)}
                className="w-full mt-2 py-1.5 bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 font-bold rounded-xl text-[11px] flex items-center justify-center gap-1.5 transition-colors"
              >
                <Copy className="w-3.5 h-3.5 text-slate-500" /> Copy Login Credentials
              </button>
            </div>

            <div className="p-3 bg-amber-50 border border-amber-200 text-amber-900 rounded-xl text-xs space-y-1">
              <p className="font-bold flex items-center gap-1 text-amber-800">
                <UserCheck className="w-3.5 h-3.5 text-amber-600" /> Next Step: Parent Account
              </p>
              <p className="text-[11px] text-amber-700">
                Now that {createdCredentials.studentName}'s profile is created, you can create the exclusive single parent account.
              </p>
            </div>

            <div className="flex gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setCreatedCredentials(null)}
                className="flex-1 rounded-xl text-xs"
              >
                Close
              </Button>
              <Button
                type="button"
                onClick={() => {
                  const studentObj = createdCredentials.rawStudentObj || {
                    id: createdCredentials.studentId,
                    studentId: createdCredentials.studentId,
                    name: createdCredentials.studentName,
                    phone: '',
                  };
                  setCreatedCredentials(null);
                  openParentModal(studentObj);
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
