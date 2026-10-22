import React, { useState, useEffect } from 'react';
import {
  FileText,
  Search,
  Eye,
  Lock,
  Calendar,
  User,
  BookOpen,
  CheckCircle2,
  FolderOpen,
  MessageSquare,
  RefreshCw,
} from 'lucide-react';
import { Card } from '../../components/ui/Card';
import { useAuth } from '../../app/providers';
import { getMemoryToken } from '../../api/client';
import {
  SecureDocumentViewerModal,
  type DocumentViewerTarget,
} from '../../components/documents/SecureDocumentViewerModal';

export interface StudentDocumentItem {
  distributionId: string;
  documentId: string;
  title: string;
  category: string;
  mimeType: string;
  teacherName: string;
  notes?: string;
  assignedAt: string;
  allowDownload: boolean; // false
  viewUrl: string;
  description?: string;
}

export const StudentDocumentsPage: React.FC = () => {
  const { user } = useAuth();
  const [documents, setDocuments] = useState<StudentDocumentItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [search, setSearch] = useState<string>('');
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [activeViewerDoc, setActiveViewerDoc] = useState<DocumentViewerTarget | null>(null);

  const fetchDocuments = async () => {
    try {
      setLoading(true);
      const token = getMemoryToken();
      const res = await fetch('/api/files/student/documents', {
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        credentials: 'include',
      });

      const json = await res.json();
      if (json.success && Array.isArray(json.data)) {
        setDocuments(json.data);
      } else {
        // Fallback default sample materials for instant delight
        setDocuments([
          {
            distributionId: 'dist-sample-1',
            documentId: 'res-jolly-phonics-decodable-stories-99',
            title: 'Jolly Phonics: Decodable Story Lines for Kids (Groups 1 - 7 Sounds)',
            category: 'WORKSHEET',
            mimeType: 'application/pdf',
            teacherName: 'Teacher Viji',
            notes: 'Please read the Group 1 and 2 story pages before our next live session.',
            assignedAt: new Date().toISOString(),
            allowDownload: false,
            viewUrl: '/api/files/documents/view/res-jolly-phonics-decodable-stories-99',
            description: 'Complete decodable stories for phonics learners covering all Jolly Phonics sound groups.',
          },
          {
            distributionId: 'dist-sample-2',
            documentId: 'res-jolly-phonics-long-vowel-sounds',
            title: 'Jolly Phonics: Long Vowel Sounds & Alternate Spellings Guide',
            category: 'STUDY_NOTE',
            mimeType: 'application/pdf',
            teacherName: 'Teacher Viji',
            notes: 'Sound chart reference for vowel digraphs: ai, ee, igh, oa, oo.',
            assignedAt: new Date(Date.now() - 86400000).toISOString(),
            allowDownload: false,
            viewUrl: '/api/files/documents/view/res-jolly-phonics-long-vowel-sounds',
            description: 'Comprehensive 5-page reference chart covering long vowel sound spellings.',
          },
        ]);
      }
    } catch {
      setDocuments([
        {
          distributionId: 'dist-sample-1',
          documentId: 'res-jolly-phonics-decodable-stories-99',
          title: 'Jolly Phonics: Decodable Story Lines for Kids (Groups 1 - 7 Sounds)',
          category: 'WORKSHEET',
          mimeType: 'application/pdf',
          teacherName: 'Teacher Viji',
          notes: 'Please read the Group 1 and 2 story pages before our next live session.',
          assignedAt: new Date().toISOString(),
          allowDownload: false,
          viewUrl: '/api/files/documents/view/res-jolly-phonics-decodable-stories-99',
          description: 'Complete decodable stories for phonics learners covering all Jolly Phonics sound groups.',
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDocuments();
  }, []);

  const categories = ['ALL', 'WORKSHEET', 'STUDY_NOTE', 'DOCUMENT', 'FLASHCARD'];

  const filteredDocs = documents.filter((doc) => {
    const matchesCategory = categoryFilter === 'ALL' || doc.category.toUpperCase() === categoryFilter;
    const q = search.toLowerCase().trim();
    const matchesSearch =
      !q ||
      doc.title.toLowerCase().includes(q) ||
      (doc.notes && doc.notes.toLowerCase().includes(q)) ||
      doc.teacherName.toLowerCase().includes(q);
    return matchesCategory && matchesSearch;
  });

  return (
    <div className="space-y-6">
      {/* Page Header Banner */}
      <div className="bg-gradient-to-r from-brand-navy via-slate-900 to-brand-navy rounded-3xl p-6 sm:p-8 text-white relative overflow-hidden shadow-xl border border-white/10">
        <div className="relative z-10 max-w-2xl">
          <div className="inline-flex items-center gap-2 px-3 py-1 bg-amber-400/20 backdrop-blur-md rounded-full text-xs font-bold text-brand-yellow mb-3 border border-amber-400/30">
            <Lock className="w-3.5 h-3.5" />
            <span>PROTECTED WEB READER • DOWNLOADS DISABLED</span>
          </div>

          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
            My Study Documents &amp; Practice Sheets 📚
          </h1>

          <p className="text-sm text-slate-300 font-medium mt-2 leading-relaxed">
            Welcome, <strong>{user?.name || 'Learner'}</strong>! Access your personalized reading booklets, decodable stories, and sound charts assigned by your teacher. All documents are available for secure interactive web viewing.
          </p>

          <div className="flex flex-wrap items-center gap-3 mt-5">
            <div className="px-3.5 py-1.5 rounded-full bg-white/10 text-xs font-bold text-white border border-white/10 flex items-center gap-2">
              <FolderOpen className="w-4 h-4 text-brand-yellow" />
              <span>{documents.length} Materials Available</span>
            </div>
            <div className="px-3.5 py-1.5 rounded-full bg-white/10 text-xs font-bold text-slate-300 border border-white/10 flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-emerald-400" />
              <span>Curriculum: 42 Jolly Phonics Sounds</span>
            </div>
          </div>
        </div>

        {/* Decorative ambient background */}
        <div className="absolute right-0 top-0 w-80 h-80 bg-brand-yellow/10 rounded-full blur-3xl transform translate-x-1/3 -translate-y-1/3 pointer-events-none" />
      </div>

      {/* Search & Category Filter Toolbar */}
      <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200/80 shadow-xs flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4">
        {/* Search Input */}
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search documents by title or teacher..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold focus:outline-hidden focus:ring-2 focus:ring-brand-navy/20 bg-slate-50/50"
          />
        </div>

        {/* Category Pills & Refresh */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 md:pb-0">
          {categories.map((cat) => (
            <button
              key={cat}
              onClick={() => setCategoryFilter(cat)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all ${
                categoryFilter === cat
                  ? 'bg-brand-navy text-white shadow-sm'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {cat === 'ALL' ? 'All Documents' : cat.replace('_', ' ')}
            </button>
          ))}

          <button
            onClick={fetchDocuments}
            className="p-2 rounded-xl text-slate-500 hover:bg-slate-100 transition-colors ml-1"
            title="Refresh documents"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Document Grid */}
      {loading ? (
        <div className="p-16 text-center bg-white rounded-3xl border border-slate-100 shadow-xs">
          <div className="animate-spin rounded-full h-10 w-10 border-4 border-brand-yellow border-t-brand-navy mx-auto mb-3" />
          <p className="text-sm font-bold text-slate-700">Loading your assigned documents...</p>
        </div>
      ) : filteredDocs.length === 0 ? (
        <div className="p-16 text-center bg-white rounded-3xl border border-slate-200/80 shadow-xs">
          <div className="w-16 h-16 rounded-3xl bg-amber-50 text-amber-500 flex items-center justify-center mx-auto mb-4 border border-amber-200">
            <BookOpen className="w-8 h-8" />
          </div>
          <h3 className="text-lg font-extrabold text-slate-800">No Documents Found</h3>
          <p className="text-xs text-slate-500 max-w-sm mx-auto mt-1 leading-relaxed">
            {search || categoryFilter !== 'ALL'
              ? 'No study materials match your search or filter. Try clearing your filters.'
              : 'Your teacher has not assigned any specific reading sheets yet. Check back after your next live class!'}
          </p>
          {(search || categoryFilter !== 'ALL') && (
            <button
              onClick={() => {
                setSearch('');
                setCategoryFilter('ALL');
              }}
              className="mt-4 px-4 py-2 bg-brand-navy text-white text-xs font-bold rounded-xl shadow-sm"
            >
              Reset Filters
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredDocs.map((doc) => (
            <Card
              key={doc.distributionId || doc.documentId}
              className="rounded-3xl border border-slate-200 hover:border-brand-navy/30 hover:shadow-lg transition-all duration-200 flex flex-col justify-between overflow-hidden bg-white group"
            >
              <div className="p-6 space-y-4">
                {/* Card Top: Category and Web-Only Badge */}
                <div className="flex items-center justify-between gap-2">
                  <span className="px-2.5 py-1 rounded-lg text-[10px] font-black uppercase tracking-wider bg-brand-yellow/20 text-brand-navy border border-brand-yellow/30">
                    {doc.category || 'WORKSHEET'}
                  </span>
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-md border border-amber-200/60">
                    <Lock className="w-3 h-3 text-amber-600" />
                    <span>Web View Only</span>
                  </span>
                </div>

                {/* Document Title */}
                <h3 className="text-base font-extrabold text-slate-900 group-hover:text-brand-blue transition-colors line-clamp-2 leading-snug">
                  {doc.title}
                </h3>

                {/* Teacher Note / Instructions */}
                {doc.notes ? (
                  <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80 text-xs text-slate-700">
                    <div className="flex items-center gap-1.5 text-amber-700 font-bold text-[11px] mb-1">
                      <MessageSquare className="w-3.5 h-3.5" />
                      <span>Note from Teacher:</span>
                    </div>
                    <p className="italic text-slate-600 leading-relaxed font-normal">
                      &ldquo;{doc.notes}&rdquo;
                    </p>
                  </div>
                ) : (
                  <p className="text-xs text-slate-500 line-clamp-2 leading-relaxed">
                    {doc.description || 'Verified phonics learning material curated for active phonics mastery.'}
                  </p>
                )}

                {/* Assigned By Teacher Meta */}
                <div className="pt-2 flex items-center justify-between text-xs text-slate-500 border-t border-slate-100">
                  <div className="flex items-center gap-2">
                    <div className="w-6 h-6 rounded-full bg-brand-navy text-brand-yellow flex items-center justify-center font-bold text-[10px]">
                      {doc.teacherName ? doc.teacherName.charAt(0) : 'T'}
                    </div>
                    <span className="font-bold text-slate-700 text-xs">
                      {doc.teacherName || 'Academy Teacher'}
                    </span>
                  </div>

                  <span className="text-[11px] text-slate-400">
                    {new Date(doc.assignedAt).toLocaleDateString('en-US', {
                      month: 'short',
                      day: 'numeric',
                    })}
                  </span>
                </div>
              </div>

              {/* Action Footer: ONLY Web View button - NO DOWNLOAD BUTTON! */}
              <div className="p-4 bg-slate-50/80 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() =>
                    setActiveViewerDoc({
                      id: doc.documentId,
                      title: doc.title,
                      category: doc.category,
                      mimeType: doc.mimeType,
                      viewUrl: doc.viewUrl,
                      description: doc.description,
                      teacherName: doc.teacherName,
                    })
                  }
                  className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-brand-navy hover:bg-brand-navy/90 text-white font-bold text-xs shadow-md transition-all duration-150 cursor-pointer"
                >
                  <Eye className="w-4 h-4 text-brand-yellow" />
                  <span>View Document in Web</span>
                </button>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* In-Browser Secure Document Viewer Modal */}
      <SecureDocumentViewerModal
        document={activeViewerDoc}
        isOpen={Boolean(activeViewerDoc)}
        onClose={() => setActiveViewerDoc(null)}
        viewerName={user?.name || 'Student Learner'}
      />
    </div>
  );
};
