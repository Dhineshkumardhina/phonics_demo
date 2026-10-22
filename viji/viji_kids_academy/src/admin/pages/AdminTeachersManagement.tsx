import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import {
  Mail,
  Phone,
  Plus,
  MessageSquare,
  BookOpen,
  Key,
  UserPlus,
  UserCheck,
  Trash2,
  GraduationCap
} from 'lucide-react';
import { getWhatsAppLink } from '../../services/phonicsService';
import { getMemoryToken } from '../../api/client';

interface AssignedStudent {
  id: string;
  name: string;
  studentId: string;
  level: string;
  phone?: string;
  parentName?: string;
}

interface TeacherItem {
  id: string;
  name: string;
  email: string;
  phone: string;
  specialization: string;
  activeStudents: number;
  assignedStudents?: AssignedStudent[];
  status: 'ACTIVE' | 'ON LEAVE';
}

interface StudentItem {
  id: string;
  studentId: string;
  name: string;
  level: string;
  teacherAssigned: string;
  phone?: string;
  parentName?: string;
}

const INITIAL_TEACHERS: TeacherItem[] = [];

export const AdminTeachersManagement: React.FC = () => {
  const [teachers, setTeachers] = useState<TeacherItem[]>(INITIAL_TEACHERS);
  const [students, setStudents] = useState<StudentItem[]>([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('Teacher@2026');
  const [phone, setPhone] = useState('8220853392');
  const [specialization, setSpecialization] = useState('Level 1 Basic Phonics & Sound Blending');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [successBanner, setSuccessBanner] = useState<string | null>(null);

  const getAuthToken = () => {
    return getMemoryToken() || localStorage.getItem('token') || localStorage.getItem('access_token');
  };

  const fetchData = async () => {
    try {
      const token = getAuthToken();
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {})
      };

      const [teachersRes, studentsRes] = await Promise.all([
        fetch('/api/teachers', { headers, credentials: 'include' }),
        fetch('/api/students', { headers, credentials: 'include' }).catch(() => null)
      ]);

      if (teachersRes.ok) {
        const json = await teachersRes.json();
        if (json.success && Array.isArray(json.data)) {
          setTeachers(json.data);
        }
      }

      if (studentsRes && studentsRes.ok) {
        const sJson = await studentsRes.json();
        if (sJson.success && Array.isArray(sJson.data)) {
          setStudents(sJson.data);
        }
      }
    } catch (err) {
      console.error('Error fetching teachers/students:', err);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleAddTeacher = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name || !email) return;

    try {
      setIsSubmitting(true);
      const token = getAuthToken();
      const res = await fetch('/api/teachers', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: JSON.stringify({ name, email, phone, specialization, password })
      });
      const json = await res.json();
      if (res.ok && json.success && json.data) {
        setTeachers((prev) => {
          const filtered = prev.filter(t => t.id !== json.data.id && t.email !== json.data.email);
          return [json.data, ...filtered];
        });
        const msg = `Teacher account successfully created/updated for "${name}". Email: "${email}", Password: "${password}". They can immediately log in at /teacher.`;
        setSuccessBanner(msg);
        alert(msg);
        setIsModalOpen(false);
        setName('');
        setEmail('');
        setPassword('Teacher@2026');
        fetchData();
      } else {
        alert(json.message || 'Failed to create teacher account');
      }
    } catch (err: any) {
      console.error('Error creating teacher:', err);
      alert(err.message || 'Error creating teacher');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteTeacher = async (id: string, teacherName: string) => {
    if (!window.confirm(`Are you sure you want to remove "${teacherName}"? This will unlink assigned classes.`)) {
      return;
    }
    try {
      const token = getAuthToken();
      const res = await fetch(`/api/teachers/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        }
      });
      const json = await res.json().catch(() => null);
      if (res.ok && json?.success !== false) {
        setTeachers((prev) => prev.filter((t) => t.id !== id && (t as any).userId !== id));
        setSuccessBanner(`Teacher "${teacherName}" was removed successfully.`);
        setTimeout(() => setSuccessBanner(null), 5000);
        await fetchData();
      } else {
        alert(json?.message || 'Failed to remove teacher');
      }
    } catch (err: any) {
      console.error('Error removing teacher:', err);
      alert(err?.message || 'Error connecting to server to remove teacher.');
    }
  };

  // Helper to find all students assigned to a particular teacher
  const getAssignedStudentsForTeacher = (teacher: TeacherItem): AssignedStudent[] => {
    const teacherName = (teacher.name || '').trim().toLowerCase();

    // First check teacher.assignedStudents from backend API
    const apiAssigned = teacher.assignedStudents || [];

    // Also check client students list
    const clientAssigned = students.filter((s) => {
      const st = (s.teacherAssigned || '').trim().toLowerCase();
      return (
        st === teacherName ||
        st.includes(teacherName) ||
        teacherName.includes(st) ||
        (teacherName.includes('viji') && st.includes('viji'))
      );
    }).map((s) => ({
      id: s.id,
      name: s.name,
      studentId: s.studentId,
      level: s.level,
      phone: s.phone,
      parentName: s.parentName
    }));

    // Merge both lists uniquely by student id/studentId
    const mergedMap = new Map<string, AssignedStudent>();
    apiAssigned.forEach((s) => mergedMap.set(s.id || s.studentId, s));
    clientAssigned.forEach((s) => mergedMap.set(s.id || s.studentId, s));

    return Array.from(mergedMap.values());
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white p-6 rounded-3xl border border-slate-200 shadow-xs">
        <div className="min-w-0 flex-1">
          <div className="inline-flex items-center gap-1.5 bg-emerald-100/60 text-emerald-800 text-[10px] font-black px-2.5 py-0.5 rounded-full uppercase tracking-wider mb-2">
            <UserCheck className="w-3 h-3" /> Teacher Management &amp; Logins
          </div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">Tutors &amp; Teachers Directory</h1>
          <p className="text-xs sm:text-sm text-slate-500 font-medium">
            Manage educator accounts, specializations, and view assigned phonics students.
          </p>
        </div>
        <Button
          onClick={() => setIsModalOpen(true)}
          className="bg-brand-navy hover:bg-slate-800 text-white text-xs font-black gap-2 rounded-xl h-11 px-5 shadow-xs shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4 text-brand-yellow" /> Create Teacher Login
        </Button>
      </div>

      {successBanner && (
        <div className="p-4 bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-2xl flex items-center justify-between text-xs font-bold animate-in fade-in">
          <span>{successBanner}</span>
          <button
            onClick={() => setSuccessBanner(null)}
            className="text-emerald-700 hover:text-emerald-900 ml-4 font-black text-sm"
          >
            ✕
          </button>
        </div>
      )}

      {/* Add Teacher Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-150">
          <div className="bg-white rounded-3xl max-w-md w-full overflow-hidden shadow-2xl border border-slate-100">
            <div className="p-6 bg-brand-navy text-white flex justify-between items-center">
              <div>
                <h3 className="text-base font-black flex items-center gap-2">
                  <UserPlus className="w-4 h-4 text-brand-yellow" /> Create Teacher Account
                </h3>
                <p className="text-xs text-slate-300">Generates a separate login for `/teacher`</p>
              </div>
              <button
                onClick={() => setIsModalOpen(false)}
                className="text-slate-400 hover:text-white text-xl font-bold cursor-pointer"
              >
                &times;
              </button>
            </div>

            <form onSubmit={handleAddTeacher} className="p-6 space-y-4 text-xs">
              <div>
                <label className="font-bold text-slate-700 block mb-1">Full Name *</label>
                <input
                  required
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Enter teacher's full name"
                  className="w-full p-2.5 rounded-xl border border-slate-200 font-medium focus:outline-hidden focus:ring-2 focus:ring-brand-blue"
                />
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1">Email Address (Login Username) *</label>
                <input
                  required
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="teacher@vijiskids.com"
                  className="w-full p-2.5 rounded-xl border border-slate-200 font-medium focus:outline-hidden focus:ring-2 focus:ring-brand-blue"
                />
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1 flex items-center gap-1">
                  <Key className="w-3.5 h-3.5 text-brand-navy" /> Login Password *
                </label>
                <input
                  required
                  type="text"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 6 characters"
                  className="w-full p-2.5 rounded-xl border border-slate-200 font-bold text-slate-900 bg-slate-50 focus:outline-hidden focus:ring-2 focus:ring-brand-blue"
                />
                <p className="text-[10px] text-slate-400 mt-1">Temporary or custom initial password for the educator</p>
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1">WhatsApp / Phone *</label>
                <input
                  required
                  type="text"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full p-2.5 rounded-xl border border-slate-200 font-medium focus:outline-hidden focus:ring-2 focus:ring-brand-blue"
                />
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1">Specialization</label>
                <input
                  type="text"
                  value={specialization}
                  onChange={(e) => setSpecialization(e.target.value)}
                  className="w-full p-2.5 rounded-xl border border-slate-200 font-medium focus:outline-hidden focus:ring-2 focus:ring-brand-blue"
                />
              </div>
              <div className="flex gap-2 pt-3 border-t border-slate-100">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setIsModalOpen(false)}
                  className="flex-1 rounded-xl text-xs font-bold"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={isSubmitting}
                  className="flex-1 bg-brand-navy hover:bg-slate-800 text-white font-black rounded-xl text-xs shadow-xs"
                >
                  {isSubmitting ? 'Creating...' : 'Create Teacher Account'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Grid of Teachers */}
      {teachers.length === 0 ? (
        <div className="bg-white p-12 rounded-3xl border border-slate-200 text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-400 mx-auto flex items-center justify-center font-bold">
            <UserCheck className="w-6 h-6" />
          </div>
          <h3 className="text-base font-bold text-slate-700">No Tutors Added Yet</h3>
          <p className="text-xs text-slate-400 max-w-sm mx-auto">
            Click "Create Teacher Login" above to create dedicated educator login credentials.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {teachers.map((t) => {
            const assignedList = getAssignedStudentsForTeacher(t);
            const studentCount = assignedList.length;

            return (
              <Card
                key={t.id}
                className="relative overflow-hidden border border-slate-200/90 rounded-3xl hover:shadow-lg transition-all bg-white flex flex-col justify-between"
              >
                <div>
                  <Card.Header className="flex justify-between items-start border-b border-slate-100 p-5 bg-slate-50/50">
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-12 rounded-2xl bg-brand-navy text-brand-yellow font-black flex items-center justify-center text-lg shadow-xs">
                        {t.name.split(' ')[1]?.charAt(0) || t.name.charAt(0)}
                      </div>
                      <div>
                        <h3 className="font-black text-slate-900 text-base leading-tight">{t.name}</h3>
                        <span className="text-[10px] font-black uppercase tracking-wider text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-full inline-block mt-1">
                          {t.status}
                        </span>
                      </div>
                    </div>
                  </Card.Header>

                  <Card.Content className="p-5 space-y-4 text-xs">
                    {/* Specialization */}
                    <div className="bg-slate-50 p-3 rounded-2xl border border-slate-100 space-y-1">
                      <p className="font-black text-slate-400 uppercase tracking-wider text-[10px]">Specialization</p>
                      <p className="font-bold text-slate-800 leading-snug">{t.specialization}</p>
                    </div>

                    {/* Active Assigned Students Metric */}
                    <div className="flex items-center justify-between p-3.5 rounded-2xl bg-blue-50/80 text-brand-navy font-bold border border-blue-100 shadow-2xs">
                      <span className="flex items-center gap-1.5 text-xs font-black">
                        <BookOpen className="w-4 h-4 text-brand-blue" /> Active Assigned Students
                      </span>
                      <span className="text-lg font-black text-brand-blue bg-white px-2.5 py-0.5 rounded-xl border border-blue-200/60 shadow-2xs">
                        {studentCount}
                      </span>
                    </div>

                    {/* Assigned Students Roster */}
                    <div className="bg-slate-50 p-3.5 rounded-2xl border border-slate-100 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="font-black text-slate-500 uppercase tracking-wider text-[10px] flex items-center gap-1">
                          <GraduationCap className="w-3.5 h-3.5 text-brand-blue" />
                          Assigned Learners ({studentCount})
                        </span>
                        <Link
                          to="/admin/students"
                          className="text-[10px] font-bold text-brand-blue hover:underline"
                        >
                          Manage →
                        </Link>
                      </div>

                      {studentCount === 0 ? (
                        <div className="p-3 bg-white rounded-xl border border-dashed border-slate-200 text-center">
                          <p className="text-[11px] text-slate-400">No students assigned to this tutor yet.</p>
                          <Link
                            to="/admin/students"
                            className="text-[10px] font-bold text-brand-navy hover:underline mt-1 inline-block"
                          >
                            + Assign in Student Directory
                          </Link>
                        </div>
                      ) : (
                        <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
                          {assignedList.map((st) => (
                            <div
                              key={st.id || st.studentId}
                              className="p-2.5 bg-white rounded-xl border border-slate-200/90 flex items-center justify-between gap-2 shadow-2xs"
                            >
                              <div className="min-w-0 flex-1">
                                <p className="font-extrabold text-slate-900 text-xs truncate">{st.name}</p>
                                <p className="text-[10px] text-slate-400 font-mono">{st.studentId}</p>
                              </div>
                              <span className="text-[9px] font-black uppercase px-2 py-0.5 rounded-md bg-brand-yellow/30 text-brand-navy shrink-0">
                                {st.level === 'LEVEL_2' ? 'Level 2' : 'Level 1'}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Email & Phone Contact */}
                    <div className="space-y-1.5 text-slate-600 bg-white p-3 rounded-2xl border border-slate-100">
                      <p className="flex items-center gap-2 font-medium">
                        <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" /> {t.email}
                      </p>
                      <p className="flex items-center gap-2 font-medium">
                        <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" /> {t.phone}
                      </p>
                    </div>
                  </Card.Content>
                </div>

                <Card.Footer className="bg-slate-50 border-t border-slate-100 p-4 flex items-center gap-2">
                  <a
                    href={getWhatsAppLink(`Hello ${t.name}, message from Vijis Kids Academy Admin...`)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white font-black text-xs shadow-xs transition-all"
                  >
                    <MessageSquare className="w-4 h-4" /> WhatsApp ({t.phone})
                  </a>
                  <button
                    type="button"
                    onClick={() => handleDeleteTeacher(t.id, t.name)}
                    className="p-2.5 rounded-xl text-rose-500 hover:text-white hover:bg-rose-600 border border-rose-200 transition-all cursor-pointer shadow-xs"
                    title={`Remove tutor ${t.name}`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </Card.Footer>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default AdminTeachersManagement;
