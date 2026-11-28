import React, { useState, useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { 
  MessageSquare, 
  Search, Download, Plus, Upload, FileText, Trash2,
  ExternalLink, Check, BookOpen,
  Globe, Edit2, Lock, Eye, EyeOff, Clock
} from 'lucide-react';
import type { PhonicsCourse, ClassTimingSlot, DemoRequest, AdmissionRequest, ApplicationStatus } from '../../types/phonics.types';
import { PhonicsService, getWhatsAppLink } from '../../services/phonicsService';
import { ResourceService, type PublicResourceItem } from '../../services/resourceService';
import { useAuth } from '../../app/providers';
import {
  SecureDocumentViewerModal,
  type DocumentViewerTarget,
} from '../../components/documents/SecureDocumentViewerModal';

export interface AdminPhonicsManagementProps {
  hideCourses?: boolean;
}

export const AdminPhonicsManagement: React.FC<AdminPhonicsManagementProps> = ({ hideCourses = false }) => {
  const { user } = useAuth();
  const isTeacher = user?.role === 'TEACHER';
  const [searchParams, setSearchParams] = useSearchParams();
  const tabParam = searchParams.get('tab');
  const highlightId = searchParams.get('highlight');

  const validTabs: Array<'DEMO_REQUESTS' | 'ADMISSIONS' | 'TIMINGS' | 'COURSES' | 'RESOURCES'> = [
    ...(hideCourses ? [] : ['COURSES' as const]),
    'DEMO_REQUESTS', 'ADMISSIONS', 'TIMINGS', 'RESOURCES'
  ];
  const initialTab = (tabParam && validTabs.includes(tabParam as any))
    ? (tabParam as 'DEMO_REQUESTS' | 'ADMISSIONS' | 'TIMINGS' | 'COURSES' | 'RESOURCES')
    : (hideCourses ? 'ADMISSIONS' : 'COURSES');

  const [activeTab, setActiveTab] = useState<'DEMO_REQUESTS' | 'ADMISSIONS' | 'TIMINGS' | 'COURSES' | 'RESOURCES'>(initialTab);

  useEffect(() => {
    if (tabParam && validTabs.includes(tabParam as any)) {
      setActiveTab(tabParam as any);
    }
  }, [tabParam]);

  const switchTab = (tabId: 'DEMO_REQUESTS' | 'ADMISSIONS' | 'TIMINGS' | 'COURSES' | 'RESOURCES') => {
    setActiveTab(tabId);
    setSearchParams({ tab: tabId });
    setSearchTerm('');
  };
  
  // Data states - Instant hydration for 0ms initial load latency
  const [demoRequests, setDemoRequests] = useState<DemoRequest[]>(() => {
    const list = PhonicsService.getDemoRequests();
    return Array.isArray(list) ? list : [];
  });
  const [admissionRequests, setAdmissionRequests] = useState<AdmissionRequest[]>(() => {
    const list = PhonicsService.getAdmissionRequests();
    return Array.isArray(list) ? list : [];
  });
  const [timings, setTimings] = useState<ClassTimingSlot[]>(() => {
    const list = PhonicsService.getTimings();
    return Array.isArray(list) ? list : [];
  });
  const [courses, setCourses] = useState<PhonicsCourse[]>(() => {
    const list = PhonicsService.getCourses();
    return Array.isArray(list) ? list : [];
  });
  const [resources, setResources] = useState<PublicResourceItem[]>(() => {
    try {
      const cached = sessionStorage.getItem('vka_admin_resources_cache');
      const list = cached ? JSON.parse(cached) : ResourceService.getLocalResources();
      return Array.isArray(list) ? list : [];
    } catch {
      const list = ResourceService.getLocalResources();
      return Array.isArray(list) ? list : [];
    }
  });
  const [resourcesLoading, setResourcesLoading] = useState(false);

  // Search & Filter
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [levelFilter, setLevelFilter] = useState<string>('ALL');
  const [courseAudienceFilter, setCourseAudienceFilter] = useState<'ALL' | 'KIDS' | 'ADULTS'>('ALL');
  const [resourceCategoryFilter, setResourceCategoryFilter] = useState<string>('ALL');
  const [resourceTypeFilter, setResourceTypeFilter] = useState<'ALL' | 'FREE' | 'PAID'>('ALL');

  // Modals state
  const [showCourseModal, setShowCourseModal] = useState(false);
  const [editingCourse, setEditingCourse] = useState<PhonicsCourse | null>(null);
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [showNoteModal, setShowNoteModal] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [viewerDoc, setViewerDoc] = useState<DocumentViewerTarget | null>(null);

  // New Course Form State
  const [newCourse, setNewCourse] = useState({
    code: '',
    title: '',
    level: 'BEGINNER',
    audience: 'KIDS' as 'KIDS' | 'ADULTS',
    fee: 4000,
    targetAge: '4.5 - 6 Years',
    duration: '6 to 7 Months',
    weeklySchedule: '2 Days / Week (1 Hour)',
    classFormat: 'Zoom (1-on-1 & Group)',
    topics: '42 Jolly Phonics Sounds, Letter Formation, Blending, Segmenting, Tricky Words',
    description: 'Comprehensive phonics foundation course covering UK Jolly Phonics sounds with interactive worksheets and direct tutor feedback.'
  });

  // Upload Resource Form State
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [resourceTitle, setResourceTitle] = useState('');
  const [resourceCategory, setResourceCategory] = useState('WORKSHEET');
  const [resourceCourseId, setResourceCourseId] = useState('');
  const [resourceIsPublic, setResourceIsPublic] = useState(true);
  const [resourceDesc, setResourceDesc] = useState('');
  const [uploadIsPaid, setUploadIsPaid] = useState<boolean>(false);
  const [uploadPrice, setUploadPrice] = useState<number>(99);

  // Note Form State
  const [noteTitle, setNoteTitle] = useState('');
  const [noteContent, setNoteContent] = useState('');
  const [noteCategory, setNoteCategory] = useState('STUDY_NOTE');
  const [noteCourseId, setNoteCourseId] = useState('');
  const [noteIsPaid, setNoteIsPaid] = useState<boolean>(false);
  const [notePrice, setNotePrice] = useState<number>(49);

  // Edit Resource Form State
  const [editingResource, setEditingResource] = useState<PublicResourceItem | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editCategory, setEditCategory] = useState('WORKSHEET');
  const [editCourseId, setEditCourseId] = useState('');
  const [editIsPaid, setEditIsPaid] = useState(false);
  const [editPrice, setEditPrice] = useState(0);
  const [editDescription, setEditDescription] = useState('');
  const [editAllowDownload, setEditAllowDownload] = useState(true);
  const [editIsPublic, setEditIsPublic] = useState(true);

  const refreshData = async () => {
    try {
      const [apiDemos, apiAdmissions, apiCourses] = await Promise.all([
        PhonicsService.fetchDemoRequests(),
        PhonicsService.fetchAdmissionRequests(),
        PhonicsService.fetchCourses(),
      ]);
      setDemoRequests(Array.isArray(apiDemos) ? apiDemos : PhonicsService.getDemoRequests());
      setAdmissionRequests(Array.isArray(apiAdmissions) ? apiAdmissions : PhonicsService.getAdmissionRequests());
      setCourses(Array.isArray(apiCourses) ? apiCourses : PhonicsService.getCourses());
    } catch {
      setDemoRequests(PhonicsService.getDemoRequests() || []);
      setAdmissionRequests(PhonicsService.getAdmissionRequests() || []);
      setCourses(PhonicsService.getCourses() || []);
    }
    setTimings(PhonicsService.getTimings() || []);

    try {
      const resList = await ResourceService.fetchAdminResources();
      if (Array.isArray(resList) && resList.length > 0) setResources(resList);
    } catch {
      // Keep existing resources
    } finally {
      setResourcesLoading(false);
    }
  };

  useEffect(() => {
    refreshData();

    const handleCoursesUpdated = () => {
      setCourses(PhonicsService.getCourses());
    };
    const handleResourcesUpdated = () => {
      setResources(ResourceService.getLocalResources());
    };

    window.addEventListener('vka_courses_updated', handleCoursesUpdated);
    window.addEventListener('vka_resources_updated', handleResourcesUpdated);
    window.addEventListener('resourcesUpdated', handleResourcesUpdated);
    window.addEventListener('storage', handleCoursesUpdated);
    window.addEventListener('storage', handleResourcesUpdated);

    return () => {
      window.removeEventListener('vka_courses_updated', handleCoursesUpdated);
      window.removeEventListener('vka_resources_updated', handleResourcesUpdated);
      window.removeEventListener('resourcesUpdated', handleResourcesUpdated);
      window.removeEventListener('storage', handleCoursesUpdated);
      window.removeEventListener('storage', handleResourcesUpdated);
    };
  }, []);

  const handleAudienceChange = (aud: 'KIDS' | 'ADULTS') => {
    if (aud === 'ADULTS') {
      const uniqueCode = `ADULT-${Date.now().toString().slice(-4)}`;
      setNewCourse(prev => ({
        ...prev,
        audience: 'ADULTS',
        code: prev.code && !prev.code.includes('PHONICS-L') && !prev.code.includes('ADULT-PHONICS') ? prev.code : uniqueCode,
        level: prev.level === 'BEGINNER' || prev.level === 'INTERMEDIATE' || prev.level === 'GRAMMAR' ? 'ADULT_PHONICS' : prev.level,
        targetAge: 'Adults (Parents, Teachers & Tutors)',
        duration: '10 Days Live Workshop',
        weeklySchedule: 'Daily (7:00 PM – 8:00 PM IST)',
        classFormat: 'Group session',
        fee: prev.fee === 4000 || prev.fee === 2999 ? 5500 : prev.fee,
        topics: '42 Letter Sounds, Alternative Spellings, Lesson Planning, Blending & Segmenting Mastery, Classroom Games',
        description: 'Interactive, certified training program designed for parents, teachers, and tutors to master phonics teaching.'
      }));
    } else {
      setNewCourse(prev => ({
        ...prev,
        audience: 'KIDS',
        code: prev.code && prev.code.includes('ADULT') ? '' : prev.code,
        level: prev.level === 'ADULT_PHONICS' || prev.level === 'ADULT_GRAMMAR' || prev.level === 'MASTERCLASS' ? 'BEGINNER' : prev.level,
        targetAge: '4.5 - 6 Years',
        duration: '6 to 7 Months',
        weeklySchedule: '2 Days / Week (1 Hour)',
        classFormat: 'Zoom (1-on-1 & Group)',
        fee: prev.fee === 5500 ? 4000 : prev.fee,
        topics: '42 Jolly Phonics Sounds, Letter Formation, Blending, Segmenting, Tricky Words',
        description: 'Comprehensive phonics foundation course covering UK Jolly Phonics sounds with interactive worksheets and direct tutor feedback.'
      }));
    }
  };

  const handleDemoStatusChange = (id: string, status: ApplicationStatus) => {
    PhonicsService.updateDemoStatus(id, status);
    refreshData();
  };

  const handleAdmissionStatusChange = (id: string, status: ApplicationStatus) => {
    PhonicsService.updateAdmissionStatus(id, status);
    refreshData();
  };

  const handleDeleteDemo = async (id: string, name: string) => {
    if (!window.confirm(`Are you sure you want to delete demo booking from "${name}"?`)) return;
    await PhonicsService.deleteDemoRequest(id);
    refreshData();
  };

  const handleDeleteAdmission = async (id: string, name: string) => {
    if (!window.confirm(`Are you sure you want to delete admission application for "${name}"?`)) return;
    await PhonicsService.deleteAdmissionRequest(id);
    refreshData();
  };

  const handleToggleTiming = (id: string) => {
    PhonicsService.toggleTimingAvailability(id);
    refreshData();
  };

  const handleDeleteCourse = async (courseId: string, courseTitle: string) => {
    if (!window.confirm(`Are you sure you want to delete the course "${courseTitle}"?`)) return;
    try {
      setActionLoading(true);
      await ResourceService.deleteCourse(courseId).catch(() => {});
      PhonicsService.deleteCourse(courseId);
      setCourses(prev => prev.filter(c => c.id !== courseId));
      alert(`Course "${courseTitle}" deleted successfully.`);
    } catch (err: any) {
      alert(err.message || 'Failed to delete course');
    } finally {
      setActionLoading(false);
    }
  };

  const handleOpenEditCourse = (c: PhonicsCourse) => {
    setEditingCourse(c);
    const isAdult = c.audience === 'ADULTS' || c.targetAge?.toLowerCase().includes('adult') || c.level === 'ADULT_PHONICS' || c.level === 'ADULT_GRAMMAR';
    setNewCourse({
      code: (c as any).code || c.id,
      title: c.title,
      level: c.level,
      audience: isAdult ? 'ADULTS' : 'KIDS',
      fee: c.feeAmount || 4000,
      targetAge: c.targetAge || (isAdult ? 'Adults (Parents, Teachers & Tutors)' : '4.5 - 6 Years'),
      duration: c.duration || (isAdult ? '10 Days' : '6 to 7 Months'),
      weeklySchedule: c.weeklySchedule || (isAdult ? 'Daily (7:00 PM – 8:00 PM IST)' : '2 Days / Week (1 Hour)'),
      classFormat: c.classFormat || (isAdult ? 'Group session' : 'Zoom (1-on-1 & Group)'),
      topics: Array.isArray(c.topics) ? c.topics.join(', ') : (c.topics || ''),
      description: c.subtitle || c.description || ''
    });
    setShowCourseModal(true);
  };

  const handleCreateCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCourse.code || !newCourse.title) {
      alert('Please fill in Course Code and Title');
      return;
    }

    try {
      setActionLoading(true);
      const topicArray = newCourse.topics.split(',').map(t => t.trim()).filter(Boolean);
      const isAdult = newCourse.audience === 'ADULTS';

      if (editingCourse) {
        const apiRes = await ResourceService.updateCourse(editingCourse.id, {
          code: newCourse.code,
          title: newCourse.title,
          subtitle: newCourse.description,
          description: newCourse.description,
          level: newCourse.level,
          fee: Number(newCourse.fee),
          targetAge: newCourse.targetAge,
          duration: newCourse.duration,
          weeklySchedule: newCourse.weeklySchedule,
          classFormat: newCourse.classFormat,
          topics: topicArray,
          audience: newCourse.audience,
        }).catch(() => null);

        const updatedCourseObj: PhonicsCourse = {
          ...editingCourse,
          id: apiRes?.id || editingCourse.id,
          code: newCourse.code || (editingCourse as any).code,
          title: newCourse.title,
          subtitle: newCourse.description || editingCourse.subtitle,
          level: newCourse.level as any,
          fee: `₹${Number(newCourse.fee).toLocaleString()} INR`,
          feeAmount: Number(newCourse.fee),
          targetAge: newCourse.targetAge,
          duration: newCourse.duration,
          weeklySchedule: newCourse.weeklySchedule,
          classFormat: newCourse.classFormat,
          topics: topicArray,
          audience: newCourse.audience
        };
        PhonicsService.updateCourse(updatedCourseObj);
        refreshData();
        alert(`Course "${newCourse.title}" updated successfully!`);
      } else {
        const cleanCode = newCourse.code?.trim().toUpperCase() || `CRSE-${Date.now().toString().slice(-4)}`;
        const apiRes = await ResourceService.createCourse({
          code: cleanCode,
          title: newCourse.title,
          level: newCourse.level,
          audience: newCourse.audience,
          fee: Number(newCourse.fee),
          targetAge: newCourse.targetAge,
          duration: newCourse.duration,
          weeklySchedule: newCourse.weeklySchedule,
          classFormat: newCourse.classFormat,
          topics: topicArray,
          description: newCourse.description,
        }).catch(() => null);

        // Update local cache for immediate feedback
        const newCourseObj: PhonicsCourse = {
          id: apiRes?.id || `course-${Date.now()}`,
          code: cleanCode,
          level: (newCourse.level as any) || (isAdult ? 'ADULT_PHONICS' : 'LEVEL_1'),
          title: newCourse.title,
          subtitle: newCourse.description || (isAdult ? 'Adult Phonics & Pedagogy Training' : 'Comprehensive Phonics Training'),
          targetAge: newCourse.targetAge,
          whoCanLearn: isAdult 
            ? ['Parents guiding children at home', 'Educators & school teachers', 'Tutors & coaching professionals']
            : ['Kids', 'Beginner Learners'],
          duration: newCourse.duration,
          weeklySchedule: newCourse.weeklySchedule,
          sessionDuration: isAdult ? '1 hour session' : '1 hour session',
          fee: `₹${Number(newCourse.fee).toLocaleString()} INR`,
          feeAmount: Number(newCourse.fee),
          platform: 'Zoom Live',
          classFormat: newCourse.classFormat,
          topics: topicArray,
          features: isAdult
            ? ['Govt Recognized Certificate', 'Lifetime Study Materials', 'Practical Teaching Methods', 'WhatsApp Support']
            : ['Live Interactive Sessions', 'Verified Certificate', 'Worksheets & Notes', 'Doubt Clearing Support'],
          audience: newCourse.audience
        };
        PhonicsService.updateCourse(newCourseObj);
        setCourses(PhonicsService.getCourses());
        alert(`Course "${newCourse.title}" created successfully as ${isAdult ? 'Course for Adults' : 'Course for Kids'}!`);
      }

      setShowCourseModal(false);
      setEditingCourse(null);
      setNewCourse({
        code: '',
        title: '',
        level: 'BEGINNER',
        audience: 'KIDS',
        fee: 4000,
        targetAge: '4.5 - 6 Years',
        duration: '6 to 7 Months',
        weeklySchedule: '2 Days / Week (1 Hour)',
        classFormat: 'Zoom (1-on-1 & Group)',
        topics: '42 Jolly Phonics Sounds, Letter Formation, Blending, Segmenting, Tricky Words',
        description: 'Comprehensive phonics foundation course covering UK Jolly Phonics sounds with interactive worksheets and direct tutor feedback.'
      });
      refreshData();
    } catch (err: any) {
      alert(err.message || 'Failed to save course');
    } finally {
      setActionLoading(false);
    }
  };

  const handleUploadResource = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!uploadFile) {
      alert('Please select a file to upload');
      return;
    }

    try {
      setActionLoading(true);
      const finalPrice = uploadIsPaid ? Math.max(1, Number(uploadPrice) || 0) : 0;
      const formData = new FormData();
      formData.append('file', uploadFile);
      formData.append('title', resourceTitle.trim() || uploadFile.name);
      formData.append('category', resourceCategory);
      formData.append('isPublic', String(resourceIsPublic));
      formData.append('price', String(finalPrice));
      if (resourceCourseId) formData.append('courseId', resourceCourseId);
      if (resourceDesc) formData.append('description', resourceDesc);

      const created = await ResourceService.uploadResource(formData);
      alert(`Document uploaded successfully as ${finalPrice > 0 ? `Paid Resource (₹${finalPrice})` : 'Free Material'}!`);
      setShowUploadModal(false);
      setUploadFile(null);
      setResourceTitle('');
      setResourceDesc('');
      setUploadIsPaid(false);
      setUploadPrice(99);

      if (created) {
        setResources(prev => [created, ...prev.filter(r => r.id !== created.id)]);
      }
      refreshData();
    } catch (err: any) {
      alert(err.message || 'Failed to upload resource file');
    } finally {
      setActionLoading(false);
    }
  };

  const handleCreateNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteTitle || !noteContent) {
      alert('Please enter Note Title and Content');
      return;
    }

    try {
      setActionLoading(true);
      const finalPrice = noteIsPaid ? Math.max(1, Number(notePrice) || 0) : 0;
      const created = await ResourceService.createStudyNote({
        title: noteTitle.trim(),
        content: noteContent.trim(),
        category: noteCategory,
        courseId: noteCourseId || undefined,
        isPublic: true,
        price: finalPrice,
      });

      alert(`Study Note published successfully as ${finalPrice > 0 ? `Paid Note (₹${finalPrice})` : 'Free Study Guide'}!`);
      setShowNoteModal(false);
      setNoteTitle('');
      setNoteContent('');
      setNoteIsPaid(false);
      setNotePrice(49);

      if (created) {
        setResources(prev => [created, ...prev.filter(r => r.id !== created.id)]);
      }
      refreshData();
    } catch (err: any) {
      alert(err.message || 'Failed to create study note');
    } finally {
      setActionLoading(false);
    }
  };

  const handleOpenEditResource = (item: PublicResourceItem) => {
    setEditingResource(item);
    setEditTitle(item.title);
    setEditCategory(item.category || 'WORKSHEET');
    setEditCourseId(item.courseId || '');
    const isPaid = !!item.isPaid || (item.price || 0) > 0;
    setEditIsPaid(isPaid);
    setEditPrice(item.price || 99);
    setEditDescription(item.description || '');
    setEditAllowDownload(item.allowDownload !== false);
    setEditIsPublic(!item.isPrivate);
  };

  const handleSaveResourceEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingResource) return;
    if (!editTitle.trim()) {
      alert('Please enter a resource title');
      return;
    }

    try {
      setActionLoading(true);
      const finalPrice = editIsPaid ? Math.max(0, Number(editPrice) || 0) : 0;
      await ResourceService.updateResource(editingResource.id, {
        title: editTitle.trim(),
        category: editCategory,
        courseId: editCourseId || undefined,
        price: finalPrice,
        description: editDescription,
        allowDownload: editAllowDownload,
        isPublic: editIsPublic,
      });

      setResources(prev =>
        prev.map(r =>
          r.id === editingResource.id
            ? {
                ...r,
                title: editTitle.trim(),
                category: editCategory,
                courseId: editCourseId ? editCourseId : null,
                courseTitle: courses.find(c => c.id === editCourseId)?.title || null,
                price: finalPrice,
                isPaid: finalPrice > 0,
                description: editDescription,
                allowDownload: editAllowDownload,
                isPrivate: !editIsPublic,
              }
            : r
        )
      );

      alert(`Resource "${editTitle}" updated successfully!`);
      setEditingResource(null);
      refreshData();
    } catch (err: any) {
      alert(err.message || 'Failed to update resource');
    } finally {
      setActionLoading(false);
    }
  };

  const handleDeleteResource = async (id: string) => {
    if (!confirm('Are you sure you want to delete this resource file?')) return;
    try {
      await ResourceService.deleteResource(id);
      setResources(prev => prev.filter(r => r.id !== id));
      alert('Resource deleted.');
    } catch (err: any) {
      alert(err.message || 'Failed to delete resource');
    }
  };

  const handleCopyPublicLink = (id: string) => {
    const fullUrl = `${window.location.origin}/api/files/public/${id}/download`;
    navigator.clipboard.writeText(fullUrl);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const exportDataCSV = (type: 'DEMO' | 'ADMISSION') => {
    const items = type === 'DEMO' ? demoRequests : admissionRequests;
    if (items.length === 0) return;
    
    const headers = ['ID', 'Parent Name', 'Child Name', 'Child Age', 'Phone', 'Email', 'Course Level', 'Day', 'Time', 'Status', 'Created At'];
    const rows = items.map(i => [
      i.id,
      `"${i.parentName}"`,
      `"${i.childName}"`,
      `"${i.childAge}"`,
      `"${i.phone}"`,
      `"${i.email || ''}"`,
      i.courseLevel,
      `"${i.preferredDay}"`,
      `"${i.preferredTime}"`,
      i.status,
      i.createdAt
    ]);

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `phonics_${type.toLowerCase()}_requests.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const getStatusBadge = (status: ApplicationStatus) => {
    switch (status) {
      case 'NEW':
        return <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-amber-100 text-amber-800">NEW</span>;
      case 'CONTACTED':
        return <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-blue-100 text-blue-800">CONTACTED</span>;
      case 'DEMO COMPLETED':
      case 'ADMITTED':
        return <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800">{status}</span>;
      case 'ADMISSION PENDING':
        return <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-purple-100 text-purple-800">PENDING</span>;
      case 'CANCELLED':
        return <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-rose-100 text-rose-800">CANCELLED</span>;
      default:
        return null;
    }
  };

  const getCourseLevelBadge = (level: string) => {
    switch (level) {
      case 'LEVEL_1':
        return (
          <span className="font-bold text-blue-700 bg-blue-50 border border-blue-200 px-2.5 py-1 rounded-lg text-[11px] inline-flex items-center gap-1">
            <span>🧒</span> Basic Phonics (Kids)
          </span>
        );
      case 'LEVEL_2':
        return (
          <span className="font-bold text-purple-700 bg-purple-50 border border-purple-200 px-2.5 py-1 rounded-lg text-[11px] inline-flex items-center gap-1">
            <span>🧒</span> Advanced Phonics (Kids)
          </span>
        );
      case 'GRAMMAR':
        return (
          <span className="font-bold text-amber-700 bg-amber-50 border border-amber-200 px-2.5 py-1 rounded-lg text-[11px] inline-flex items-center gap-1">
            <span>🧒</span> Grammar for Kids
          </span>
        );
      case 'TAMIL_PHONICS':
        return (
          <span className="font-bold text-orange-700 bg-orange-50 border border-orange-200 px-2.5 py-1 rounded-lg text-[11px] inline-flex items-center gap-1">
            <span>🧒</span> Tamil Phonics (Kids)
          </span>
        );
      case 'ADULT_PHONICS':
        return (
          <span className="font-bold text-purple-800 bg-purple-100 border border-purple-300 px-2.5 py-1 rounded-lg text-[11px] inline-flex items-center gap-1 shadow-xs">
            <span>🎓</span> Phonics Teacher Training (Adults)
          </span>
        );
      case 'ADULT_GRAMMAR':
        return (
          <span className="font-bold text-emerald-800 bg-emerald-100 border border-emerald-300 px-2.5 py-1 rounded-lg text-[11px] inline-flex items-center gap-1 shadow-xs">
            <span>🎓</span> Grammar for Adults
          </span>
        );
      default:
        return (
          <span className="font-bold text-slate-800 bg-slate-100 border border-slate-200 px-2.5 py-1 rounded-lg text-[11px] inline-flex items-center gap-1">
            {level}
          </span>
        );
    }
  };

  // Filtered requests with null-safe accessors
  const filteredDemo = (demoRequests || []).filter(req => {
    const parent = req.parentName || '';
    const child = req.childName || '';
    const phone = req.phone || '';
    const matchesSearch = parent.toLowerCase().includes(searchTerm.toLowerCase()) || 
                          child.toLowerCase().includes(searchTerm.toLowerCase()) ||
                          phone.includes(searchTerm);
    const matchesStatus = statusFilter === 'ALL' || req.status === statusFilter;
    const matchesLevel = levelFilter === 'ALL' || req.courseLevel === levelFilter;
    return matchesSearch && matchesStatus && matchesLevel;
  });

  const filteredAdmission = (admissionRequests || []).filter(req => {
    const parent = req.parentName || '';
    const child = req.childName || '';
    const phone = req.phone || '';
    const matchesSearch = parent.toLowerCase().includes(searchTerm.toLowerCase()) || 
                          child.toLowerCase().includes(searchTerm.toLowerCase()) ||
                          phone.includes(searchTerm);
    const matchesStatus = statusFilter === 'ALL' || req.status === statusFilter;
    const matchesLevel = levelFilter === 'ALL' || req.courseLevel === levelFilter;
    return matchesSearch && matchesStatus && matchesLevel;
  });

  const safeResources = resources || [];
  const freeResourcesCount = safeResources.filter(r => !r.isPaid && (r.price || 0) === 0).length;
  const paidResourcesCount = safeResources.filter(r => r.isPaid || (r.price || 0) > 0).length;

  const filteredResources = safeResources.filter(res => {
    const matchesCategory = resourceCategoryFilter === 'ALL' || res.category === resourceCategoryFilter;
    const isPaidItem = !!res.isPaid || (res.price || 0) > 0;
    const matchesType = resourceTypeFilter === 'ALL' || (resourceTypeFilter === 'PAID' ? isPaidItem : !isPaidItem);
    const title = res.title || '';
    const fileName = res.fileName || '';
    const desc = res.description || '';
    const matchesSearch = title.toLowerCase().includes(searchTerm.toLowerCase()) ||
                          fileName.toLowerCase().includes(searchTerm.toLowerCase()) ||
                          desc.toLowerCase().includes(searchTerm.toLowerCase());
    return matchesCategory && matchesType && matchesSearch;
  });

  return (
    <div className="space-y-6">
      {/* Top Header Banner */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white p-6 rounded-3xl border border-slate-100 shadow-sm">
        <div className="min-w-0 flex-1">
          <div className="inline-flex items-center gap-2 px-3 py-1 bg-brand-yellow/20 text-brand-navy rounded-full text-xs font-bold mb-2">
            <BookOpen className="w-3.5 h-3.5 text-brand-orange" />
            Academy Content &amp; Leads Hub
          </div>
          <h1 className="text-2xl font-black text-slate-900">Phonics Courses, Files &amp; Leads</h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            Manage course offerings, upload public worksheets and notes, configure class timings, and review admissions.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {!hideCourses && (
            <Button 
              onClick={() => setShowCourseModal(true)}
              variant="secondary"
              className="bg-brand-navy hover:bg-slate-800 text-white font-bold text-xs rounded-xl shadow-md flex items-center gap-1.5 px-4 py-2"
            >
              <Plus className="w-4 h-4 text-brand-yellow" /> Add Course
            </Button>
          )}
          <Button 
            onClick={() => setShowUploadModal(true)}
            className="bg-brand-yellow hover:bg-yellow-400 text-brand-navy font-black text-xs rounded-xl shadow-md flex items-center gap-1.5"
          >
            <Upload className="w-4 h-4" /> Upload Document
          </Button>
          <Button 
            onClick={() => setShowNoteModal(true)}
            variant="outline"
            className="border-slate-300 text-slate-700 hover:bg-slate-50 font-bold text-xs rounded-xl flex items-center gap-1.5"
          >
            <FileText className="w-4 h-4 text-brand-blue" /> Create Note
          </Button>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        {[
          { id: 'DEMO_REQUESTS', label: 'Demo Bookings', count: demoRequests.length },
          { id: 'ADMISSIONS', label: 'Course Registrations', count: admissionRequests.length },
          ...(!hideCourses ? [{ id: 'COURSES', label: 'Courses & Programs', count: courses.length }] : []),
          { id: 'RESOURCES', label: 'Documents & Notes Hub', count: resources.length },
          { id: 'TIMINGS', label: 'Class Timings', count: timings.length },
        ].map(tab => (
          <button
            key={tab.id}
            onClick={() => switchTab(tab.id as any)}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-bold text-xs transition-all cursor-pointer ${
              activeTab === tab.id 
                ? 'bg-brand-navy text-white shadow-md scale-[1.01]' 
                : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200/80'
            }`}
          >
            <span>{tab.label}</span>
            <span className={`px-2 py-0.5 rounded-full text-[10px] ${
              activeTab === tab.id ? 'bg-brand-yellow text-brand-navy font-black' : 'bg-slate-100 text-slate-600 font-semibold'
            }`}>
              {tab.count}
            </span>
          </button>
        ))}
      </div>

      {/* TAB 1: DEMO REQUESTS */}
      {activeTab === 'DEMO_REQUESTS' && (
        <Card className="border border-slate-200">
          <Card.Header className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-slate-50/70 p-4 border-b border-slate-100">
            <div className="flex flex-wrap items-center gap-3">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Search parent, child, phone..."
                  value={searchTerm}
                  onChange={e => setSearchTerm(e.target.value)}
                  className="pl-9 pr-3 py-1.5 text-xs rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-1 focus:ring-brand-blue"
                />
              </div>
              <select
                value={statusFilter}
                onChange={e => setStatusFilter(e.target.value)}
                className="text-xs border rounded-xl p-1.5 bg-white font-medium text-slate-700"
              >
                <option value="ALL">All Statuses</option>
                <option value="NEW">New</option>
                <option value="CONTACTED">Contacted</option>
                <option value="DEMO COMPLETED">Demo Completed</option>
                <option value="CANCELLED">Cancelled</option>
              </select>
              <select
                value={levelFilter}
                onChange={e => setLevelFilter(e.target.value)}
                className="text-xs border rounded-xl p-1.5 bg-white font-medium text-slate-700"
              >
                <option value="ALL">All Levels</option>
                <option value="LEVEL_1">Basic Phonics</option>
                <option value="LEVEL_2">Advanced Phonics</option>
                <option value="GRAMMAR">Grammar for Kids</option>
                <option value="TAMIL_PHONICS">Tamil Phonics for Kids</option>
              </select>
            </div>
            <Button size="sm" variant="outline" onClick={() => exportDataCSV('DEMO')} className="rounded-xl text-xs font-bold gap-1.5">
              <Download className="w-3.5 h-3.5" /> Export CSV
            </Button>
          </Card.Header>

          <Card.Content className="p-0 overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-slate-50 border-b border-slate-100 text-slate-500 uppercase font-bold text-[10px]">
                <tr>
                  <th className="p-4">Parent &amp; Child</th>
                  <th className="p-4">Course Level</th>
                  <th className="p-4">Preferred Slot</th>
                  <th className="p-4">Status</th>
                  <th className="p-4">Details &amp; Message</th>
                  <th className="p-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredDemo.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="p-8 text-center text-slate-400 font-medium">
                      No demo requests found matching criteria.
                    </td>
                  </tr>
                ) : (
                  filteredDemo.map(item => (
                    <tr key={item.id} className="hover:bg-slate-50/50">
                      <td className="p-4">
                        <p className="font-extrabold text-slate-900">{item.parentName}</p>
                        <p className="text-slate-500 text-[11px]">Child: {item.childName} ({item.childAge} yrs)</p>
                        <p className="text-brand-blue font-bold text-[11px]">{item.phone}</p>
                      </td>
                      <td className="p-4">
                        <span className="font-bold text-slate-800 bg-slate-100 px-2 py-0.5 rounded text-[11px] block w-fit">
                          {item.courseLevel}
                        </span>
                      </td>
                      <td className="p-4">
                        <p className="font-semibold text-slate-800">{item.preferredDay}</p>
                        <p className="text-slate-400 text-[11px]">{item.preferredTime}</p>
                      </td>
                      <td className="p-4">{getStatusBadge(item.status)}</td>
                      <td className="p-4">
                        <div className="space-y-1 max-w-xs">
                          {item.message && <p className="text-slate-600 truncate">{item.message}</p>}
                          {item.notes && <p className="text-[10px] text-slate-500 italic">{item.notes}</p>}
                        </div>
                      </td>
                      <td className="p-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <select
                            value={item.status}
                            onChange={e => handleDemoStatusChange(item.id, e.target.value as ApplicationStatus)}
                            className="text-xs border rounded-lg p-1 bg-white"
                          >
                            <option value="NEW">NEW</option>
                            <option value="CONTACTED">CONTACTED</option>
                            <option value="DEMO COMPLETED">DEMO COMPLETED</option>
                            <option value="CANCELLED">CANCELLED</option>
                          </select>
                          <a
                            href={getWhatsAppLink(`Hello ${item.parentName}, thank you for booking a free demo class with Demo Platform for ${item.childName}...`)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white font-bold text-xs transition-all cursor-pointer shadow-xs"
                            title="WhatsApp Parent"
                          >
                            <MessageSquare className="w-3.5 h-3.5" />
                            <span>WhatsApp</span>
                          </a>
                          <button
                            type="button"
                            onClick={() => handleDeleteDemo(item.id, item.parentName)}
                            className="p-1.5 rounded-xl text-rose-500 hover:text-white hover:bg-rose-600 border border-rose-200 transition-all cursor-pointer shadow-xs"
                            title={`Delete demo request from ${item.parentName}`}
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
          </Card.Content>
        </Card>
      )}

      {/* TAB 2: ADMISSIONS */}
      {activeTab === 'ADMISSIONS' && (
        <Card className="border border-slate-200">
          <Card.Header className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-slate-50/70 p-4 border-b border-slate-100">
            <div className="flex flex-wrap items-center gap-3">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Search registrations..."
                  value={searchTerm}
                  onChange={e => setSearchTerm(e.target.value)}
                  className="pl-9 pr-3 py-1.5 text-xs rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-1 focus:ring-brand-blue"
                />
              </div>
              <select
                value={statusFilter}
                onChange={e => setStatusFilter(e.target.value)}
                className="text-xs border rounded-xl p-1.5 bg-white font-medium text-slate-700"
              >
                <option value="ALL">All Statuses</option>
                <option value="NEW">New</option>
                <option value="CONTACTED">Contacted</option>
                <option value="ADMISSION PENDING">Admission Pending</option>
                <option value="ADMITTED">Admitted</option>
                <option value="CANCELLED">Cancelled</option>
              </select>
              <select
                value={levelFilter}
                onChange={e => setLevelFilter(e.target.value)}
                className="text-xs border rounded-xl p-1.5 bg-white font-medium text-slate-700"
              >
                <option value="ALL">All Course Programs</option>
                <optgroup label="Kids Programs">
                  <option value="LEVEL_1">Basic Phonics (Kids)</option>
                  <option value="LEVEL_2">Advanced Phonics (Kids)</option>
                  <option value="GRAMMAR">Grammar for Kids</option>
                  <option value="TAMIL_PHONICS">Tamil Phonics (Kids)</option>
                </optgroup>
                <optgroup label="Adult Certification Programs">
                  <option value="ADULT_PHONICS">Phonics Teacher Training (Adults)</option>
                  <option value="ADULT_GRAMMAR">Grammar for Adults &amp; Educators</option>
                </optgroup>
              </select>
            </div>
            <Button size="sm" variant="outline" onClick={() => exportDataCSV('ADMISSION')} className="rounded-xl text-xs font-bold gap-1.5">
              <Download className="w-3.5 h-3.5" /> Export CSV
            </Button>
          </Card.Header>

          <Card.Content className="p-0 overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-slate-50 border-b border-slate-100 text-slate-500 uppercase font-bold text-[10px]">
                <tr>
                  <th className="p-4">Parent &amp; Student / Learner</th>
                  <th className="p-4">Program Level</th>
                  <th className="p-4">Batch Preference</th>
                  <th className="p-4">Status</th>
                  <th className="p-4">Notes</th>
                  <th className="p-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredAdmission.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="p-8 text-center text-slate-400 font-medium">
                      No course registrations found matching filters.
                    </td>
                  </tr>
                ) : (
                  filteredAdmission.map(item => (
                    <tr 
                      key={item.id} 
                      className={`transition-colors ${
                        highlightId === item.id 
                          ? 'bg-amber-100/70 border-l-4 border-l-brand-orange ring-1 ring-amber-300' 
                          : 'hover:bg-slate-50/50'
                      }`}
                    >
                      <td className="p-4">
                        <div className="flex items-center gap-1.5">
                          <p className="font-extrabold text-slate-900">{item.parentName}</p>
                          {highlightId === item.id && (
                            <span className="text-[9px] bg-brand-orange text-white font-black px-1.5 py-0.5 rounded-full animate-pulse uppercase tracking-wider">
                              Just Registered
                            </span>
                          )}
                        </div>
                        <p className="text-slate-500 text-[11px]">Learner: {item.childName} ({item.childAge})</p>
                        <p className="text-brand-blue font-bold text-[11px]">{item.phone}</p>
                      </td>
                      <td className="p-4">
                        {getCourseLevelBadge(item.courseLevel)}
                      </td>
                      <td className="p-4">
                        <p className="font-semibold text-slate-800">{item.preferredDay}</p>
                        <p className="text-slate-400 text-[11px]">{item.preferredTime}</p>
                      </td>
                      <td className="p-4">{getStatusBadge(item.status)}</td>
                      <td className="p-4">
                        <div className="space-y-1 max-w-xs">
                          {item.message && <p className="text-slate-600 truncate">{item.message}</p>}
                          {item.notes && <p className="text-[10px] text-slate-500 max-w-xs italic">{item.notes}</p>}
                        </div>
                      </td>
                      <td className="p-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <select
                            value={item.status}
                            onChange={e => handleAdmissionStatusChange(item.id, e.target.value as ApplicationStatus)}
                            className="text-xs border rounded-lg p-1 bg-white"
                          >
                            <option value="NEW">NEW</option>
                            <option value="CONTACTED">CONTACTED</option>
                            <option value="ADMISSION PENDING">ADMISSION PENDING</option>
                            <option value="ADMITTED">ADMITTED</option>
                            <option value="CANCELLED">CANCELLED</option>
                          </select>
                          <a
                            href={getWhatsAppLink(`Hello ${item.parentName}, regarding your admission application for ${item.childName}...`)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white font-bold text-xs transition-all cursor-pointer shadow-xs"
                            title="WhatsApp Parent"
                          >
                            <MessageSquare className="w-3.5 h-3.5" />
                            <span>WhatsApp</span>
                          </a>
                          <button
                            type="button"
                            onClick={() => handleDeleteAdmission(item.id, item.parentName)}
                            className="p-1.5 rounded-xl text-rose-500 hover:text-white hover:bg-rose-600 border border-rose-200 transition-all cursor-pointer shadow-xs"
                            title={`Delete admission application for ${item.childName}`}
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
          </Card.Content>
        </Card>
      )}

      {/* TAB 3: COURSES MANAGEMENT */}
      {activeTab === 'COURSES' && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white p-5 rounded-2xl border border-slate-100 shadow-xs flex-wrap">
            <div className="min-w-0 flex-1">
              <h3 className="text-base font-bold text-slate-800">Active Course Curriculum</h3>
              <p className="text-xs text-slate-500">Configure offerings, fees, topics, and target audience (Kids or Adults).</p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <Button
                onClick={() => {
                  setEditingCourse(null);
                  handleAudienceChange('KIDS');
                  setShowCourseModal(true);
                }}
                variant="secondary"
                className="bg-brand-navy hover:bg-slate-800 text-white font-bold text-xs rounded-xl shadow-sm flex items-center gap-1.5 px-4 py-2"
              >
                <Plus className="w-4 h-4 text-brand-yellow" /> Add Course
              </Button>
            </div>
          </div>

          {/* Quick Audience Filter Pills */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold text-slate-400 uppercase tracking-wider mr-1">Filter by:</span>
            {[
              { id: 'ALL', label: 'All Courses', count: courses.length },
              { id: 'KIDS', label: '🧒 Kids Courses', count: courses.filter(c => c.audience !== 'ADULTS' && !c.targetAge?.toLowerCase().includes('adult') && c.level !== 'ADULT_PHONICS' && c.level !== 'ADULT_GRAMMAR' && (c.level as string) !== 'MASTERCLASS').length },
              { id: 'ADULTS', label: '🎓 Adult Masterclasses', count: courses.filter(c => c.audience === 'ADULTS' || c.targetAge?.toLowerCase().includes('adult') || c.level === 'ADULT_PHONICS' || c.level === 'ADULT_GRAMMAR' || (c.level as string) === 'MASTERCLASS').length },
            ].map(f => (
              <button
                key={f.id}
                onClick={() => setCourseAudienceFilter(f.id as any)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                  courseAudienceFilter === f.id
                    ? 'bg-brand-navy text-white shadow-xs'
                    : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
                }`}
              >
                <span>{f.label}</span>
                <span className={`px-1.5 py-0.2 rounded-full text-[10px] ${
                  courseAudienceFilter === f.id ? 'bg-brand-yellow text-brand-navy font-black' : 'bg-slate-100 text-slate-600'
                }`}>
                  {f.count}
                </span>
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {courses
              .filter(c => {
                const isAdult = c.audience === 'ADULTS' || c.targetAge?.toLowerCase().includes('adult') || c.level === 'ADULT_PHONICS' || c.level === 'ADULT_GRAMMAR' || (c.level as string) === 'MASTERCLASS';
                if (courseAudienceFilter === 'KIDS') return !isAdult;
                if (courseAudienceFilter === 'ADULTS') return isAdult;
                return true;
              })
              .map(c => {
                const isAdult = c.audience === 'ADULTS' || c.targetAge?.toLowerCase().includes('adult') || c.level === 'ADULT_PHONICS' || c.level === 'ADULT_GRAMMAR' || (c.level as string) === 'MASTERCLASS';
                return (
                  <Card key={c.id} className="border border-slate-200 hover:shadow-md transition-shadow">
                    <Card.Header className="flex justify-between items-start bg-slate-50/70 p-5 border-b border-slate-100">
                      <div>
                        <div className="flex flex-wrap items-center gap-2 mb-1.5">
                          <span className={`text-[10px] font-black tracking-wider px-2 py-0.5 rounded uppercase ${
                            c.level === 'LEVEL_1' ? 'text-blue-700 bg-blue-50' :
                            c.level === 'LEVEL_2' ? 'text-purple-700 bg-purple-50' :
                            c.level === 'GRAMMAR' ? 'text-amber-700 bg-amber-50' :
                            c.level === 'ADULT_PHONICS' ? 'text-emerald-700 bg-emerald-50' :
                            'text-teal-700 bg-teal-50'
                          }`}>
                            {c.level === 'ADULT_PHONICS' ? 'ADULT PHONICS' : c.level === 'ADULT_GRAMMAR' ? 'ADULT GRAMMAR' : c.level}
                          </span>
                          <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                            isAdult ? 'bg-emerald-100 text-emerald-800' : 'bg-blue-100 text-blue-800'
                          }`}>
                            {isAdult ? '🎓 Course for Adults' : '🧒 Course for Kids'}
                          </span>
                        </div>
                        <h3 className="text-lg font-black text-slate-900 mt-1">
                          {c.title === 'Level 2 – Advanced Phonics & Grammar' ? 'Advanced Grammar' : c.title}
                        </h3>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-base font-black text-brand-navy bg-white px-3 py-1 rounded-xl border border-slate-200 shadow-xs">
                          {c.fee}
                        </span>
                        <button
                          onClick={() => handleOpenEditCourse(c)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-brand-blue hover:bg-blue-50 transition-colors cursor-pointer"
                          title="Edit Course"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleDeleteCourse(c.id, c.title)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                          title="Delete Course"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </Card.Header>
                    <Card.Content className="p-5 space-y-4">
                      <div className="grid grid-cols-2 gap-2 text-xs text-slate-600 bg-slate-50 p-3 rounded-2xl border border-slate-100">
                        <div>Target Age: <strong className="text-slate-800">{c.targetAge}</strong></div>
                        <div>Duration: <strong className="text-slate-800">{c.duration}</strong></div>
                        <div>Weekly: <strong className="text-slate-800">{c.weeklySchedule}</strong></div>
                        <div>Format: <strong className="text-slate-800">{c.classFormat}</strong></div>
                      </div>

                      <div>
                        {(() => {
                          const courseTopics = Array.isArray(c.topics) 
                            ? c.topics 
                            : typeof c.topics === 'string' 
                              ? (c.topics as string).split(',').map((t: string) => t.trim()).filter(Boolean)
                              : [];
                          return (
                            <>
                              <p className="text-xs font-bold text-slate-700 uppercase mb-2 flex items-center justify-between">
                                <span>Curriculum Topics ({courseTopics.length})</span>
                                <span className="text-[10px] text-emerald-600 font-bold">● Active in Catalog</span>
                              </p>
                              <ul className="text-xs text-slate-600 space-y-1.5">
                                {courseTopics.map((t, idx) => (
                                  <li key={idx} className="flex items-center gap-2">
                                    <span className="w-1.5 h-1.5 bg-brand-yellow rounded-full shrink-0" />
                                    <span>{t}</span>
                                  </li>
                                ))}
                              </ul>
                            </>
                          );
                        })()}
                      </div>
                    </Card.Content>
                  </Card>
                );
              })}
          </div>
        </div>
      )}

      {/* TAB 4: DOCUMENTS & NOTES MANAGEMENT */}
      {activeTab === 'RESOURCES' && (
        <div className="space-y-6">
          <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-xs flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
            <div className="flex flex-wrap items-center gap-3">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Search documents, notes, worksheets..."
                  value={searchTerm}
                  onChange={e => setSearchTerm(e.target.value)}
                  className="pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-1 focus:ring-brand-blue w-60"
                />
              </div>

              {/* Free vs Paid Toggle Filter Pills */}
              <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-xl border border-slate-200">
                <button
                  type="button"
                  onClick={() => setResourceTypeFilter('ALL')}
                  className={`px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    resourceTypeFilter === 'ALL'
                      ? 'bg-brand-navy text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  All ({resources.length})
                </button>
                <button
                  type="button"
                  onClick={() => setResourceTypeFilter('FREE')}
                  className={`px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1 ${
                    resourceTypeFilter === 'FREE'
                      ? 'bg-emerald-600 text-white shadow-xs'
                      : 'text-slate-600 hover:text-emerald-700'
                  }`}
                >
                  <Download className="w-3 h-3" />
                  Free ({freeResourcesCount})
                </button>
                <button
                  type="button"
                  onClick={() => setResourceTypeFilter('PAID')}
                  className={`px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1 ${
                    resourceTypeFilter === 'PAID'
                      ? 'bg-amber-600 text-white shadow-xs'
                      : 'text-slate-600 hover:text-amber-700'
                  }`}
                >
                  <Lock className="w-3 h-3" />
                  Paid ({paidResourcesCount})
                </button>
              </div>

              <select
                value={resourceCategoryFilter}
                onChange={e => setResourceCategoryFilter(e.target.value)}
                className="text-xs border rounded-xl p-2 bg-white font-medium text-slate-700 cursor-pointer"
              >
                <option value="ALL">All Categories</option>
                <option value="PHONICS_CHART">42 Phonics Charts</option>
                <option value="WORKSHEET">Worksheets &amp; Drills</option>
                <option value="STUDY_NOTE">Study Notes &amp; Guides</option>
                <option value="FLASHCARD">Flashcards</option>
                <option value="SYLLABUS">Course Syllabi</option>
              </select>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button
                onClick={() => setShowUploadModal(true)}
                className="bg-brand-yellow hover:bg-yellow-400 text-brand-navy font-black text-xs rounded-xl shadow-xs flex items-center gap-1.5 h-9 px-3"
              >
                <Upload className="w-3.5 h-3.5" /> Upload Document
              </Button>
              <Button
                onClick={() => setShowNoteModal(true)}
                variant="outline"
                className="border-slate-300 text-slate-700 hover:bg-slate-50 font-bold text-xs rounded-xl flex items-center gap-1.5 h-9 px-3"
              >
                <FileText className="w-3.5 h-3.5 text-brand-blue" /> Create Note
              </Button>
              <Link
                to="/#notes"
                target="_blank"
                className="inline-flex items-center gap-1.5 text-xs font-bold text-brand-navy bg-brand-yellow/30 hover:bg-brand-yellow/50 px-3 py-2 rounded-xl border border-brand-yellow transition-all h-9"
              >
                <Globe className="w-3.5 h-3.5" /> View Public Section <ExternalLink className="w-3 h-3" />
              </Link>
            </div>
          </div>

          <Card className="border border-slate-200">
            <Card.Content className="p-0 overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-slate-50 border-b border-slate-100 text-slate-500 uppercase font-bold text-[10px]">
                  <tr>
                    <th className="p-4">Document / Note Title</th>
                    <th className="p-4">Pricing Model &amp; Fee</th>
                    <th className="p-4">Category</th>
                    <th className="p-4">Associated Course</th>
                    <th className="p-4">Visibility</th>
                    <th className="p-4">Downloads</th>
                    <th className="p-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {resourcesLoading ? (
                    <tr>
                      <td colSpan={7} className="p-8 text-center text-slate-400">Loading resources...</td>
                    </tr>
                  ) : filteredResources.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="p-8 text-center text-slate-400">
                        <div className="space-y-3">
                          <p>No resources found matching current criteria.</p>
                          <div className="flex items-center justify-center gap-2">
                            <Button
                              onClick={() => setShowUploadModal(true)}
                              size="sm"
                              className="bg-brand-yellow hover:bg-yellow-400 text-brand-navy font-black text-xs rounded-xl gap-1.5 shadow-xs"
                            >
                              <Upload className="w-3.5 h-3.5" /> Upload Document
                            </Button>
                            <Button
                              onClick={() => setShowNoteModal(true)}
                              size="sm"
                              variant="outline"
                              className="text-xs font-bold rounded-xl gap-1.5"
                            >
                              <FileText className="w-3.5 h-3.5 text-brand-blue" /> Create Note
                            </Button>
                          </div>
                        </div>
                      </td>
                    </tr>
                  ) : (
                    filteredResources.map(item => {
                      const isPaid = !!item.isPaid || (item.price || 0) > 0;
                      return (
                        <tr key={item.id} className="hover:bg-slate-50/50">
                          <td className="p-4">
                            <div className="flex items-center gap-2.5">
                              <div className={`w-8 h-8 rounded-xl ${isPaid ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800'} flex items-center justify-center font-bold shrink-0`}>
                                <FileText className="w-4 h-4" />
                              </div>
                              <div>
                                <p className="font-extrabold text-slate-900">{item.title}</p>
                                <p className="text-[11px] text-slate-400 font-mono">{item.fileName}</p>
                              </div>
                            </div>
                          </td>
                          <td className="p-4">
                            {isPaid ? (
                              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-black bg-amber-500/15 text-amber-900 border border-amber-300">
                                <Lock className="w-3 h-3 text-amber-600" />
                                <span>₹{item.price} (PAID)</span>
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-black bg-emerald-500/15 text-emerald-800 border border-emerald-300">
                                <Check className="w-3 h-3 text-emerald-600" />
                                <span>FREE (₹0)</span>
                              </span>
                            )}
                          </td>
                          <td className="p-4">
                            <span className="font-bold text-[10px] bg-slate-100 text-slate-700 px-2.5 py-1 rounded-full uppercase">
                              {item.category.replace('_', ' ')}
                            </span>
                          </td>
                          <td className="p-4">
                            <span className="text-slate-600 font-medium">
                              {item.courseTitle || 'General Academy Material'}
                            </span>
                          </td>
                          <td className="p-4">
                            {!item.isPrivate ? (
                              <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                                <Globe className="w-3 h-3" /> Public
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-200 text-slate-700">
                                <Lock className="w-3 h-3" /> Restricted
                              </span>
                            )}
                          </td>
                          <td className="p-4 font-bold text-slate-700">
                            {item.downloadCount || 0} learners
                          </td>
                          <td className="p-4 text-right space-x-1.5">
                            {/* In-Browser Web View Option */}
                            <button
                              type="button"
                              onClick={() =>
                                setViewerDoc({
                                  id: item.id,
                                  title: item.title,
                                  category: item.category,
                                  mimeType: item.mimeType,
                                  viewUrl: `/api/files/documents/view/${item.id}`,
                                  description: item.description,
                                })
                              }
                              className="inline-block p-1.5 rounded-lg bg-purple-50 hover:bg-purple-600 hover:text-white text-purple-700 transition-colors cursor-pointer"
                              title="View Document Securely in Web"
                            >
                              <Eye className="w-4 h-4" />
                            </button>

                            {/* Download Button ONLY for non-teachers (Admins) */}
                            {!isTeacher && (
                              <button
                                type="button"
                                onClick={() => {
                                  void ResourceService.downloadPublicResource(item.id, undefined, item.fileName)
                                    .catch((error: unknown) => alert(error instanceof Error ? error.message : 'Resource download failed.'));
                                }}
                                className="inline-block p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors"
                                title="Download File"
                              >
                                <Download className="w-4 h-4" />
                              </button>
                            )}

                            {isTeacher && (
                              <span className="text-[10px] font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
                                <Lock className="w-3 h-3 text-amber-600 inline mr-1" /> Web View
                              </span>
                            )}

                            <button
                              onClick={() => handleOpenEditResource(item)}
                              className="p-1.5 rounded-lg bg-amber-50 text-amber-700 hover:bg-amber-100 transition-colors cursor-pointer"
                              title="Edit Material & Pricing"
                            >
                              <Edit2 className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => handleCopyPublicLink(item.id)}
                              className="p-1.5 rounded-lg bg-blue-50 text-blue-700 hover:bg-blue-100 transition-colors cursor-pointer"
                              title="Copy Public Link"
                            >
                              {copiedId === item.id ? <Check className="w-4 h-4 text-emerald-600" /> : <ExternalLink className="w-4 h-4" />}
                            </button>
                            <button
                              onClick={() => handleDeleteResource(item.id)}
                              className="p-1.5 rounded-lg bg-rose-50 text-rose-600 hover:bg-rose-100 transition-colors cursor-pointer"
                              title="Delete Resource"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </Card.Content>
          </Card>
        </div>
      )}

      {/* TAB 5: TIMINGS MANAGEMENT */}
      {activeTab === 'TIMINGS' && (
        <div className="space-y-6">
          {/* Informative Header Card */}
          <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="px-3 py-1 bg-brand-yellow/30 text-brand-navy font-black text-xs uppercase tracking-wider rounded-full">
                  Public Slot Control
                </span>
                <span className="text-xs text-slate-400 font-semibold">• Real-Time Website Sync</span>
              </div>
              <h3 className="text-lg font-black text-brand-navy">
                Available Class Timings &amp; Public Visibility
              </h3>
              <p className="text-xs text-slate-500 max-w-2xl">
                Slots set to <strong>Available</strong> are immediately visible to parents on the public Phonics website. Slots set to <strong>Unavailable</strong> are completely hidden and cannot be viewed by visitors.
              </p>
            </div>

            <div className="flex flex-wrap gap-2 shrink-0">
              <Button
                variant="outline"
                onClick={() => {
                  timings.forEach(t => PhonicsService.setTimingAvailability(t.id, true));
                  refreshData();
                }}
                className="text-xs font-bold border-slate-300 text-slate-700 hover:bg-slate-50"
              >
                Set All Available
              </Button>
              <Button
                variant="outline"
                onClick={() => {
                  timings.forEach(t => PhonicsService.setTimingAvailability(t.id, false));
                  refreshData();
                }}
                className="text-xs font-bold border-slate-300 text-slate-700 hover:bg-slate-50"
              >
                Set All Unavailable
              </Button>
              <a
                href="/phonics"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-brand-navy hover:bg-slate-900 text-white font-bold text-xs shadow-sm transition-all"
              >
                <ExternalLink className="w-3.5 h-3.5 text-brand-yellow" />
                Preview Website
              </a>
            </div>
          </div>

          {/* Day Group Cards Grid */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {['MONDAY - TUESDAY', 'WEDNESDAY - THURSDAY', 'FRIDAY'].map(dayGroup => {
              const groupSlots = timings.filter(t => t.dayGroup === dayGroup);
              const availableCount = groupSlots.filter(t => t.isAvailable).length;

              return (
                <Card key={dayGroup} className="border-2 border-slate-200/80 shadow-md">
                  <Card.Header className="flex justify-between items-center bg-slate-50/80 border-b border-slate-100">
                    <div>
                      <h3 className="font-extrabold text-brand-navy text-sm sm:text-base">{dayGroup}</h3>
                      <p className="text-[11px] text-slate-500 font-semibold">
                        {availableCount} of {groupSlots.length} slots active
                      </p>
                    </div>
                    <span className={`text-[10px] font-black px-2.5 py-0.5 rounded-full ${
                      availableCount > 0 ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-600'
                    }`}>
                      {availableCount > 0 ? 'Open' : 'Full'}
                    </span>
                  </Card.Header>
                  <Card.Content className="space-y-3 p-4">
                    {groupSlots.map(slot => (
                      <div 
                        key={slot.id} 
                        className={`flex items-center justify-between p-3.5 rounded-2xl border transition-all ${
                          slot.isAvailable 
                            ? 'border-emerald-200/80 bg-emerald-50/40 shadow-xs' 
                            : 'border-slate-200 bg-slate-100/70 opacity-75'
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <Clock className={`w-4 h-4 ${slot.isAvailable ? 'text-brand-orange' : 'text-slate-400'}`} />
                          <span className={`text-xs sm:text-sm font-extrabold ${slot.isAvailable ? 'text-slate-900' : 'text-slate-500'}`}>
                            {slot.slotTime}
                          </span>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleToggleTiming(slot.id)}
                          className={`px-3 py-1.5 rounded-xl text-xs font-black transition-all flex items-center gap-1.5 cursor-pointer shadow-xs ${
                            slot.isAvailable 
                              ? 'bg-emerald-600 hover:bg-emerald-700 text-white' 
                              : 'bg-slate-300 hover:bg-slate-400 text-slate-700'
                          }`}
                          title={slot.isAvailable ? 'Click to make unavailable (hides from website)' : 'Click to make available (shows on website)'}
                        >
                          {slot.isAvailable ? (
                            <>
                              <Eye className="w-3.5 h-3.5" />
                              <span>Available</span>
                            </>
                          ) : (
                            <>
                              <EyeOff className="w-3.5 h-3.5" />
                              <span>Hidden</span>
                            </>
                          )}
                        </button>
                      </div>
                    ))}
                  </Card.Content>
                </Card>
              );
            })}
          </div>
        </div>
      )}

      {/* MODAL 1: ADD COURSE MODAL */}
      {showCourseModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in">
          <div className="bg-white rounded-3xl max-w-2xl w-full p-6 sm:p-8 shadow-2xl space-y-5 max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center border-b border-slate-100 pb-4">
              <div>
                <span className="text-xs font-bold text-brand-orange uppercase">Course Management</span>
                <h3 className="text-xl font-black text-slate-900">{editingCourse ? 'Edit Course Details' : 'Add New Phonics Course'}</h3>
              </div>
              <button onClick={() => setShowCourseModal(false)} className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center font-bold text-slate-500">
                ✕
              </button>
            </div>

            <form onSubmit={handleCreateCourse} className="space-y-4 text-xs">
              {/* Audience Selector: Kids vs Adults */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Target Audience / Category *
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => handleAudienceChange('KIDS')}
                    className={`p-3 rounded-2xl border-2 text-left flex items-center gap-3 transition-all cursor-pointer ${
                      newCourse.audience === 'KIDS'
                        ? 'border-brand-navy bg-brand-light text-brand-navy shadow-sm ring-2 ring-brand-navy/10'
                        : 'border-slate-200 text-slate-600 hover:border-slate-300 bg-white'
                    }`}
                  >
                    <div className="w-10 h-10 rounded-xl bg-blue-100 text-blue-800 flex items-center justify-center font-bold text-lg shrink-0">
                      🧒
                    </div>
                    <div>
                      <p className="font-extrabold text-xs">Course for Kids</p>
                      <p className="text-[10px] text-slate-500">Phonics &amp; Grammar (Ages 4.5 – 17)</p>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleAudienceChange('ADULTS')}
                    className={`p-3 rounded-2xl border-2 text-left flex items-center gap-3 transition-all cursor-pointer ${
                      newCourse.audience === 'ADULTS'
                        ? 'border-emerald-600 bg-emerald-50 text-emerald-950 shadow-sm ring-2 ring-emerald-600/10'
                        : 'border-slate-200 text-slate-600 hover:border-slate-300 bg-white'
                    }`}
                  >
                    <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-800 flex items-center justify-center font-bold text-lg shrink-0">
                      🎓
                    </div>
                    <div>
                      <p className="font-extrabold text-xs">Course for Adults</p>
                      <p className="text-[10px] text-slate-500">Parents, Teachers &amp; Tutors Masterclasses</p>
                    </div>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Course Code *</label>
                  <input
                    type="text"
                    required
                    placeholder={newCourse.audience === 'ADULTS' ? 'e.g. ADULT-PHONICS' : 'e.g. PHONICS-L3'}
                    value={newCourse.code}
                    onChange={e => setNewCourse({ ...newCourse, code: e.target.value.toUpperCase() })}
                    className="w-full p-2.5 rounded-xl border border-slate-200 text-slate-900 font-semibold uppercase"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Course Level *</label>
                  <select
                    value={newCourse.level}
                    onChange={e => setNewCourse({ ...newCourse, level: e.target.value })}
                    className="w-full p-2.5 rounded-xl border border-slate-200 text-slate-900 font-semibold bg-white"
                  >
                    {newCourse.audience === 'ADULTS' ? (
                      <>
                        <option value="ADULT_PHONICS">Phonics Teacher Training (Adults - 10 Days)</option>
                        <option value="ADULT_GRAMMAR">Grammar for Adults (Parents &amp; Tutors - 8 Days)</option>
                        <option value="MASTERCLASS">Adult Certification Masterclass</option>
                      </>
                    ) : (
                      <>
                        <option value="BEGINNER">BEGINNER (Level 1 - Phonics Foundation)</option>
                        <option value="INTERMEDIATE">INTERMEDIATE (Level 2 - Advanced Phonics)</option>
                        <option value="GRAMMAR">Grammar for Kids (Ages 6-17)</option>
                      </>
                    )}
                  </select>
                </div>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Course Title *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Level 3: Advanced Reading & Spelling Mastery"
                  value={newCourse.title}
                  onChange={e => setNewCourse({ ...newCourse, title: e.target.value })}
                  className="w-full p-2.5 rounded-xl border border-slate-200 text-slate-900 font-semibold"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Fee (INR) *</label>
                  <input
                    type="number"
                    required
                    value={newCourse.fee}
                    onChange={e => setNewCourse({ ...newCourse, fee: Number(e.target.value) })}
                    className="w-full p-2.5 rounded-xl border border-slate-200 text-slate-900 font-semibold"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Target Age</label>
                  <input
                    type="text"
                    value={newCourse.targetAge}
                    onChange={e => setNewCourse({ ...newCourse, targetAge: e.target.value })}
                    className="w-full p-2.5 rounded-xl border border-slate-200 text-slate-900"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Duration</label>
                  <input
                    type="text"
                    value={newCourse.duration}
                    onChange={e => setNewCourse({ ...newCourse, duration: e.target.value })}
                    className="w-full p-2.5 rounded-xl border border-slate-200 text-slate-900"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Weekly Schedule</label>
                  <input
                    type="text"
                    value={newCourse.weeklySchedule}
                    onChange={e => setNewCourse({ ...newCourse, weeklySchedule: e.target.value })}
                    className="w-full p-2.5 rounded-xl border border-slate-200 text-slate-900"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Class Format</label>
                  <input
                    type="text"
                    value={newCourse.classFormat}
                    onChange={e => setNewCourse({ ...newCourse, classFormat: e.target.value })}
                    className="w-full p-2.5 rounded-xl border border-slate-200 text-slate-900"
                  />
                </div>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Curriculum Topics (Comma-separated)</label>
                <input
                  type="text"
                  placeholder="e.g. Diagraphs, Tricky words, Alternative spellings, Oral reading"
                  value={newCourse.topics}
                  onChange={e => setNewCourse({ ...newCourse, topics: e.target.value })}
                  className="w-full p-2.5 rounded-xl border border-slate-200 text-slate-900"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Description / Course Summary</label>
                <textarea
                  rows={3}
                  value={newCourse.description}
                  onChange={e => setNewCourse({ ...newCourse, description: e.target.value })}
                  className="w-full p-2.5 rounded-xl border border-slate-200 text-slate-900"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <Button variant="outline" onClick={() => setShowCourseModal(false)} className="rounded-xl">
                  Cancel
                </Button>
                <Button type="submit" disabled={actionLoading} variant="secondary" className="bg-brand-navy hover:bg-slate-800 text-white font-bold rounded-xl px-4 py-2">
                  {actionLoading ? 'Saving...' : editingCourse ? 'Update Course' : 'Save & Publish Course'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: UPLOAD DOCUMENT / FILE MODAL */}
      {showUploadModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 sm:p-8 shadow-2xl space-y-5 max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center border-b border-slate-100 pb-4">
              <div>
                <span className="text-xs font-bold text-brand-blue uppercase">Resource Hub</span>
                <h3 className="text-xl font-black text-slate-900">Upload Public Document / File</h3>
              </div>
              <button onClick={() => setShowUploadModal(false)} className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center font-bold text-slate-500">
                ✕
              </button>
            </div>

            <form onSubmit={handleUploadResource} className="space-y-4 text-xs">
              <div>
                <label className="font-bold text-slate-700 block mb-1">Choose File (PDF, Worksheets, Images, Audio) *</label>
                <input
                  type="file"
                  required
                  onChange={e => setUploadFile(e.target.files ? e.target.files[0] : null)}
                  className="w-full p-2.5 rounded-xl border border-dashed border-slate-300 bg-slate-50 file:mr-4 file:py-1 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-bold file:bg-brand-navy file:text-brand-yellow"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Document Display Title *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. 42 Jolly Phonics Sounds Action Chart"
                  value={resourceTitle}
                  onChange={e => setResourceTitle(e.target.value)}
                  className="w-full p-2.5 rounded-xl border border-slate-200 text-slate-900 font-semibold"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Category *</label>
                  <select
                    value={resourceCategory}
                    onChange={e => setResourceCategory(e.target.value)}
                    className="w-full p-2.5 rounded-xl border border-slate-200 text-slate-900 font-semibold bg-white"
                  >
                    <option value="WORKSHEET">Worksheet &amp; Drill</option>
                    <option value="PHONICS_CHART">42 Phonics Sounds Chart</option>
                    <option value="STUDY_NOTE">Study Guide &amp; Note</option>
                    <option value="FLASHCARD">Flashcard Set</option>
                    <option value="SYLLABUS">Course Syllabus</option>
                    <option value="AUDIO_DRILL">Audio Pronunciation Guide</option>
                  </select>
                </div>

                <div>
                  <label className="font-bold text-slate-700 block mb-1">Associate with Course</label>
                  <select
                    value={resourceCourseId}
                    onChange={e => setResourceCourseId(e.target.value)}
                    className="w-full p-2.5 rounded-xl border border-slate-200 text-slate-900 bg-white"
                  >
                    <option value="">General (All Students / Public)</option>
                    {courses.map(c => (
                      <option key={c.id} value={c.id}>{c.title}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="space-y-3">
                <label className="font-bold text-slate-700 block">Pricing Model *</label>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setUploadIsPaid(false)}
                    className={`p-3 rounded-2xl border-2 text-left transition-all cursor-pointer flex items-center gap-2.5 ${
                      !uploadIsPaid
                        ? 'border-emerald-500 bg-emerald-50/50 text-emerald-950 ring-2 ring-emerald-500/20'
                        : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
                    }`}
                  >
                    <div className="w-8 h-8 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center font-bold shrink-0">
                      <Download className="w-4 h-4" />
                    </div>
                    <div>
                      <p className="font-black text-xs">Free Material</p>
                      <p className="text-[10px] text-slate-500">Instant free download</p>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setUploadIsPaid(true)}
                    className={`p-3 rounded-2xl border-2 text-left transition-all cursor-pointer flex items-center gap-2.5 ${
                      uploadIsPaid
                        ? 'border-amber-500 bg-amber-50/50 text-amber-950 ring-2 ring-amber-500/20'
                        : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
                    }`}
                  >
                    <div className="w-8 h-8 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center font-bold shrink-0">
                      <Lock className="w-4 h-4" />
                    </div>
                    <div>
                      <p className="font-black text-xs">Paid Material</p>
                      <p className="text-[10px] text-slate-500">Unlock fee required</p>
                    </div>
                  </button>
                </div>

                {uploadIsPaid && (
                  <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200/80 space-y-2">
                    <div className="flex justify-between items-center">
                      <label className="font-bold text-slate-800 text-xs">Price / Amount (₹ INR) *</label>
                      <span className="text-[10px] font-bold text-amber-800 uppercase tracking-wider">Premium Resource</span>
                    </div>
                    <div className="relative">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 font-extrabold text-sm">₹</span>
                      <input
                        type="number"
                        min="1"
                        step="1"
                        required
                        value={uploadPrice}
                        onChange={e => setUploadPrice(Math.max(1, parseFloat(e.target.value) || 0))}
                        className="w-full pl-8 pr-3 py-2 text-xs rounded-xl border border-slate-300 bg-white font-extrabold text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500"
                      />
                    </div>
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      <span className="text-[10px] text-slate-500 mr-1 self-center">Presets:</span>
                      {[49, 99, 149, 199, 299].map(amt => (
                        <button
                          key={amt}
                          type="button"
                          onClick={() => setUploadPrice(amt)}
                          className={`px-2 py-0.5 rounded-lg text-[10px] font-bold transition-colors cursor-pointer ${
                            uploadPrice === amt
                              ? 'bg-amber-600 text-white'
                              : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
                          }`}
                        >
                          ₹{amt}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Description / Practice Notes</label>
                <textarea
                  rows={3}
                  placeholder="Short description of what learners will practice with this file..."
                  value={resourceDesc}
                  onChange={e => setResourceDesc(e.target.value)}
                  className="w-full p-2.5 rounded-xl border border-slate-200 text-slate-900"
                />
              </div>

              <div className="flex items-center gap-2 p-3 rounded-xl bg-amber-50 border border-amber-200/80">
                <input
                  type="checkbox"
                  id="isPublicCheck"
                  checked={resourceIsPublic}
                  onChange={e => setResourceIsPublic(e.target.checked)}
                  className="rounded text-brand-navy"
                />
                <label htmlFor="isPublicCheck" className="text-slate-800 font-bold">
                  Make available on public home page downloads hub
                </label>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <Button variant="outline" onClick={() => setShowUploadModal(false)} className="rounded-xl">
                  Cancel
                </Button>
                <Button type="submit" disabled={actionLoading} className="bg-brand-yellow text-brand-navy font-black rounded-xl">
                  {actionLoading ? 'Uploading...' : 'Upload & Publish'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 3: CREATE STUDY NOTE MODAL */}
      {showNoteModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in">
          <div className="bg-white rounded-3xl max-w-xl w-full p-6 sm:p-8 shadow-2xl space-y-5 max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center border-b border-slate-100 pb-4">
              <div>
                <span className="text-xs font-bold text-brand-navy uppercase">Notes Editor</span>
                <h3 className="text-xl font-black text-slate-900">Publish Study Note / Guide</h3>
              </div>
              <button onClick={() => setShowNoteModal(false)} className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center font-bold text-slate-500">
                ✕
              </button>
            </div>

            <form onSubmit={handleCreateNote} className="space-y-4 text-xs">
              <div>
                <label className="font-bold text-slate-700 block mb-1">Note Title *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Group 1 & 2 Sound Blending Rules"
                  value={noteTitle}
                  onChange={e => setNoteTitle(e.target.value)}
                  className="w-full p-2.5 rounded-xl border border-slate-200 text-slate-900 font-semibold"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Category</label>
                  <select
                    value={noteCategory}
                    onChange={e => setNoteCategory(e.target.value)}
                    className="w-full p-2.5 rounded-xl border border-slate-200 text-slate-900 font-semibold bg-white"
                  >
                    <option value="STUDY_NOTE">Study Note &amp; Guide</option>
                    <option value="PHONICS_CHART">Phonics Sound Rules</option>
                    <option value="FLASHCARD">Tricky Words Guide</option>
                    <option value="SYLLABUS">Course Outline</option>
                  </select>
                </div>

                <div>
                  <label className="font-bold text-slate-700 block mb-1">Course Association</label>
                  <select
                    value={noteCourseId}
                    onChange={e => setNoteCourseId(e.target.value)}
                    className="w-full p-2.5 rounded-xl border border-slate-200 text-slate-900 bg-white"
                  >
                    <option value="">General (All Students / Public)</option>
                    {courses.map(c => (
                      <option key={c.id} value={c.id}>{c.title}</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Free vs Paid Toggle for Note */}
              <div className="space-y-3">
                <label className="font-bold text-slate-700 block">Pricing Model *</label>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setNoteIsPaid(false)}
                    className={`p-3 rounded-2xl border-2 text-left transition-all cursor-pointer flex items-center gap-2.5 ${
                      !noteIsPaid
                        ? 'border-emerald-500 bg-emerald-50/50 text-emerald-950 ring-2 ring-emerald-500/20'
                        : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
                    }`}
                  >
                    <div className="w-8 h-8 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center font-bold shrink-0">
                      <BookOpen className="w-4 h-4" />
                    </div>
                    <div>
                      <p className="font-black text-xs">Free Study Note</p>
                      <p className="text-[10px] text-slate-500">Free reading &amp; download</p>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setNoteIsPaid(true)}
                    className={`p-3 rounded-2xl border-2 text-left transition-all cursor-pointer flex items-center gap-2.5 ${
                      noteIsPaid
                        ? 'border-amber-500 bg-amber-50/50 text-amber-950 ring-2 ring-amber-500/20'
                        : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
                    }`}
                  >
                    <div className="w-8 h-8 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center font-bold shrink-0">
                      <Lock className="w-4 h-4" />
                    </div>
                    <div>
                      <p className="font-black text-xs">Paid Master Note</p>
                      <p className="text-[10px] text-slate-500">Requires unlock fee</p>
                    </div>
                  </button>
                </div>

                {noteIsPaid && (
                  <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200/80 space-y-2">
                    <label className="font-bold text-slate-800 text-xs block">Price / Fee (₹ INR) *</label>
                    <div className="relative">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 font-extrabold text-sm">₹</span>
                      <input
                        type="number"
                        min="1"
                        step="1"
                        required
                        value={notePrice}
                        onChange={e => setNotePrice(Math.max(1, parseFloat(e.target.value) || 0))}
                        className="w-full pl-8 pr-3 py-2 text-xs rounded-xl border border-slate-300 bg-white font-extrabold text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500"
                      />
                    </div>
                  </div>
                )}
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Note Content &amp; Pronunciation Instructions *</label>
                <textarea
                  rows={7}
                  required
                  placeholder="Write instructions, vowel spelling rules, mouth placement tips, or sample CVC word drills..."
                  value={noteContent}
                  onChange={e => setNoteContent(e.target.value)}
                  className="w-full p-3 rounded-xl border border-slate-200 text-slate-900 font-mono text-xs leading-relaxed"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <Button variant="outline" onClick={() => setShowNoteModal(false)} className="rounded-xl">
                  Cancel
                </Button>
                <Button type="submit" disabled={actionLoading} className="bg-brand-navy text-white font-bold rounded-xl">
                  {actionLoading ? 'Publishing...' : 'Publish Study Note'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 4: EDIT RESOURCE & PRICING MODAL */}
      {editingResource && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 sm:p-8 shadow-2xl space-y-5 max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center border-b border-slate-100 pb-4">
              <div>
                <span className="text-xs font-bold text-brand-orange uppercase">Resource Editor</span>
                <h3 className="text-xl font-black text-slate-900">Edit Material &amp; Pricing</h3>
              </div>
              <button onClick={() => setEditingResource(null)} className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center font-bold text-slate-500 cursor-pointer">
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveResourceEdit} className="space-y-4 text-xs">
              <div>
                <label className="font-bold text-slate-700 block mb-1">Material Display Title *</label>
                <input
                  type="text"
                  required
                  value={editTitle}
                  onChange={e => setEditTitle(e.target.value)}
                  className="w-full p-2.5 rounded-xl border border-slate-200 text-slate-900 font-bold focus:outline-none focus:ring-2 focus:ring-brand-blue"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Category *</label>
                  <select
                    value={editCategory}
                    onChange={e => setEditCategory(e.target.value)}
                    className="w-full p-2.5 rounded-xl border border-slate-200 text-slate-900 font-semibold bg-white"
                  >
                    <option value="WORKSHEET">Worksheet &amp; Drill</option>
                    <option value="PHONICS_CHART">42 Phonics Sounds Chart</option>
                    <option value="STUDY_NOTE">Study Guide &amp; Note</option>
                    <option value="FLASHCARD">Flashcard Set</option>
                    <option value="SYLLABUS">Course Syllabus</option>
                    <option value="AUDIO_DRILL">Audio Pronunciation Guide</option>
                  </select>
                </div>

                <div>
                  <label className="font-bold text-slate-700 block mb-1">Associated Course</label>
                  <select
                    value={editCourseId}
                    onChange={e => setEditCourseId(e.target.value)}
                    className="w-full p-2.5 rounded-xl border border-slate-200 text-slate-900 bg-white"
                  >
                    <option value="">General (All Students / Public)</option>
                    {courses.map(c => (
                      <option key={c.id} value={c.id}>{c.title}</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Free vs Paid Toggle for Edit */}
              <div className="space-y-3">
                <label className="font-bold text-slate-700 block">Pricing Model *</label>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setEditIsPaid(false);
                      setEditPrice(0);
                    }}
                    className={`p-3 rounded-2xl border-2 text-left transition-all cursor-pointer flex items-center gap-2.5 ${
                      !editIsPaid
                        ? 'border-emerald-500 bg-emerald-50/50 text-emerald-950 ring-2 ring-emerald-500/20'
                        : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
                    }`}
                  >
                    <div className="w-8 h-8 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center font-bold shrink-0">
                      <Download className="w-4 h-4" />
                    </div>
                    <div>
                      <p className="font-black text-xs">Free Material (₹0)</p>
                      <p className="text-[10px] text-slate-500">1-click free download</p>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setEditIsPaid(true);
                      if (!editPrice) setEditPrice(99);
                    }}
                    className={`p-3 rounded-2xl border-2 text-left transition-all cursor-pointer flex items-center gap-2.5 ${
                      editIsPaid
                        ? 'border-amber-500 bg-amber-50/50 text-amber-950 ring-2 ring-amber-500/20'
                        : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
                    }`}
                  >
                    <div className="w-8 h-8 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center font-bold shrink-0">
                      <Lock className="w-4 h-4" />
                    </div>
                    <div>
                      <p className="font-black text-xs">Paid Material</p>
                      <p className="text-[10px] text-slate-500">Requires checkout unlock</p>
                    </div>
                  </button>
                </div>

                {editIsPaid && (
                  <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200/80 space-y-2">
                    <div className="flex justify-between items-center">
                      <label className="font-bold text-slate-800 text-xs">Price / Amount (₹ INR) *</label>
                      <span className="text-[10px] font-bold text-amber-800 uppercase tracking-wider">Premium Access</span>
                    </div>
                    <div className="relative">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 font-extrabold text-sm">₹</span>
                      <input
                        type="number"
                        min="1"
                        step="1"
                        required
                        value={editPrice}
                        onChange={e => setEditPrice(Math.max(1, parseFloat(e.target.value) || 0))}
                        className="w-full pl-8 pr-3 py-2 text-xs rounded-xl border border-slate-300 bg-white font-extrabold text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500"
                      />
                    </div>
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      <span className="text-[10px] text-slate-500 mr-1 self-center">Presets:</span>
                      {[49, 99, 149, 199, 299].map(amt => (
                        <button
                          key={amt}
                          type="button"
                          onClick={() => setEditPrice(amt)}
                          className={`px-2 py-0.5 rounded-lg text-[10px] font-bold transition-colors cursor-pointer ${
                            editPrice === amt
                              ? 'bg-amber-600 text-white'
                              : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
                          }`}
                        >
                          ₹{amt}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Description / Practice Instructions</label>
                <textarea
                  rows={3}
                  value={editDescription}
                  onChange={e => setEditDescription(e.target.value)}
                  placeholder="Details for parents & learners..."
                  className="w-full p-2.5 rounded-xl border border-slate-200 text-slate-900 leading-relaxed"
                />
              </div>

              <div className="space-y-2 pt-1">
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    id="editPublicCheck"
                    checked={editIsPublic}
                    onChange={e => setEditIsPublic(e.target.checked)}
                    className="rounded text-brand-navy"
                  />
                  <label htmlFor="editPublicCheck" className="text-slate-800 font-bold cursor-pointer">
                    Show in public downloads hub on home page
                  </label>
                </div>

                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    id="editDlCheck"
                    checked={editAllowDownload}
                    onChange={e => setEditAllowDownload(e.target.checked)}
                    className="rounded text-brand-navy"
                  />
                  <label htmlFor="editDlCheck" className="text-slate-800 font-bold cursor-pointer">
                    Allow direct file download
                  </label>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <Button variant="outline" onClick={() => setEditingResource(null)} className="rounded-xl">
                  Cancel
                </Button>
                <Button type="submit" disabled={actionLoading} variant="secondary" className="bg-brand-navy hover:bg-slate-800 text-white font-bold rounded-xl px-4 py-2">
                  {actionLoading ? 'Saving Changes...' : 'Save & Update Resource'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Secure Document Viewer Modal */}
      {viewerDoc && (
        <SecureDocumentViewerModal
          document={viewerDoc}
          isOpen={Boolean(viewerDoc)}
          onClose={() => setViewerDoc(null)}
          viewerName={user?.name || (isTeacher ? 'Academy Teacher' : 'Administrator')}
        />
      )}

    </div>
  );
};
