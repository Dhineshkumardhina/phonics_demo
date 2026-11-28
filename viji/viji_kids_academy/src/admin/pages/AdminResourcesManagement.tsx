import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import {
  Upload,
  Plus,
  Edit2,
  Trash2,
  FileText,
  BookOpen,
  Search,
  Download,
  ExternalLink,
  Eye,
  Check,
  RefreshCw,
  FolderOpen,
  ShoppingBag,
  Image as ImageIcon,
  Send,
  Lock,
  UserCheck,
  ShieldCheck,
  X,
} from 'lucide-react';
import { ResourceService, isStudyNoteResource, type PublicResourceItem, type NewCoursePayload } from '../../services/resourceService';
import { PhonicsService } from '../../services/phonicsService';
import type { PhonicsCourse } from '../../types/phonics.types';
import { useAuth } from '../../app/providers';
import { getMemoryToken } from '../../api/client';
import { SendDocumentModal, type SendDocumentTarget } from '../../teacher/components/SendDocumentModal';
import { SecureDocumentViewerModal, type DocumentViewerTarget } from '../../components/documents/SecureDocumentViewerModal';

interface DocumentImagePickerProps {
  value: string;
  onChange: (url: string) => void;
  label?: string;
}

const DocumentImagePicker: React.FC<DocumentImagePickerProps> = ({
  value,
  onChange,
  label = 'Document Cover Image',
}) => {
  const [isUploading, setIsUploading] = useState(false);
  const [activeTab, setActiveTab] = useState<'upload' | 'url'>('upload');
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      setIsUploading(true);
      const uploadedUrl = await ResourceService.uploadImage(file);
      onChange(uploadedUrl);
    } catch (err: any) {
      alert(err.message || 'Failed to upload image file');
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const presets = [
    { label: 'Worksheet Cover', url: '/images/phonics-kids-bg.webp' },
    { label: 'Grammar Guide', url: '/images/grammar-kids-bg.webp' },
    { label: 'Study Notes', url: '/images/about.webp' },
    { label: 'Activity Kit', url: '/images/products/phonics_activity_kit.webp' },
    { label: 'Flashcards', url: '/images/products/phonics_flashcards_set.webp' },
    { label: 'Workbook', url: '/images/products/phonics_workbook.webp' },
  ];

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <label className="block text-xs font-bold text-slate-700 flex items-center gap-1.5">
          <ImageIcon className="w-3.5 h-3.5 text-brand-blue" /> {label}
        </label>
        <div className="flex bg-slate-100 p-0.5 rounded-lg text-[10px] font-bold">
          <button
            type="button"
            onClick={() => setActiveTab('upload')}
            className={`px-2.5 py-1 rounded-md transition-all cursor-pointer ${
              activeTab === 'upload' ? 'bg-white text-brand-navy shadow-xs' : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            Upload Image
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('url')}
            className={`px-2.5 py-1 rounded-md transition-all cursor-pointer ${
              activeTab === 'url' ? 'bg-white text-brand-navy shadow-xs' : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            Image URL / Presets
          </button>
        </div>
      </div>

      {/* Active Preview Thumbnail & Details */}
      <div className="flex items-center gap-3 p-2.5 bg-slate-50 border border-slate-200 rounded-2xl">
        <div className="relative w-12 h-12 rounded-xl overflow-hidden bg-slate-200 shrink-0 border border-slate-300">
          {value ? (
            <img
              src={value}
              alt="Cover Preview"
              className="w-full h-full object-cover"
              onError={(e) => {
                (e.target as HTMLImageElement).src = '/images/phonics-kids-bg.webp';
              }}
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-slate-400">
              <ImageIcon className="w-5 h-5" />
            </div>
          )}
          {isUploading && (
            <div className="absolute inset-0 bg-black/60 flex items-center justify-center text-white">
              <RefreshCw className="w-4 h-4 animate-spin text-white" />
            </div>
          )}
        </div>

        <div className="flex-1 min-w-0">
          <p className="text-[11px] font-bold text-slate-800 truncate">
            {value ? value.split('/').pop() || 'Custom Image' : 'No Cover Selected'}
          </p>
          <p className="text-[10px] text-slate-500 truncate">
            {isUploading ? 'Uploading image...' : value ? 'Cover image ready' : 'Choose an image file from device or select a preset'}
          </p>
          {value && (
            <button
              type="button"
              onClick={() => onChange('')}
              className="mt-1 text-[10px] font-bold text-rose-500 hover:text-rose-600 flex items-center gap-1 cursor-pointer"
            >
              <X className="w-3 h-3" /> Clear Image
            </button>
          )}
        </div>
      </div>

      {/* Mode 1: Upload from local device */}
      {activeTab === 'upload' && (
        <div>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp,image/svg+xml,image/gif"
            onChange={handleFileChange}
            className="hidden"
          />
          <button
            type="button"
            disabled={isUploading}
            onClick={() => fileInputRef.current?.click()}
            className="w-full py-2.5 px-3 border border-dashed border-brand-blue/50 bg-brand-light/40 hover:bg-brand-light/80 rounded-xl text-brand-navy text-xs font-bold flex items-center justify-center gap-2 transition-all cursor-pointer hover:border-brand-blue"
          >
            {isUploading ? (
              <>
                <RefreshCw className="w-3.5 h-3.5 animate-spin text-brand-blue" />
                <span>Uploading Image...</span>
              </>
            ) : (
              <>
                <Upload className="w-3.5 h-3.5 text-brand-blue" />
                <span>Upload Image from Device (PNG, JPG, WebP)</span>
              </>
            )}
          </button>
        </div>
      )}

      {/* Mode 2: URL & Presets */}
      {activeTab === 'url' && (
        <div className="space-y-2">
          <input
            type="text"
            placeholder="/images/phonics-kids-bg.webp or https://..."
            value={value}
            onChange={(e) => onChange(e.target.value)}
            className="w-full p-2 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-brand-blue font-mono text-[11px]"
          />
          <div className="flex flex-wrap gap-1.5 items-center">
            <span className="text-[10px] font-bold text-slate-400">Presets:</span>
            {presets.map((preset) => (
              <button
                key={preset.url}
                type="button"
                onClick={() => onChange(preset.url)}
                className={`px-2 py-0.5 rounded-md text-[10px] font-medium border transition-colors cursor-pointer ${
                  value === preset.url
                    ? 'bg-brand-navy text-white border-brand-navy'
                    : 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-200'
                }`}
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export const AdminResourcesManagement: React.FC = () => {
  const { user } = useAuth();
  const isTeacher = user?.role === 'TEACHER';
  const isAdmin = !isTeacher;

  const [activeTab, setActiveTab] = useState<'ALL' | 'COURSES' | 'DOCUMENTS' | 'NOTES' | 'DISTRIBUTIONS'>('ALL');
  
  const [searchParams, setSearchParams] = useSearchParams();

  // Modals for sending and viewing
  const [sendDocTarget, setSendDocTarget] = useState<SendDocumentTarget | null>(null);
  const [viewerDoc, setViewerDoc] = useState<DocumentViewerTarget | null>(null);
  const [distributions, setDistributions] = useState<any[]>([]);
  const [distributionsLoading, setDistributionsLoading] = useState(false);

  // Data states - Instant hydration for zero initial latency
  const [courses, setCourses] = useState<PhonicsCourse[]>(() => PhonicsService.getCourses());
  const [resources, setResources] = useState<PublicResourceItem[]>(() => {
    try {
      const cached = sessionStorage.getItem('vka_admin_resources_cache');
      return cached ? JSON.parse(cached) : ResourceService.getLocalResources();
    } catch {
      return ResourceService.getLocalResources();
    }
  });
  const [loading, setLoading] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Search & Filters
  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [resourceTypeFilter, setResourceTypeFilter] = useState<'ALL' | 'FREE' | 'PAID'>('ALL');
  const [courseAudienceFilter, setCourseAudienceFilter] = useState<'ALL' | 'KIDS' | 'ADULTS'>('ALL');
  const [selectedPreviewNote, setSelectedPreviewNote] = useState<PublicResourceItem | null>(null);

  // Modals
  const [showCourseModal, setShowCourseModal] = useState(false);
  const [editingCourse, setEditingCourse] = useState<PhonicsCourse | null>(null);

  const [showUploadModal, setShowUploadModal] = useState(false);
  const [showNoteModal, setShowNoteModal] = useState(false);
  const [editingResource, setEditingResource] = useState<PublicResourceItem | null>(null);

  // Form states for Course Add / Edit
  const [courseForm, setCourseForm] = useState<NewCoursePayload>({
    code: '',
    title: '',
    subtitle: '',
    description: '',
    level: 'BEGINNER',
    audience: 'KIDS',
    fee: 4000,
    targetAge: '4.5 - 6 Years',
    duration: '6 to 7 Months',
    weeklySchedule: '2 sessions / week',
    classFormat: 'Zoom (1-on-1 & Group)',
    topics: [],
  });
  const [courseTopicsInput, setCourseTopicsInput] = useState('');

  // Form states for Upload
  const [uploadForm, setUploadForm] = useState({
    title: '',
    category: 'WORKSHEET',
    courseId: 'NONE',
    isPublic: true,
    description: '',
    price: 0,
    imageUrl: '/images/phonics-kids-bg.webp',
  });
  const [selectedFile, setSelectedFile] = useState<File | null>(null);

  // Form states for Note
  const [noteForm, setNoteForm] = useState({
    title: '',
    category: 'STUDY_NOTE',
    courseId: 'NONE',
    content: '',
    isPublic: true,
    price: 0,
    imageUrl: '/images/about.webp',
  });

  const fetchDistributions = async () => {
    try {
      setDistributionsLoading(true);
      const token = getMemoryToken();
      const res = await fetch('/api/files/documents/distributions', {
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        credentials: 'include',
      });
      const json = await res.json();
      if (json.success && Array.isArray(json.data)) {
        setDistributions(json.data);
      }
    } catch {} finally {
      setDistributionsLoading(false);
    }
  };

  const handleRevokeDistribution = async (id: string, title: string) => {
    if (!window.confirm(`Revoke document distribution for "${title}"?`)) return;
    try {
      setActionLoading(true);
      const token = getMemoryToken();
      await fetch(`/api/files/documents/distributions/${id}`, {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        credentials: 'include',
      });
      setDistributions((prev) => prev.filter((d) => d.id !== id));
      alert('Document distribution revoked successfully.');
    } catch (err: any) {
      alert(err.message || 'Failed to revoke distribution');
    } finally {
      setActionLoading(false);
    }
  };

  // Load all resources & courses smoothly in background without blocking UI
  const loadData = async () => {
    try {
      const [resList, courseList] = await Promise.all([
        ResourceService.fetchAdminResources(),
        PhonicsService.fetchCourses(),
      ]);
      if (resList && resList.length > 0) setResources(resList);
      if (courseList && courseList.length > 0) setCourses(courseList);
      fetchDistributions();
    } catch (err) {
      console.warn('Silent fallback in loadData:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();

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

  // ---------------------------------------------------------------------------
  // COURSE HANDLERS
  // ---------------------------------------------------------------------------
  const handleAudienceChange = (aud: 'KIDS' | 'ADULTS') => {
    if (aud === 'ADULTS') {
      const uniqueCode = `ADULT-${Date.now().toString().slice(-4)}`;
      setCourseForm(prev => ({
        ...prev,
        audience: 'ADULTS',
        code: prev.code && !prev.code.startsWith('PHONICS-') && !prev.code.includes('ADULT-PHONICS') ? prev.code : uniqueCode,
        level: prev.level === 'BEGINNER' || prev.level === 'INTERMEDIATE' || prev.level === 'GRAMMAR' ? 'ADULT_PHONICS' : prev.level,
        targetAge: prev.targetAge && !prev.targetAge.includes('Years') ? prev.targetAge : 'Adults (Parents, Teachers & Tutors)',
        duration: prev.duration && !prev.duration.includes('Months') ? prev.duration : '10 Days Live Workshop',
        weeklySchedule: prev.weeklySchedule && !prev.weeklySchedule.includes('sessions') ? prev.weeklySchedule : 'Daily (7:00 PM – 8:00 PM IST)',
        classFormat: 'Group session',
        fee: prev.fee === 4000 || prev.fee === 2999 ? 5500 : prev.fee,
      }));
    } else {
      setCourseForm(prev => ({
        ...prev,
        audience: 'KIDS',
        level: prev.level === 'ADULT_PHONICS' || prev.level === 'ADULT_GRAMMAR' || prev.level === 'MASTERCLASS' ? 'BEGINNER' : prev.level,
        targetAge: prev.targetAge && prev.targetAge.includes('Adults') ? '4.5 - 6 Years' : (prev.targetAge || '4.5 - 6 Years'),
        duration: prev.duration && prev.duration.includes('Days') ? '6 to 7 Months' : (prev.duration || '6 to 7 Months'),
        weeklySchedule: prev.weeklySchedule && prev.weeklySchedule.includes('Daily') ? '2 sessions / week' : (prev.weeklySchedule || '2 sessions / week'),
        classFormat: 'Zoom (1-on-1 & Group)',
        fee: prev.fee === 5500 ? 4000 : prev.fee,
      }));
    }
  };

  const handleOpenAddCourse = () => {
    setEditingCourse(null);
    setCourseForm({
      code: `PHONICS-${Date.now().toString().slice(-4)}`,
      title: '',
      subtitle: '',
      description: '',
      level: 'BEGINNER',
      audience: 'KIDS',
      fee: 4000,
      targetAge: '4.5 - 6 Years',
      duration: '6 to 7 Months',
      weeklySchedule: '2 sessions / week',
      classFormat: 'Zoom (1-on-1 & Group)',
      topics: [],
    });
    setCourseTopicsInput('42 Letter Sounds, Sound Blending, Segmenting, Sight Words');
    setShowCourseModal(true);
  };

  const handleOpenEditCourse = (c: PhonicsCourse) => {
    setEditingCourse(c);
    const isAdult = c.audience === 'ADULTS' || c.targetAge?.toLowerCase().includes('adult') || c.level === 'ADULT_PHONICS' || c.level === 'ADULT_GRAMMAR' || (c.level as string) === 'MASTERCLASS';
    setCourseForm({
      code: (c as any).code || c.id,
      title: c.title,
      subtitle: c.subtitle || '',
      description: c.subtitle || '',
      level: c.level,
      audience: isAdult ? 'ADULTS' : 'KIDS',
      fee: c.feeAmount || (isAdult ? 5500 : 4000),
      targetAge: c.targetAge || (isAdult ? 'Adults (Parents, Teachers & Tutors)' : '4.5 - 6 Years'),
      duration: c.duration || (isAdult ? (c.level === 'ADULT_GRAMMAR' ? '8 Days' : '10 Days') : '6 to 7 Months'),
      weeklySchedule: c.weeklySchedule || (isAdult ? (c.level === 'ADULT_GRAMMAR' ? 'Daily (7:00 PM – 8:30 PM IST)' : 'Daily (7:00 PM – 8:00 PM IST)') : '2 sessions / week'),
      classFormat: c.classFormat || (isAdult ? 'Group session' : 'Zoom (1-on-1 & Group)'),
      topics: c.topics || [],
    });
    setCourseTopicsInput(c.topics ? c.topics.join(', ') : '');
    setShowCourseModal(true);
  };

  const handleSaveCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!courseForm.title.trim()) {
      alert('Please provide a course title');
      return;
    }

    try {
      setActionLoading(true);
      const topicArray = courseTopicsInput.split(',').map(t => t.trim()).filter(Boolean);

      if (editingCourse) {
        // UPDATE COURSE
        const isAdult = courseForm.audience === 'ADULTS' || courseForm.targetAge?.toLowerCase().includes('adult') || courseForm.level === 'ADULT_PHONICS' || courseForm.level === 'ADULT_GRAMMAR';
        const apiRes = await ResourceService.updateCourse(editingCourse.id, {
          code: courseForm.code,
          title: courseForm.title,
          subtitle: courseForm.subtitle || courseForm.description,
          description: courseForm.description,
          level: courseForm.level,
          fee: Number(courseForm.fee),
          targetAge: courseForm.targetAge,
          duration: courseForm.duration,
          weeklySchedule: courseForm.weeklySchedule,
          classFormat: courseForm.classFormat,
          topics: topicArray,
          audience: isAdult ? 'ADULTS' : 'KIDS',
        }).catch(() => null);

        // Update local state
        const updatedCourseObj: PhonicsCourse = {
          ...editingCourse,
          id: apiRes?.id || editingCourse.id,
          code: courseForm.code || (editingCourse as any).code,
          title: courseForm.title,
          subtitle: courseForm.subtitle || courseForm.description || '',
          level: courseForm.level as any,
          fee: `₹${Number(courseForm.fee).toLocaleString()} INR`,
          feeAmount: Number(courseForm.fee),
          targetAge: courseForm.targetAge || (isAdult ? 'Adults (Parents, Teachers & Tutors)' : '4.5 - 6 Years'),
          duration: courseForm.duration || (isAdult ? (courseForm.level === 'ADULT_GRAMMAR' ? '8 Days' : '10 Days') : '6 to 7 Months'),
          weeklySchedule: courseForm.weeklySchedule || (isAdult ? (courseForm.level === 'ADULT_GRAMMAR' ? 'Daily (7:00 PM – 8:30 PM IST)' : 'Daily (7:00 PM – 8:00 PM IST)') : '2 sessions / week'),
          classFormat: courseForm.classFormat || (isAdult ? 'Group session' : 'Zoom (1-on-1 & Group)'),
          topics: topicArray,
          audience: isAdult ? 'ADULTS' : 'KIDS',
        };
        PhonicsService.updateCourse(updatedCourseObj);
        setCourses(PhonicsService.getCourses());
        loadData();
        alert(`Course "${courseForm.title}" updated successfully!`);
      } else {
        // CREATE NEW COURSE
        const cleanCode = courseForm.code?.trim() || `CRSE-${Date.now().toString().slice(-4)}`;
        const isAdult = courseForm.audience === 'ADULTS' || courseForm.targetAge?.toLowerCase().includes('adult') || courseForm.level === 'ADULT_PHONICS' || courseForm.level === 'ADULT_GRAMMAR';
        
        const apiRes = await ResourceService.createCourse({
          ...courseForm,
          code: cleanCode,
          fee: Number(courseForm.fee),
          topics: topicArray,
        }).catch(() => null);

        const newCourseObj: PhonicsCourse = {
          id: apiRes?.id || `course-${Date.now()}`,
          code: cleanCode,
          level: (courseForm.level as any) || (isAdult ? 'ADULT_PHONICS' : 'LEVEL_1'),
          title: courseForm.title,
          subtitle: courseForm.description || (isAdult ? 'Adult Phonics & Pedagogy Training' : 'Comprehensive Phonics Training'),
          targetAge: courseForm.targetAge || (isAdult ? 'Adults (Parents, Teachers & Tutors)' : '4.5 - 6 Years'),
          whoCanLearn: isAdult 
            ? ['Parents guiding children at home', 'Educators & school teachers', 'Tutors & coaching professionals']
            : ['Kids', 'Beginner Learners'],
          duration: courseForm.duration || (isAdult ? (courseForm.level === 'ADULT_GRAMMAR' ? '8 Days' : '10 Days') : '6 to 7 Months'),
          weeklySchedule: courseForm.weeklySchedule || (isAdult ? (courseForm.level === 'ADULT_GRAMMAR' ? 'Daily (7:00 PM – 8:30 PM IST)' : 'Daily (7:00 PM – 8:00 PM IST)') : '2 sessions / week'),
          sessionDuration: isAdult ? (courseForm.level === 'ADULT_GRAMMAR' ? '1 hour 30 mins session' : '1 hour session') : '1 hour session',
          fee: `₹${Number(courseForm.fee).toLocaleString()} INR`,
          feeAmount: Number(courseForm.fee),
          platform: 'Zoom Live',
          classFormat: courseForm.classFormat || (isAdult ? 'Group session' : 'Zoom (1-on-1 & Group)'),
          topics: topicArray,
          features: isAdult
            ? ['Live Interactive Masterclass', 'Certified Educator Training', 'Lesson Plans & Soft Copies', 'Doubt Clearing']
            : ['Live Interactive Sessions', 'Verified Certificate', 'Worksheets & Notes', 'Doubt Support'],
          audience: isAdult ? 'ADULTS' : 'KIDS',
        };
        PhonicsService.updateCourse(newCourseObj);
        alert(`Course "${courseForm.title}" created successfully!`);
      }

      setShowCourseModal(false);
      loadData();
    } catch (err: any) {
      alert(err.message || 'Failed to save course');
    } finally {
      setActionLoading(false);
    }
  };

  const handleDeleteCourse = async (courseId: string, courseTitle: string) => {
    if (!window.confirm(`Are you sure you want to delete the course "${courseTitle}"?`)) return;
    try {
      setActionLoading(true);
      await ResourceService.deleteCourse(courseId).catch(() => {});
      PhonicsService.deleteCourse(courseId);
      // Filter out locally
      setCourses(prev => prev.filter(c => c.id !== courseId));
      alert(`Course "${courseTitle}" deleted.`);
    } catch (err: any) {
      alert(err.message || 'Failed to delete course');
    } finally {
      setActionLoading(false);
    }
  };

  // ---------------------------------------------------------------------------
  // DOCUMENT & RESOURCE HANDLERS
  // ---------------------------------------------------------------------------
  const handleOpenUpload = () => {
    setUploadForm({
      title: '',
      category: 'WORKSHEET',
      courseId: 'NONE',
      isPublic: true,
      description: '',
      price: 0,
      imageUrl: '/images/phonics-kids-bg.webp',
    });
    setSelectedFile(null);
    setShowUploadModal(true);
  };

  // Auto-open Upload Modal when ?upload=true or ?action=upload is present
  useEffect(() => {
    if (searchParams.get('upload') === 'true' || searchParams.get('action') === 'upload') {
      handleOpenUpload();
      const updated = new URLSearchParams(searchParams);
      updated.delete('upload');
      updated.delete('action');
      setSearchParams(updated, { replace: true });
    }
  }, [searchParams]);

  const handleUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFile) {
      alert('Please select a file to upload');
      return;
    }

    try {
      setActionLoading(true);
      const fd = new FormData();
      fd.append('file', selectedFile);
      fd.append('title', uploadForm.title.trim() || selectedFile.name);
      fd.append('category', uploadForm.category);
      fd.append('courseId', uploadForm.courseId);
      fd.append('isPublic', String(uploadForm.isPublic));
      fd.append('description', uploadForm.description);
      fd.append('price', String(uploadForm.price || 0));
      fd.append('imageUrl', uploadForm.imageUrl || '/images/phonics-kids-bg.webp');

      const created = await ResourceService.uploadResource(fd);
      alert('Document uploaded successfully!');
      setShowUploadModal(false);

      if (created) {
        setResources(prev => [
          {
            id: created.id || `res-${Date.now()}`,
            title: uploadForm.title || selectedFile.name,
            fileName: selectedFile.name,
            category: uploadForm.category,
            mimeType: selectedFile.type,
            sizeBytes: selectedFile.size,
            downloadCount: 0,
            price: Number(uploadForm.price) || 0,
            isPaid: (Number(uploadForm.price) || 0) > 0,
            allowDownload: true,
            createdAt: new Date().toISOString(),
            description: uploadForm.description,
            imageUrl: uploadForm.imageUrl || '/images/phonics-kids-bg.webp',
          },
          ...prev,
        ]);
      }
      loadData();
    } catch (err: any) {
      alert(err.message || 'Failed to upload document');
    } finally {
      setActionLoading(false);
    }
  };

  const handleOpenNoteModal = () => {
    setNoteForm({
      title: '',
      category: 'STUDY_NOTE',
      courseId: 'NONE',
      content: '',
      isPublic: true,
      price: 0,
      imageUrl: '/images/about.webp',
    });
    setShowNoteModal(true);
  };

  const handleNoteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteForm.title.trim() || !noteForm.content.trim()) {
      alert('Please provide both title and content for the note');
      return;
    }

    try {
      setActionLoading(true);
      const priceNum = Number(noteForm.price) || 0;
      const created = await ResourceService.createStudyNote({
        ...noteForm,
        price: priceNum,
        imageUrl: noteForm.imageUrl || '/images/about.webp',
      });
      alert('Study note published to dashboard!');
      setShowNoteModal(false);

      if (created) {
        setResources(prev => [
          {
            id: created.id || `note-${Date.now()}`,
            title: noteForm.title,
            fileName: `${noteForm.title.toLowerCase().replace(/[^a-z0-9]+/g, '_')}_notes.txt`,
            category: noteForm.category,
            mimeType: 'text/plain',
            sizeBytes: noteForm.content.length,
            downloadCount: 0,
            price: priceNum,
            isPaid: priceNum > 0,
            allowDownload: true,
            createdAt: new Date().toISOString(),
            description: noteForm.content.slice(0, 120) + '...',
            imageUrl: noteForm.imageUrl || '/images/about.webp',
          },
          ...prev,
        ]);
      }
      loadData();
    } catch (err: any) {
      alert(err.message || 'Failed to create study note');
    } finally {
      setActionLoading(false);
    }
  };

  const handleOpenEditResource = (item: PublicResourceItem) => {
    setEditingResource({
      ...item,
      price: item.price || 0,
      imageUrl: item.imageUrl || '/images/phonics-kids-bg.webp',
      itemType: 'DOCUMENT',
      badge: item.badge || '',
      description: item.description || '',
    });
  };

  const handleSaveResourceEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingResource) return;

    try {
      setActionLoading(true);
      const priceNum = Number(editingResource.price) || 0;
      await ResourceService.updateResource(editingResource.id, {
        title: editingResource.title,
        category: editingResource.category,
        courseId: editingResource.courseId || undefined,
        allowDownload: editingResource.allowDownload,
        price: priceNum,
        imageUrl: editingResource.imageUrl,
        itemType: editingResource.itemType,
        badge: editingResource.badge,
        description: editingResource.description,
      }).catch(() => {});

      setResources(prev =>
        prev.map(r => (r.id === editingResource.id ? {
          ...editingResource,
          price: priceNum,
          isPaid: priceNum > 0,
          imageUrl: editingResource.imageUrl,
          itemType: editingResource.itemType,
          badge: editingResource.badge,
          description: editingResource.description,
        } : r))
      );
      alert(`"${editingResource.title}" updated successfully!`);
      setEditingResource(null);
    } catch (err: any) {
      alert(err.message || 'Failed to update resource');
    } finally {
      setActionLoading(false);
    }
  };

  const handleDeleteResource = async (id: string, title: string) => {
    if (!window.confirm(`Are you sure you want to delete "${title}"?`)) return;

    try {
      setActionLoading(true);
      await ResourceService.deleteResource(id).catch(() => {});
      setResources(prev => prev.filter(r => r.id !== id));
      alert(`Resource "${title}" deleted successfully.`);
    } catch (err: any) {
      alert(err.message || 'Failed to delete resource');
    } finally {
      setActionLoading(false);
    }
  };

  const handleCopyLink = (id: string) => {
    const url = `${window.location.origin}/#notes-${id}`;
    navigator.clipboard.writeText(url);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  // ---------------------------------------------------------------------------
  // FILTERING LOGIC
  // ---------------------------------------------------------------------------
  const filteredCourses = courses.filter(c => {
    const term = searchTerm.toLowerCase();
    const isAdult = c.audience === 'ADULTS' || c.targetAge?.toLowerCase().includes('adult') || c.level === 'ADULT_PHONICS' || c.level === 'ADULT_GRAMMAR' || (c.level as string) === 'MASTERCLASS';
    const matchesAudience = 
      courseAudienceFilter === 'ALL' ||
      (courseAudienceFilter === 'ADULTS' && isAdult) ||
      (courseAudienceFilter === 'KIDS' && !isAdult);

    const matchesSearch =
      c.title.toLowerCase().includes(term) ||
      c.id.toLowerCase().includes(term) ||
      (c.subtitle && c.subtitle.toLowerCase().includes(term)) ||
      (c.level && c.level.toLowerCase().includes(term)) ||
      (c.targetAge && c.targetAge.toLowerCase().includes(term));

    return matchesAudience && matchesSearch;
  });

  const freeResourcesCount = resources.filter(r => !r.isPaid && (r.price || 0) === 0).length;
  const paidResourcesCount = resources.filter(r => r.isPaid || (r.price || 0) > 0).length;

  const noteCount = resources.filter(r => isStudyNoteResource(r)).length;
  const documentCount = resources.filter(r => !isStudyNoteResource(r)).length;

  const filteredResources = resources.filter(r => {
    const isNote = isStudyNoteResource(r);

    if (activeTab === 'NOTES' && !isNote) return false;
    if (activeTab === 'DOCUMENTS' && isNote) return false;

    const matchesCategory = categoryFilter === 'ALL' || r.category === categoryFilter;
    const isPaidItem = !!r.isPaid || (r.price || 0) > 0;
    const matchesType = resourceTypeFilter === 'ALL' || (resourceTypeFilter === 'PAID' ? isPaidItem : !isPaidItem);
    const term = searchTerm.toLowerCase();
    const matchesSearch =
      r.title.toLowerCase().includes(term) ||
      r.fileName.toLowerCase().includes(term) ||
      (r.description && r.description.toLowerCase().includes(term));
    return matchesCategory && matchesType && matchesSearch;
  });

  const totalDownloads = resources.reduce((acc, r) => acc + (r.downloadCount || 0), 0);

  return (
    <div className="space-y-6 pb-12">
      {/* Top Banner Header */}
      <div className="bg-brand-navy text-white rounded-3xl p-6 sm:p-8 shadow-xl relative overflow-hidden">
        <div className="absolute right-0 top-0 translate-x-10 -translate-y-10 w-72 h-72 bg-brand-yellow/10 rounded-full blur-3xl pointer-events-none" />
        
        <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-6 relative z-10">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-2 bg-brand-yellow/20 border border-brand-yellow/40 text-brand-yellow text-xs font-black px-3.5 py-1.5 rounded-full uppercase tracking-wider">
              <BookOpen className="w-3.5 h-3.5" /> Content, Course &amp; Product Hub
            </div>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white">
              {isTeacher ? 'Teacher Documents & Notes Hub' : 'Documents, Notes & Course Management'}
            </h1>
            <p className="text-slate-300 text-xs sm:text-sm leading-relaxed">
              {isTeacher
                ? 'Review official phonics worksheets, documents, and notes in the secure web reader and distribute to selective students or groups.'
                : 'Create, update, upload, and price downloadable worksheets, phonics study notes, and courses. Changes reflect immediately on the visitor platform.'}
            </p>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center gap-3">
            {isTeacher ? (
              <div className="flex items-center gap-2">
                <span className="px-3.5 py-2 rounded-xl bg-amber-400/20 text-amber-300 border border-amber-400/30 text-xs font-bold flex items-center gap-2 backdrop-blur-xs">
                  <Lock className="w-4 h-4 text-amber-300" /> Web-View Only Mode Active • Downloads Restricted for Teachers
                </span>
              </div>
            ) : (
              <>
                <Button
                  onClick={handleOpenUpload}
                  className="bg-brand-yellow hover:bg-yellow-400 text-brand-navy font-black text-xs rounded-xl shadow-lg flex items-center gap-1.5 h-10 px-4"
                >
                  <Upload className="w-4 h-4" /> Upload Document
                </Button>
                <Button
                  onClick={handleOpenAddCourse}
                  className="bg-emerald-500 hover:bg-emerald-600 text-white font-black text-xs rounded-xl shadow-lg flex items-center gap-1.5 h-10 px-4"
                >
                  <Plus className="w-4 h-4" /> Add Course
                </Button>
                <Button
                  onClick={handleOpenNoteModal}
                  className="bg-white/10 hover:bg-white/20 border border-white/20 text-white font-bold text-xs rounded-xl flex items-center gap-1.5 h-10 px-4"
                >
                  <FileText className="w-4 h-4 text-brand-yellow" /> Create Note
                </Button>
                <a
                  href="/products"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="bg-brand-blue/80 hover:bg-brand-blue text-white font-bold text-xs rounded-xl flex items-center gap-1.5 h-10 px-4 transition-all"
                >
                  <ShoppingBag className="w-4 h-4" /> Live Platform
                </a>
              </>
            )}
          </div>
        </div>

        {/* Live Counters */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-8 pt-6 border-t border-white/10 text-white">
          <div className="bg-white/5 border border-white/10 rounded-2xl p-3.5">
            <p className="text-[11px] font-bold text-slate-300">Total Courses</p>
            <p className="text-xl font-black text-white mt-1">{courses.length}</p>
          </div>
          <div className="bg-white/5 border border-white/10 rounded-2xl p-3.5">
            <p className="text-[11px] font-bold text-slate-300">Documents / Worksheets</p>
            <p className="text-xl font-black text-brand-yellow mt-1">{documentCount}</p>
          </div>
          <div className="bg-white/5 border border-white/10 rounded-2xl p-3.5">
            <p className="text-[11px] font-bold text-slate-300">Study Notes &amp; Guides</p>
            <p className="text-xl font-black text-emerald-400 mt-1">{noteCount}</p>
          </div>
          <div className="bg-white/5 border border-white/10 rounded-2xl p-3.5">
            <p className="text-[11px] font-bold text-slate-300">{isTeacher ? 'Sent to Students' : 'Downloads & Orders'}</p>
            <p className="text-xl font-black text-sky-400 mt-1">{isTeacher ? distributions.length : totalDownloads}</p>
          </div>
        </div>
      </div>

      {/* Main Tabs Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-3">
        <div className="flex flex-wrap gap-2">
          {[
            { id: 'ALL', label: 'All Items', count: courses.length + resources.length },
            { id: 'DOCUMENTS', label: 'Worksheets & Documents', count: documentCount },
            { id: 'NOTES', label: 'Study Notes & Guides', count: noteCount },
            { id: 'DISTRIBUTIONS', label: 'Sent to Students', count: distributions.length },
            { id: 'COURSES', label: 'Courses & Programs', count: courses.length },
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => { setActiveTab(tab.id as any); setSearchTerm(''); }}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-bold text-xs transition-all cursor-pointer ${
                activeTab === tab.id
                  ? 'bg-brand-navy text-white shadow-md'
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

        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant="outline"
            onClick={loadData}
            className="rounded-xl text-xs font-bold gap-1.5 text-slate-600"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
          </Button>
        </div>
      </div>

      {/* Search & Filter Bar */}
      <Card className="border border-slate-200 p-4 bg-white shadow-sm">
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="relative w-full sm:w-80">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search by title, code, keyword..."
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-200 bg-slate-50/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-blue"
            />
          </div>

          {(activeTab === 'ALL' || activeTab === 'DOCUMENTS' || activeTab === 'NOTES') && (
            <div className="flex flex-wrap items-center gap-2.5 w-full sm:w-auto">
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
                  className={`px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    resourceTypeFilter === 'FREE'
                      ? 'bg-emerald-600 text-white shadow-xs'
                      : 'text-slate-600 hover:text-emerald-700'
                  }`}
                >
                  Free ({freeResourcesCount})
                </button>
                <button
                  type="button"
                  onClick={() => setResourceTypeFilter('PAID')}
                  className={`px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    resourceTypeFilter === 'PAID'
                      ? 'bg-amber-600 text-white shadow-xs'
                      : 'text-slate-600 hover:text-amber-700'
                  }`}
                >
                  Paid ({paidResourcesCount})
                </button>
              </div>

              <div className="flex items-center gap-1.5">
                <span className="text-xs font-bold text-slate-500">Category:</span>
                <select
                  value={categoryFilter}
                  onChange={e => setCategoryFilter(e.target.value)}
                  className="text-xs border rounded-xl p-2 bg-white font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-brand-blue cursor-pointer"
                >
                  <option value="ALL">All Categories</option>
                  <option value="PHONICS_CHART">Phonics Sound Charts</option>
                  <option value="WORKSHEET">Worksheets</option>
                  <option value="FLASHCARD">Flashcards</option>
                  <option value="STUDY_NOTE">Study Notes</option>
                  <option value="SYLLABUS">Syllabi &amp; Curriculum</option>
                </select>
              </div>
            </div>
          )}
        </div>
      </Card>

      {/* SECTION 1: COURSES */}
      {(activeTab === 'ALL' || activeTab === 'COURSES') && (
        <Card className="border border-slate-200 overflow-hidden">
          <Card.Header className="bg-slate-50/80 p-4 border-b border-slate-100 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
            <div>
              <h2 className="text-sm font-black text-slate-800 flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-brand-navy" /> Active Courses &amp; Curriculums ({filteredCourses.length})
              </h2>
              <p className="text-[11px] text-slate-500">Edit course syllabus, fee, age requirements or add new programs for kids &amp; adults</p>
            </div>
            <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto justify-between sm:justify-end">
              <div className="flex bg-slate-200/70 p-1 rounded-xl text-[11px] font-bold">
                <button
                  type="button"
                  onClick={() => setCourseAudienceFilter('ALL')}
                  className={`px-3 py-1 rounded-lg transition-all cursor-pointer ${
                    courseAudienceFilter === 'ALL' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  All ({courses.length})
                </button>
                <button
                  type="button"
                  onClick={() => setCourseAudienceFilter('KIDS')}
                  className={`px-3 py-1 rounded-lg transition-all cursor-pointer ${
                    courseAudienceFilter === 'KIDS' ? 'bg-white text-brand-blue shadow-xs' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Kids ({courses.filter(c => c.audience !== 'ADULTS' && !c.targetAge?.toLowerCase().includes('adult') && c.level !== 'ADULT_PHONICS' && c.level !== 'ADULT_GRAMMAR' && (c.level as string) !== 'MASTERCLASS').length})
                </button>
                <button
                  type="button"
                  onClick={() => setCourseAudienceFilter('ADULTS')}
                  className={`px-3 py-1 rounded-lg transition-all cursor-pointer ${
                    courseAudienceFilter === 'ADULTS' ? 'bg-white text-emerald-700 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Adults ({courses.filter(c => c.audience === 'ADULTS' || c.targetAge?.toLowerCase().includes('adult') || c.level === 'ADULT_PHONICS' || c.level === 'ADULT_GRAMMAR' || (c.level as string) === 'MASTERCLASS').length})
                </button>
              </div>
              {!isTeacher && (
                <Button
                  size="sm"
                  onClick={handleOpenAddCourse}
                  className="bg-brand-navy hover:bg-slate-800 text-white font-bold text-xs rounded-xl gap-1.5 shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" /> New Course
                </Button>
              )}
            </div>
          </Card.Header>

          <Card.Content className="p-0 overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-slate-50 border-b border-slate-100 text-slate-500 uppercase font-bold text-[10px]">
                <tr>
                  <th className="p-4">Course Details</th>
                  <th className="p-4">Level</th>
                  <th className="p-4">Target Age</th>
                  <th className="p-4">Duration &amp; Schedule</th>
                  <th className="p-4">Course Fee</th>
                  <th className="p-4">Syllabus Topics</th>
                  <th className="p-4 text-right">{!isTeacher ? 'Actions (Edit / Delete)' : 'Curriculum Status'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredCourses.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="p-8 text-center text-slate-400 font-medium">
                      No courses found matching your query.
                    </td>
                  </tr>
                ) : (
                  filteredCourses.map(course => (
                    <tr key={course.id} className="hover:bg-slate-50/60 transition-colors">
                      <td className="p-4">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-xl bg-brand-navy/10 text-brand-navy flex items-center justify-center font-black text-sm shrink-0">
                            {course.title.charAt(0)}
                          </div>
                          <div>
                            <p className="font-extrabold text-slate-900">{course.title}</p>
                            <p className="text-slate-400 text-[11px]">{course.subtitle || course.id}</p>
                          </div>
                        </div>
                      </td>
                      <td className="p-4">
                        <span className={`px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider ${
                          course.level === 'LEVEL_1' || (course.level as string) === 'BEGINNER'
                            ? 'bg-blue-100 text-blue-800'
                            : course.level === 'LEVEL_2' || (course.level as string) === 'INTERMEDIATE'
                            ? 'bg-purple-100 text-purple-800'
                            : course.level === 'GRAMMAR'
                            ? 'bg-amber-100 text-amber-800'
                            : course.level === 'ADULT_PHONICS' || (course.level as string) === 'MASTERCLASS'
                            ? 'bg-emerald-100 text-emerald-800'
                            : course.level === 'ADULT_GRAMMAR'
                            ? 'bg-teal-100 text-teal-800'
                            : 'bg-emerald-100 text-emerald-800'
                        }`}>
                          {course.level === 'ADULT_PHONICS' ? 'ADULT PHONICS' : course.level === 'ADULT_GRAMMAR' ? 'ADULT GRAMMAR' : course.level}
                        </span>
                      </td>
                      <td className="p-4 text-slate-700 font-bold">{course.targetAge}</td>
                      <td className="p-4">
                        <p className="text-slate-900 font-bold">{course.duration}</p>
                        <p className="text-slate-400 text-[11px]">{course.weeklySchedule}</p>
                      </td>
                      <td className="p-4">
                        <span className="font-black text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-lg border border-emerald-200">
                          {course.fee}
                        </span>
                      </td>
                      <td className="p-4">
                        <div className="flex flex-wrap gap-1 max-w-xs">
                          {course.topics?.slice(0, 3).map((topic, i) => (
                            <span key={i} className="text-[10px] bg-slate-100 text-slate-600 px-2 py-0.5 rounded-md font-medium">
                              {topic}
                            </span>
                          ))}
                          {course.topics && course.topics.length > 3 && (
                            <span className="text-[10px] bg-brand-yellow/30 text-brand-navy px-1.5 py-0.5 rounded-md font-bold">
                              +{course.topics.length - 3} more
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="p-4 text-right">
                        {!isTeacher ? (
                          <div className="flex items-center justify-end gap-1.5 flex-wrap">
                            <button
                              onClick={() => handleOpenEditCourse(course)}
                              className="px-2.5 py-1.5 rounded-xl bg-blue-50 text-blue-700 hover:bg-brand-blue hover:text-white font-bold text-xs transition-all cursor-pointer inline-flex items-center gap-1 border border-blue-200 shadow-xs"
                              title="Edit Course Details"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                              <span>Edit</span>
                            </button>
                            <button
                              onClick={() => handleDeleteCourse(course.id, course.title)}
                              className="px-2.5 py-1.5 rounded-xl bg-rose-50 text-rose-700 hover:bg-rose-600 hover:text-white font-bold text-xs transition-all cursor-pointer inline-flex items-center gap-1 border border-rose-200 shadow-xs"
                              title="Delete Course"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>Delete</span>
                            </button>
                          </div>
                        ) : (
                          <span className="text-[11px] font-bold text-slate-500 bg-slate-100 px-2.5 py-1 rounded-lg">
                            Active Curriculum
                          </span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </Card.Content>
        </Card>
      )}

      {/* SECTION 2: DOCUMENTS & NOTES */}
      {(activeTab === 'ALL' || activeTab === 'DOCUMENTS' || activeTab === 'NOTES') && (
        <Card className="border border-slate-200 overflow-hidden">
          <Card.Header className="bg-slate-50/80 p-4 border-b border-slate-100 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
            <div>
              <h2 className="text-sm font-black text-slate-800 flex items-center gap-2">
                <FolderOpen className="w-4 h-4 text-brand-yellow" /> Documents &amp; Study Notes ({filteredResources.length})
              </h2>
              <p className="text-[11px] text-slate-500">Manage uploaded worksheets, study guides, update images, edit prices, or adjust categories</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {!isTeacher ? (
                <>
                  <Button
                    size="sm"
                    onClick={handleOpenUpload}
                    className="bg-brand-yellow hover:bg-yellow-400 text-brand-navy font-black text-xs rounded-xl gap-1.5"
                  >
                    <Upload className="w-3.5 h-3.5" /> Upload File
                  </Button>
                  <Button
                    size="sm"
                    onClick={handleOpenNoteModal}
                    variant="outline"
                    className="text-xs font-bold rounded-xl gap-1.5"
                  >
                    <FileText className="w-3.5 h-3.5 text-brand-blue" /> Create Note
                  </Button>
                </>
              ) : (
                <span className="px-3 py-1.5 rounded-xl bg-slate-100 text-slate-700 border border-slate-200 text-xs font-bold flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5 text-amber-600" /> Web View Only • Downloads Disabled
                </span>
              )}
            </div>
          </Card.Header>

          <Card.Content className="p-0 overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-slate-50 border-b border-slate-100 text-slate-500 uppercase font-bold text-[10px]">
                <tr>
                  <th className="p-4">Item Details &amp; Image</th>
                  <th className="p-4">Category</th>
                  <th className="p-4">Price / Amount</th>
                  <th className="p-4">Format &amp; Access</th>
                  <th className="p-4">Target Program</th>
                  {!isTeacher && <th className="p-4">Downloads / Orders</th>}
                  {!isTeacher && <th className="p-4">Direct Link</th>}
                  <th className="p-4 text-right">{isTeacher ? 'Document Actions (Web View / Send)' : 'Actions (Edit / Delete)'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredResources.length === 0 ? (
                  <tr>
                    <td colSpan={isTeacher ? 6 : 8} className="p-8 text-center text-slate-400 font-medium">
                      No documents, products, or notes found matching the selected filter.
                    </td>
                  </tr>
                ) : (
                  filteredResources.map(res => (
                    <tr key={res.id} className="hover:bg-slate-50/60 transition-colors">
                      <td className="p-4">
                        <div className="flex items-center gap-3">
                          {res.imageUrl ? (
                            <img
                              src={res.imageUrl}
                              alt={res.title}
                              className="w-11 h-11 rounded-xl object-cover border border-slate-200 shrink-0 shadow-xs"
                            />
                          ) : (
                            <div className="w-11 h-11 rounded-xl bg-brand-yellow/20 text-brand-navy flex items-center justify-center font-black shrink-0">
                              {isStudyNoteResource(res) ? (
                                <FileText className="w-5 h-5 text-brand-blue" />
                              ) : (
                                <BookOpen className="w-5 h-5 text-amber-700" />
                              )}
                            </div>
                          )}
                          <div>
                            <div className="flex items-center gap-1.5 mb-1">
                              <span className={`text-[9px] font-black px-1.5 py-0.5 rounded uppercase tracking-wider ${
                                isStudyNoteResource(res) ? 'bg-purple-100 text-purple-800' : 'bg-blue-100 text-blue-800'
                              }`}>
                                {isStudyNoteResource(res) ? 'Study Note' : 'Digital Document'}
                              </span>
                              {res.badge && (
                                <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800">
                                  {res.badge}
                                </span>
                              )}
                            </div>
                            <p className="font-extrabold text-slate-900 leading-snug">{res.title}</p>
                            <p className="text-slate-400 text-[11px] font-mono truncate max-w-xs">{res.fileName}</p>
                          </div>
                        </div>
                      </td>
                      <td className="p-4">
                        <span className="px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider bg-slate-100 text-slate-700">
                          {res.category.replace('_', ' ')}
                        </span>
                      </td>
                      <td className="p-4">
                        {res.price && res.price > 0 ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-black bg-amber-50 text-amber-800 border border-amber-200">
                            ₹{res.price}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-black uppercase tracking-wider bg-emerald-50 text-emerald-700 border border-emerald-200">
                            FREE
                          </span>
                        )}
                      </td>
                      <td className="p-4">
                        <div>
                          <span className="text-slate-900 font-bold uppercase text-[11px]">
                            {res.mimeType?.includes('pdf') ? 'PDF Document' : res.mimeType?.includes('text') ? 'Text Guide' : 'Document'}
                          </span>
                          <p className="text-slate-400 text-[10px]">
                            {res.sizeBytes > 1024 * 1024
                              ? `${(res.sizeBytes / (1024 * 1024)).toFixed(1)} MB`
                              : `${Math.round(res.sizeBytes / 1024)} KB`}
                          </p>
                        </div>
                      </td>
                      <td className="p-4 text-slate-700 font-medium">
                        {res.courseTitle || 'All Phonics Courses (Universal)'}
                      </td>
                      {!isTeacher && (
                        <td className="p-4">
                          <span className="font-bold text-sky-700 bg-sky-50 px-2 py-0.5 rounded-md border border-sky-200">
                            {res.downloadCount || 0} downloads
                          </span>
                        </td>
                      )}
                      {!isTeacher && (
                        <td className="p-4">
                          <button
                            onClick={() => handleCopyLink(res.id)}
                            className="text-[11px] font-bold text-brand-blue hover:text-brand-navy flex items-center gap-1 cursor-pointer"
                          >
                            {copiedId === res.id ? (
                              <>
                                <Check className="w-3.5 h-3.5 text-emerald-600" /> Copied
                              </>
                            ) : (
                              <>
                                <ExternalLink className="w-3.5 h-3.5" /> Copy Link
                              </>
                            )}
                          </button>
                        </td>
                      )}
                      <td className="p-4 text-right">
                        <div className="flex items-center justify-end gap-1.5 flex-wrap">
                          {/* Secure In-Browser View Button for all */}
                          <button
                            type="button"
                            onClick={() =>
                              setViewerDoc({
                                id: res.id,
                                title: res.title,
                                category: res.category,
                                mimeType: res.mimeType,
                                viewUrl: `/api/files/documents/view/${res.id}`,
                                description: res.description,
                                content: res.description,
                              })
                            }
                            className="px-2.5 py-1.5 rounded-xl bg-purple-50 text-purple-700 hover:bg-purple-600 hover:text-white font-bold text-xs transition-all cursor-pointer inline-flex items-center gap-1 border border-purple-200 shadow-xs"
                            title="View Document Securely in Web (No Download)"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>View in Web</span>
                          </button>

                          {/* Send / Assign to Students Button (Teachers & Admins) */}
                          <button
                            type="button"
                            onClick={() =>
                              setSendDocTarget({
                                id: res.id,
                                title: res.title,
                                category: res.category,
                                courseTitle: res.courseTitle,
                                courseId: res.courseId,
                              })
                            }
                            className="px-2.5 py-1.5 rounded-xl bg-brand-navy hover:bg-brand-navy/90 text-white font-bold text-xs transition-all cursor-pointer inline-flex items-center gap-1 shadow-xs"
                            title="Send or Assign Document to Selective Students or Groups"
                          >
                            <Send className="w-3.5 h-3.5 text-brand-yellow" />
                            <span>Send to Students</span>
                          </button>

                          {/* Download Button ONLY for Admins - STRICTLY HIDDEN for Teachers and Students */}
                          {!isTeacher && (
                            <button
                              type="button"
                              onClick={() => {
                                void ResourceService.downloadPublicResource(res.id, undefined, res.fileName)
                                  .catch((error: unknown) => alert(error instanceof Error ? error.message : 'Resource download failed.'));
                              }}
                              className="px-2.5 py-1.5 rounded-xl bg-emerald-50 text-emerald-700 hover:bg-emerald-600 hover:text-white font-bold text-xs transition-all cursor-pointer inline-flex items-center gap-1 border border-emerald-200 shadow-xs"
                              title="Download Asset (Admin Only)"
                            >
                              <Download className="w-3.5 h-3.5" />
                              <span>Download</span>
                            </button>
                          )}

                          {isTeacher && (
                            <span
                              className="px-2 py-1 rounded-lg text-[10px] font-bold text-amber-700 bg-amber-50 border border-amber-200 inline-flex items-center gap-1"
                              title="Document is view-only in browser"
                            >
                              <Lock className="w-3 h-3 text-amber-600" /> Web View Only
                            </span>
                          )}

                          {isAdmin && (
                            <>
                              <button
                                onClick={() => handleOpenEditResource(res)}
                                className="px-2.5 py-1.5 rounded-xl bg-blue-50 text-blue-700 hover:bg-brand-blue hover:text-white font-bold text-xs transition-all cursor-pointer inline-flex items-center gap-1 border border-blue-200 shadow-xs"
                                title="Edit Resource Details, Image & Price"
                              >
                                <Edit2 className="w-3.5 h-3.5" />
                                <span>Edit</span>
                              </button>
                              <button
                                onClick={() => handleDeleteResource(res.id, res.title)}
                                className="px-2.5 py-1.5 rounded-xl bg-rose-50 text-rose-700 hover:bg-rose-600 hover:text-white font-bold text-xs transition-all cursor-pointer inline-flex items-center gap-1 border border-rose-200 shadow-xs"
                                title="Delete Resource"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                <span>Delete</span>
                              </button>
                            </>
                          )}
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

      {/* SECTION 3: SENT TO STUDENTS (DISTRIBUTIONS) */}
      {activeTab === 'DISTRIBUTIONS' && (
        <Card className="border border-slate-200 overflow-hidden shadow-sm">
          <Card.Header className="bg-slate-50/80 p-4 border-b border-slate-100 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
            <div>
              <h2 className="text-sm font-black text-slate-800 flex items-center gap-2">
                <Send className="w-4 h-4 text-brand-navy" /> Document Distributions ({distributions.length})
              </h2>
              <p className="text-[11px] text-slate-500">
                Documents sent by teachers and admins to selective students or course groups for in-browser study
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Button
                size="sm"
                variant="outline"
                onClick={fetchDistributions}
                className="rounded-xl text-xs font-bold gap-1.5 text-slate-600"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${distributionsLoading ? 'animate-spin' : ''}`} /> Refresh
              </Button>
            </div>
          </Card.Header>

          <Card.Content className="p-0 overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-slate-50 border-b border-slate-100 text-slate-500 uppercase font-bold text-[10px]">
                <tr>
                  <th className="p-4">Document Title</th>
                  <th className="p-4">Sent By</th>
                  <th className="p-4">Target Audience</th>
                  <th className="p-4">Teacher Instructions / Notes</th>
                  <th className="p-4">Date Sent</th>
                  <th className="p-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {distributions.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="p-8 text-center text-slate-400 font-medium">
                      {distributionsLoading ? 'Loading distributions...' : 'No documents have been sent to students yet. Go to "Worksheets & Documents" and click "Send to Students".'}
                    </td>
                  </tr>
                ) : (
                  distributions.map((dist: any) => (
                    <tr key={dist.id} className="hover:bg-slate-50/60 transition-colors">
                      <td className="p-4">
                        <div className="flex items-center gap-2.5">
                          <div className="w-8 h-8 rounded-lg bg-indigo-50 border border-indigo-200 text-indigo-700 flex items-center justify-center font-bold text-xs shrink-0">
                            <FileText className="w-4 h-4" />
                          </div>
                          <div>
                            <p className="font-bold text-slate-800">{dist.documentTitle}</p>
                            <span className="text-[10px] text-slate-400">ID: {dist.id?.slice(0, 8)}</span>
                          </div>
                        </div>
                      </td>
                      <td className="p-4 font-bold text-slate-700">
                        {dist.teacherName || 'Academy Teacher'}
                      </td>
                      <td className="p-4">
                        {dist.targetType === 'ALL' && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-purple-50 text-purple-700 border border-purple-200">
                            <UserCheck className="w-3 h-3" /> All Enrolled Students
                          </span>
                        )}
                        {dist.targetType === 'COURSE_GROUP' && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-blue-50 text-blue-700 border border-blue-200">
                            <BookOpen className="w-3 h-3" /> {dist.courseTitle || 'Course Group'}
                          </span>
                        )}
                        {dist.targetType === 'INDIVIDUAL_STUDENTS' && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                            <UserCheck className="w-3 h-3" /> Selective ({Array.isArray(dist.studentIds) ? dist.studentIds.length : 1} Students)
                          </span>
                        )}
                      </td>
                      <td className="p-4 max-w-xs text-slate-600 text-xs">
                        {dist.notes || <span className="text-slate-400 italic">No notes provided</span>}
                      </td>
                      <td className="p-4 text-slate-500 text-[11px] whitespace-nowrap">
                        {dist.createdAt ? new Date(dist.createdAt).toLocaleDateString() : 'Recent'}
                      </td>
                      <td className="p-4 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              setViewerDoc({
                                id: dist.documentId,
                                title: dist.documentTitle,
                                category: 'WORKSHEET',
                                viewUrl: `/api/files/documents/view/${dist.documentId}`,
                                description: dist.notes,
                              })
                            }
                            className="px-2.5 py-1.5 rounded-xl bg-purple-50 text-purple-700 hover:bg-purple-600 hover:text-white font-bold text-xs transition-all cursor-pointer inline-flex items-center gap-1 border border-purple-200 shadow-xs"
                            title="View Document Securely in Web"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>View in Web</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRevokeDistribution(dist.id, dist.documentTitle)}
                            className="px-2.5 py-1.5 rounded-xl bg-rose-50 text-rose-700 hover:bg-rose-600 hover:text-white font-bold text-xs transition-all cursor-pointer inline-flex items-center gap-1 border border-rose-200 shadow-xs"
                            title="Revoke student access to this document"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Revoke</span>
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

      {/* ======================================================================= */}
      {/* MODAL 1: ADD / EDIT COURSE */}
      {/* ======================================================================= */}
      {showCourseModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-2xl overflow-hidden max-h-[90vh] flex flex-col">
            <div className="p-6 bg-brand-navy text-white flex justify-between items-center">
              <div>
                <h3 className="text-lg font-black">{editingCourse ? 'Edit Course Program' : 'Add New Phonics Course'}</h3>
                <p className="text-xs text-slate-300">Set course details, age groups, pricing and syllabus</p>
              </div>
              <button onClick={() => setShowCourseModal(false)} className="text-slate-400 hover:text-white text-xl font-bold cursor-pointer">
                &times;
              </button>
            </div>

            <form onSubmit={handleSaveCourse} className="p-6 overflow-y-auto space-y-4 flex-1">
              {/* Target Audience Switcher */}
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
                  Target Program Audience *
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => handleAudienceChange('KIDS')}
                    className={`p-3 rounded-2xl border-2 text-left flex items-center gap-3 transition-all cursor-pointer ${
                      courseForm.audience === 'KIDS'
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
                      courseForm.audience === 'ADULTS'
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
                  <label className="block text-xs font-bold text-slate-700 mb-1">Course Code / ID *</label>
                  <input
                    type="text"
                    required
                    disabled={!!editingCourse}
                    value={courseForm.code}
                    onChange={e => setCourseForm({ ...courseForm, code: e.target.value.toUpperCase() })}
                    className="w-full p-2.5 text-xs rounded-xl border border-slate-200 bg-slate-50 font-bold focus:outline-none focus:ring-2 focus:ring-brand-blue"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Level Category *</label>
                  <select
                    value={courseForm.level}
                    onChange={e => setCourseForm({ ...courseForm, level: e.target.value })}
                    className="w-full p-2.5 text-xs rounded-xl border border-slate-200 bg-white font-bold focus:outline-none focus:ring-2 focus:ring-brand-blue"
                  >
                    {courseForm.audience === 'ADULTS' ? (
                      <>
                        <option value="ADULT_PHONICS">Phonics Teacher Training (Adults - 10 Days)</option>
                        <option value="ADULT_GRAMMAR">Grammar for Adults (Parents &amp; Tutors - 8 Days)</option>
                        <option value="MASTERCLASS">Adult Certification Masterclass</option>
                      </>
                    ) : (
                      <>
                        <option value="BEGINNER">Level 1 - Phonics Foundation (Kids)</option>
                        <option value="INTERMEDIATE">Level 2 - Advanced Phonics (Kids)</option>
                        <option value="GRAMMAR">Grammar for Kids (Ages 6-17)</option>
                      </>
                    )}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Course Title *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Level 1: Phonics Foundation (Age 4-6)"
                  value={courseForm.title}
                  onChange={e => setCourseForm({ ...courseForm, title: e.target.value })}
                  className="w-full p-2.5 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-brand-blue"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Course Subtitle / Tagline</label>
                <input
                  type="text"
                  placeholder="e.g. 42 Sounds, Blending & Confidence in 90 Days"
                  value={courseForm.subtitle || ''}
                  onChange={e => setCourseForm({ ...courseForm, subtitle: e.target.value })}
                  className="w-full p-2.5 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-brand-blue"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Course Fee (₹) *</label>
                  <input
                    type="number"
                    required
                    min={0}
                    value={courseForm.fee}
                    onChange={e => setCourseForm({ ...courseForm, fee: Number(e.target.value) })}
                    className="w-full p-2.5 text-xs rounded-xl border border-slate-200 font-bold text-emerald-700 focus:outline-none focus:ring-2 focus:ring-brand-blue"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Target Age Group</label>
                  <input
                    type="text"
                    value={courseForm.targetAge || ''}
                    onChange={e => setCourseForm({ ...courseForm, targetAge: e.target.value })}
                    className="w-full p-2.5 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-brand-blue"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Duration</label>
                  <input
                    type="text"
                    value={courseForm.duration || ''}
                    onChange={e => setCourseForm({ ...courseForm, duration: e.target.value })}
                    className="w-full p-2.5 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-brand-blue"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Syllabus Topics (comma-separated)</label>
                <textarea
                  rows={3}
                  value={courseTopicsInput}
                  onChange={e => setCourseTopicsInput(e.target.value)}
                  placeholder="e.g. 42 Sounds, Blending CVC Words, Tricky Words, Diagraphs, Story Reading"
                  className="w-full p-2.5 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-brand-blue"
                />
              </div>

              <div className="pt-4 flex justify-end gap-3 border-t border-slate-100">
                <Button type="button" variant="outline" onClick={() => setShowCourseModal(false)} className="rounded-xl text-xs font-bold">
                  Cancel
                </Button>
                <Button type="submit" disabled={actionLoading} className="bg-brand-navy hover:bg-slate-800 text-white rounded-xl text-xs font-black shadow-md">
                  {actionLoading ? 'Saving...' : editingCourse ? 'Update Course' : 'Create Course'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ======================================================================= */}
      {/* MODAL 2: UPLOAD DOCUMENT / FILE */}
      {/* ======================================================================= */}
      {showUploadModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-lg overflow-hidden max-h-[92vh] flex flex-col">
            <div className="p-5 bg-brand-yellow text-brand-navy flex justify-between items-center shrink-0">
              <div>
                <h3 className="text-lg font-black">Upload Phonics Document / File</h3>
                <p className="text-xs text-brand-navy/80 font-semibold">Make practice sheets and guides available for public download</p>
              </div>
              <button onClick={() => setShowUploadModal(false)} className="text-brand-navy/60 hover:text-brand-navy text-xl font-bold cursor-pointer">
                &times;
              </button>
            </div>

            <form onSubmit={handleUploadSubmit} className="flex flex-col flex-1 overflow-hidden">
              <div className="p-6 space-y-4 overflow-y-auto flex-1">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Select File (PDF, Images, DOC, MP3) *</label>
                  <input
                    type="file"
                    required
                    onChange={e => {
                      const f = e.target.files?.[0] || null;
                      setSelectedFile(f);
                      if (f && !uploadForm.title) {
                        setUploadForm({ ...uploadForm, title: f.name.replace(/\.[^/.]+$/, '').replace(/[_-]/g, ' ') });
                      }
                    }}
                    className="w-full p-2.5 text-xs rounded-xl border border-dashed border-slate-300 bg-slate-50 focus:outline-none cursor-pointer"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Display Title *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Group 1-7 Phonics Sound Blending Practice Sheet"
                    value={uploadForm.title}
                    onChange={e => setUploadForm({ ...uploadForm, title: e.target.value })}
                    className="w-full p-2.5 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-brand-yellow"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Resource Category *</label>
                    <select
                      value={uploadForm.category}
                      onChange={e => setUploadForm({ ...uploadForm, category: e.target.value })}
                      className="w-full p-2.5 text-xs rounded-xl border border-slate-200 bg-white font-medium"
                    >
                      <option value="WORKSHEET">Practice Worksheet</option>
                      <option value="STUDY_NOTE">Study Notes &amp; Guides</option>
                      <option value="PHONICS_CHART">Phonics Sound Chart</option>
                      <option value="FLASHCARD">Flashcard Printable</option>
                      <option value="SYLLABUS">Syllabus &amp; Curriculum</option>
                      <option value="OTHER">General Material</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Associate with Course</label>
                    <select
                      value={uploadForm.courseId}
                      onChange={e => setUploadForm({ ...uploadForm, courseId: e.target.value })}
                      className="w-full p-2.5 text-xs rounded-xl border border-slate-200 bg-white font-medium"
                    >
                      <option value="NONE">Universal (All Courses)</option>
                      {courses.map(c => (
                        <option key={c.id} value={c.id}>{c.title}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Description / Parent Notes</label>
                  <textarea
                    rows={2}
                    placeholder="Optional notes for parents on how to use this sheet"
                    value={uploadForm.description}
                    onChange={e => setUploadForm({ ...uploadForm, description: e.target.value })}
                    className="w-full p-2.5 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-brand-yellow"
                  />
                </div>

                {/* Document Cover Image Picker */}
                <DocumentImagePicker
                  value={uploadForm.imageUrl || ''}
                  onChange={url => setUploadForm({ ...uploadForm, imageUrl: url })}
                  label="Document Cover Image"
                />

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Price / Amount (₹ INR) *</label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 font-bold text-xs">₹</span>
                    <input
                      type="number"
                      min="0"
                      step="1"
                      placeholder="0 for Free, or enter amount (e.g. 99, 149)"
                      value={uploadForm.price}
                      onChange={e => setUploadForm({ ...uploadForm, price: Math.max(0, parseFloat(e.target.value) || 0) })}
                      className="w-full pl-8 pr-3 py-2.5 text-xs rounded-xl border border-slate-200 font-bold focus:outline-none focus:ring-2 focus:ring-brand-yellow"
                    />
                  </div>
                  <p className="text-[11px] text-slate-500 mt-1">
                    Set to <strong>0</strong> for Free download. Set an amount (e.g. ₹99) to require user payment before downloading.
                  </p>
                </div>

                <div className="flex items-center gap-2 pt-2">
                  <input
                    type="checkbox"
                    id="pub-check"
                    checked={uploadForm.isPublic}
                    onChange={e => setUploadForm({ ...uploadForm, isPublic: e.target.checked })}
                    className="w-4 h-4 rounded text-brand-yellow focus:ring-brand-yellow"
                  />
                  <label htmlFor="pub-check" className="text-xs font-bold text-slate-700 cursor-pointer">
                    Publish to Public Downloads Dashboard (No login needed)
                  </label>
                </div>

                <div className="p-3 bg-brand-light rounded-2xl border border-brand-navy/15 flex items-start gap-2.5">
                  <ShieldCheck className="w-4 h-4 text-brand-navy shrink-0 mt-0.5" />
                  <div className="text-[11px] text-brand-navy leading-relaxed">
                    <p className="font-bold">Web-Only Protection Active</p>
                    <p className="text-slate-600 text-[10px] mt-0.5">
                      Posted documents are strictly locked for in-browser web viewing. Teachers and assigned students can read and study the document, but cannot download the raw file.
                    </p>
                  </div>
                </div>
              </div>

              {/* Sticky Action Footer */}
              <div className="p-4 bg-slate-50 border-t border-slate-200 flex justify-end gap-3 shrink-0">
                <Button type="button" variant="outline" onClick={() => setShowUploadModal(false)} className="rounded-xl text-xs font-bold">
                  Cancel
                </Button>
                <Button type="submit" disabled={actionLoading} className="bg-brand-navy hover:bg-slate-800 text-white rounded-xl text-xs font-black shadow-md flex items-center gap-1.5 px-5 py-2.5 cursor-pointer">
                  <Upload className="w-4 h-4 text-brand-yellow" />
                  {actionLoading ? 'Uploading...' : 'Upload & Post Document'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ======================================================================= */}
      {/* MODAL 3: CREATE STUDY NOTE */}
      {/* ======================================================================= */}
      {showNoteModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-2xl overflow-hidden max-h-[90vh] flex flex-col">
            <div className="p-6 bg-brand-blue text-white flex justify-between items-center">
              <div>
                <h3 className="text-lg font-black">Create Phonics Study Note / Guide</h3>
                <p className="text-xs text-white/80">Compose study notes and guidelines that users can read and download</p>
              </div>
              <button onClick={() => setShowNoteModal(false)} className="text-white/60 hover:text-white text-xl font-bold cursor-pointer">
                &times;
              </button>
            </div>

            <form onSubmit={handleNoteSubmit} className="p-6 overflow-y-auto space-y-4 flex-1">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Note Title *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Magic 'e' & Long Vowel Spelling Rules Guide"
                  value={noteForm.title}
                  onChange={e => setNoteForm({ ...noteForm, title: e.target.value })}
                  className="w-full p-2.5 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-brand-blue"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Associate with Course</label>
                <select
                  value={noteForm.courseId}
                  onChange={e => setNoteForm({ ...noteForm, courseId: e.target.value })}
                  className="w-full p-2.5 text-xs rounded-xl border border-slate-200 bg-white font-medium"
                >
                  <option value="NONE">Universal (All Courses)</option>
                  {courses.map(c => (
                    <option key={c.id} value={c.id}>{c.title}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Price / Amount (₹ INR) *</label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 font-bold text-xs">₹</span>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    placeholder="0 for Free, or enter amount (e.g. 49, 99)"
                    value={noteForm.price}
                    onChange={e => setNoteForm({ ...noteForm, price: Math.max(0, parseFloat(e.target.value) || 0) })}
                    className="w-full pl-8 pr-3 py-2.5 text-xs rounded-xl border border-slate-200 font-bold focus:outline-none focus:ring-2 focus:ring-brand-blue"
                  />
                </div>
                <p className="text-[11px] text-slate-500 mt-1">
                  Set to <strong>0</strong> for Free study note. Set an amount to charge learners before download.
                </p>
              </div>

              {/* Study Note Cover Image Picker */}
              <DocumentImagePicker
                value={noteForm.imageUrl || ''}
                onChange={url => setNoteForm({ ...noteForm, imageUrl: url })}
                label="Study Note Cover Image"
              />

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Note Content (Text / Markdown) *</label>
                <textarea
                  rows={8}
                  required
                  placeholder="Write clear explanation, rules, examples, and practice tips..."
                  value={noteForm.content}
                  onChange={e => setNoteForm({ ...noteForm, content: e.target.value })}
                  className="w-full p-3 text-xs rounded-xl border border-slate-200 font-mono focus:outline-none focus:ring-2 focus:ring-brand-blue"
                />
              </div>

              <div className="pt-4 flex justify-end gap-3 border-t border-slate-100">
                <Button type="button" variant="outline" onClick={() => setShowNoteModal(false)} className="rounded-xl text-xs font-bold">
                  Cancel
                </Button>
                <Button type="submit" disabled={actionLoading} className="bg-brand-blue hover:bg-blue-600 text-white rounded-xl text-xs font-black shadow-md">
                  {actionLoading ? 'Publishing...' : 'Publish Study Note'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ======================================================================= */}
      {/* MODAL 4: EDIT RESOURCE & PRODUCT METADATA */}
      {/* ======================================================================= */}
      {editingResource && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-lg overflow-hidden max-h-[90vh] flex flex-col">
            <div className="p-5 bg-brand-navy text-white flex justify-between items-center">
              <div>
                <h3 className="text-base font-black flex items-center gap-2">
                  <Edit2 className="w-4 h-4 text-brand-yellow" /> Edit Document Details
                </h3>
                <p className="text-[11px] text-slate-300">Update image, price, title, and access format</p>
              </div>
              <button onClick={() => setEditingResource(null)} className="text-slate-400 hover:text-white text-xl font-bold cursor-pointer">
                &times;
              </button>
            </div>

            <form onSubmit={handleSaveResourceEdit} className="p-5 space-y-4 overflow-y-auto flex-1 text-xs">

              <div>
                <label className="block font-bold text-slate-700 mb-1">Title *</label>
                <input
                  type="text"
                  required
                  value={editingResource.title}
                  onChange={e => setEditingResource({ ...editingResource, title: e.target.value })}
                  className="w-full p-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-brand-blue font-bold"
                />
              </div>

              {/* Price Editing */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Price (₹ INR) *</label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 font-bold text-xs">₹</span>
                    <input
                      type="number"
                      min="0"
                      step="1"
                      placeholder="0 for Free"
                      value={editingResource.price || 0}
                      onChange={e => setEditingResource({ ...editingResource, price: Math.max(0, parseFloat(e.target.value) || 0) })}
                      className="w-full pl-8 pr-3 py-2 rounded-xl border border-slate-200 font-bold focus:outline-none focus:ring-2 focus:ring-brand-blue"
                    />
                  </div>
                  <p className="text-[10px] text-slate-400 mt-1">₹0 = Free download. Amount = Requires payment before access.</p>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Badge Tag</label>
                  <input
                    type="text"
                    placeholder="e.g. TOP SELLER, BESTSELLER"
                    value={editingResource.badge || ''}
                    onChange={e => setEditingResource({ ...editingResource, badge: e.target.value })}
                    className="w-full p-2 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-brand-blue"
                  />
                </div>
              </div>

              {/* Document / Note Cover Image (Upload from device or URL/presets) */}
              <DocumentImagePicker
                value={editingResource.imageUrl || ''}
                onChange={url => setEditingResource({ ...editingResource, imageUrl: url })}
                label="Document / Note Cover Image"
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Category *</label>
                  <select
                    value={editingResource.category}
                    onChange={e => setEditingResource({ ...editingResource, category: e.target.value })}
                    className="w-full p-2 rounded-xl border border-slate-200 bg-white font-medium"
                  >
                    <option value="STUDY_KIT">Tactile Study Kit</option>
                    <option value="WORKBOOK">Practice Workbook</option>
                    <option value="FLASHCARD">Flashcard Set</option>
                    <option value="WORKSHEET">Practice Worksheet</option>
                    <option value="STUDY_NOTE">Study Note &amp; Guide</option>
                    <option value="PHONICS_CHART">Sound Chart</option>
                    <option value="SYLLABUS">Syllabus</option>
                    <option value="OTHER">General Material</option>
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Course Association</label>
                  <select
                    value={editingResource.courseId || 'NONE'}
                    onChange={e => setEditingResource({ ...editingResource, courseId: e.target.value === 'NONE' ? null : e.target.value })}
                    className="w-full p-2 rounded-xl border border-slate-200 bg-white font-medium"
                  >
                    <option value="NONE">Universal (All Courses)</option>
                    {courses.map(c => (
                      <option key={c.id} value={c.id}>{c.title}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Description / Product Details</label>
                <textarea
                  rows={3}
                  value={editingResource.description || ''}
                  onChange={e => setEditingResource({ ...editingResource, description: e.target.value })}
                  placeholder="Provide details of included worksheets, kit components, or notes..."
                  className="w-full p-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-brand-blue"
                />
              </div>

              <div className="flex items-center gap-2 pt-1">
                <input
                  type="checkbox"
                  id="allow-dl-check"
                  checked={editingResource.allowDownload}
                  onChange={e => setEditingResource({ ...editingResource, allowDownload: e.target.checked })}
                  className="w-4 h-4 rounded text-brand-blue focus:ring-brand-blue"
                />
                <label htmlFor="allow-dl-check" className="font-bold text-slate-700 cursor-pointer">
                  Allow Public 1-Click Free Download (Applicable for Documents)
                </label>
              </div>

              <div className="pt-3 flex justify-end gap-2 border-t border-slate-100">
                <Button type="button" variant="outline" onClick={() => setEditingResource(null)} className="rounded-xl text-xs font-bold">
                  Cancel
                </Button>
                <Button type="submit" disabled={actionLoading} className="bg-brand-navy hover:bg-slate-800 text-white rounded-xl text-xs font-black shadow-md">
                  {actionLoading ? 'Saving...' : 'Save Changes'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ======================================================================= */}
      {/* MODAL 5: NOTE PREVIEW */}
      {/* ======================================================================= */}
      {selectedPreviewNote && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-2xl overflow-hidden max-h-[85vh] flex flex-col">
            <div className="p-6 bg-slate-900 text-white flex justify-between items-center">
              <div>
                <span className="text-[10px] font-black uppercase tracking-wider bg-brand-yellow text-brand-navy px-2.5 py-0.5 rounded-full">
                  {isTeacher ? 'Study Note Preview (Read-Only)' : 'Study Note Preview'}
                </span>
                <h3 className="text-lg font-black mt-1 text-white">{selectedPreviewNote.title}</h3>
              </div>
              <button onClick={() => setSelectedPreviewNote(null)} className="text-slate-400 hover:text-white text-xl font-bold cursor-pointer">
                &times;
              </button>
            </div>

            <div className="p-6 overflow-y-auto flex-1 bg-slate-50">
              <pre className="text-xs font-mono text-slate-800 whitespace-pre-wrap leading-relaxed bg-white p-4 rounded-2xl border border-slate-200 shadow-inner">
                {selectedPreviewNote.description || 'Full note contents are loaded in secure read-only mode for teaching.'}
              </pre>
            </div>

            <div className="p-4 bg-white border-t border-slate-200 flex justify-between items-center">
              <span className="text-xs text-slate-400">File: {selectedPreviewNote.fileName}</span>
              {!isTeacher ? (
                <button
                  type="button"
                  onClick={() => {
                    void ResourceService.downloadPublicResource(
                      selectedPreviewNote.id,
                      undefined,
                      selectedPreviewNote.fileName
                    ).catch((error: unknown) => alert(error instanceof Error ? error.message : 'Resource download failed.'));
                  }}
                  className="inline-flex items-center gap-2 bg-brand-navy hover:bg-slate-800 text-white text-xs font-bold px-4 py-2 rounded-xl shadow-md transition-all"
                >
                  <Download className="w-3.5 h-3.5" /> Download Note
                </button>
              ) : (
                <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-50 text-amber-800 border border-amber-200 text-xs font-bold">
                  <Lock className="w-3.5 h-3.5 text-amber-600" />
                  <span>Read-Only Mode • Downloads Restricted for Teachers</span>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ======================================================================= */}
      {/* MODAL 6: SEND / ASSIGN DOCUMENT TO STUDENTS */}
      {/* ======================================================================= */}
      {sendDocTarget && (
        <SendDocumentModal
          document={sendDocTarget}
          target={sendDocTarget}
          isOpen={Boolean(sendDocTarget)}
          onClose={() => setSendDocTarget(null)}
          onSuccess={() => {
            setSendDocTarget(null);
            fetchDistributions();
          }}
        />
      )}

      {/* ======================================================================= */}
      {/* MODAL 7: SECURE WEB-ONLY DOCUMENT VIEWER */}
      {/* ======================================================================= */}
      {viewerDoc && (
        <SecureDocumentViewerModal
          document={viewerDoc}
          target={viewerDoc}
          isOpen={Boolean(viewerDoc)}
          onClose={() => setViewerDoc(null)}
          viewerName={user?.name || (isTeacher ? 'Academy Teacher' : 'Administrator')}
        />
      )}
    </div>
  );
};
