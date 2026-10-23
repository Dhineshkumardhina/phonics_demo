import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  Download,
  Search,
  FileText,
  BookOpen,
  Layers,
  Award,
  ArrowRight,
  ExternalLink,
  Eye,
  FileCheck,
  Check
} from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { ResourceService, type PublicResourceItem } from '../../services/resourceService';

const CATEGORIES = [
  { id: 'ALL', name: 'All Materials', icon: Layers },
  { id: 'PHONICS_CHART', name: '42 Phonics Sounds', icon: BookOpen },
  { id: 'WORKSHEET', name: 'Worksheets & Drills', icon: FileCheck },
  { id: 'STUDY_NOTE', name: 'Study Guides & Notes', icon: BookOpen },
  { id: 'FLASHCARD', name: 'Tricky Words & Cards', icon: Award },
  { id: 'SYLLABUS', name: 'Curriculum Syllabi', icon: FileText },
];

export const PublicResourcesPage: React.FC = () => {
  const [resources, setResources] = useState<PublicResourceItem[]>(() => ResourceService.getLocalResources());
  const [loading, setLoading] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState('ALL');
  const [searchTerm, setSearchTerm] = useState('');
  const [previewItem, setPreviewItem] = useState<PublicResourceItem | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const loadResources = useCallback(async () => {
    try {
      const data = await ResourceService.fetchPublicResources({
        category: selectedCategory === 'ALL' ? undefined : selectedCategory,
        search: searchTerm || undefined,
      });
      setResources(data);
    } catch {
      console.error('Error loading public materials');
    } finally {
      setLoading(false);
    }
  }, [selectedCategory, searchTerm]);

  useEffect(() => {
    document.title = 'Phonics Worksheets, Sound Charts & Study Notes | Viji Phonics Academy';
    loadResources();
  }, [loadResources]);

  useEffect(() => {
    const handleUpdate = () => {
      setResources(ResourceService.getLocalResources());
      loadResources();
    };

    window.addEventListener('vka_resources_updated', handleUpdate);
    window.addEventListener('resourcesUpdated', handleUpdate);
    window.addEventListener('storage', handleUpdate);
    return () => {
      window.removeEventListener('vka_resources_updated', handleUpdate);
      window.removeEventListener('resourcesUpdated', handleUpdate);
      window.removeEventListener('storage', handleUpdate);
    };
  }, [loadResources]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    loadResources();
  };

  const handleDownload = (item: PublicResourceItem) => {
    setDownloadingId(item.id);
    const downloadUrl = ResourceService.getPublicDownloadUrl(item.id);

    // Trigger download in browser
    const link = document.createElement('a');
    link.href = downloadUrl;
    link.setAttribute('download', item.fileName);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    setTimeout(() => {
      setDownloadingId(null);
      // Increment local count for instant feedback
      setResources(prev =>
        prev.map(r => (r.id === item.id ? { ...r, downloadCount: r.downloadCount + 1 } : r))
      );
    }, 1200);
  };

  const handleCopyLink = (item: PublicResourceItem) => {
    const fullUrl = `${window.location.origin}${ResourceService.getPublicDownloadUrl(item.id)}`;
    navigator.clipboard.writeText(fullUrl);
    setCopiedId(item.id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const formatFileSize = (bytes: number) => {
    if (!bytes) return 'PDF File';
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  return (
    <div className="min-h-screen bg-slate-50 pb-20">
      {/* Hero Section */}
      <section className="bg-brand-navy text-white py-16 px-4 sm:px-6 lg:px-8 relative overflow-hidden">
        <div className="max-w-6xl mx-auto text-center relative z-10 space-y-6">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-brand-yellow/20 text-brand-yellow text-xs font-black uppercase tracking-wider border border-brand-yellow/30 shadow-sm animate-pulse">
            <BookOpen className="w-4 h-4" /> Open Learning Hub • Free Downloads
          </div>

          <h1 className="text-3xl sm:text-5xl font-black tracking-tight leading-tight max-w-4xl mx-auto">
            Phonics Study Notes, Worksheets &amp; Sound Charts
          </h1>

          <p className="text-slate-300 text-sm sm:text-base max-w-2xl mx-auto leading-relaxed">
            Free downloadable reading exercises, Jolly Phonics 42-sound action charts, CVC word family cards, and curriculum syllabi for parents, teachers, and learners.
          </p>

          {/* Search Bar */}
          <form onSubmit={handleSearchSubmit} className="max-w-2xl mx-auto flex flex-col sm:flex-row gap-2 pt-4">
            <div className="relative flex-1">
              <Search className="w-5 h-5 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search worksheets, sound groups (e.g. /s/ /a/ /t/), or tricky words..."
                className="w-full pl-12 pr-4 py-3.5 rounded-2xl bg-white text-slate-900 font-medium placeholder-slate-400 text-sm focus:outline-none focus:ring-2 focus:ring-brand-yellow shadow-lg"
              />
            </div>
            <Button
              type="submit"
              className="bg-brand-yellow hover:bg-yellow-400 text-brand-navy font-black text-sm px-8 py-3.5 rounded-2xl shadow-lg transition-transform hover:scale-105 shrink-0"
            >
              Search Files
            </Button>
          </form>
        </div>

        {/* Ambient Glow */}
        <div className="absolute top-0 right-0 w-96 h-96 bg-brand-blue/30 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 left-0 w-80 h-80 bg-brand-yellow/20 rounded-full blur-3xl pointer-events-none" />
      </section>

      {/* Category Pills & Filter Bar */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 -mt-6 relative z-20">
        <div className="bg-white rounded-2xl p-3 shadow-lg border border-slate-100 flex items-center gap-2 overflow-x-auto scrollbar-none">
          {CATEGORIES.map((cat) => {
            const Icon = cat.icon;
            const isSelected = selectedCategory === cat.id;
            return (
              <button
                key={cat.id}
                onClick={() => setSelectedCategory(cat.id)}
                className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-bold text-xs whitespace-nowrap transition-all cursor-pointer ${
                  isSelected
                    ? 'bg-brand-navy text-brand-yellow shadow-md scale-[1.02]'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <Icon className={`w-4 h-4 ${isSelected ? 'text-brand-yellow' : 'text-slate-400'}`} />
                {cat.name}
              </button>
            );
          })}
        </div>
      </section>

      {/* Resources Grid */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 mt-10">
        <div className="flex justify-between items-center mb-6">
          <div>
            <h2 className="text-xl font-black text-slate-800">
              {selectedCategory === 'ALL' ? 'Available Learning Materials' : CATEGORIES.find(c => c.id === selectedCategory)?.name}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Showing {resources.length} free download{resources.length === 1 ? '' : 's'} verified by academy tutors
            </p>
          </div>

          <Link
            to="/phonics"
            className="hidden sm:inline-flex items-center gap-1 text-xs font-bold text-brand-blue hover:text-brand-navy"
          >
            Explore 1-on-1 Classes <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {loading ? (
          <div className="py-20 text-center">
            <div className="animate-spin rounded-full h-10 w-10 border-4 border-brand-yellow border-t-brand-navy mx-auto mb-3"></div>
            <p className="text-sm font-bold text-slate-500">Loading learning materials...</p>
          </div>
        ) : resources.length === 0 ? (
          <div className="bg-white rounded-3xl p-12 text-center border border-slate-200 shadow-sm max-w-lg mx-auto space-y-3">
            <BookOpen className="w-12 h-12 text-slate-300 mx-auto" />
            <h3 className="text-base font-bold text-slate-800">
              {searchTerm || selectedCategory !== 'ALL' ? 'No matching documents found' : 'No Public Documents Uploaded Yet'}
            </h3>
            <p className="text-xs text-slate-500 leading-relaxed max-w-sm mx-auto">
              {searchTerm || selectedCategory !== 'ALL'
                ? 'Try adjusting your search terms or switch category filters to see other resources.'
                : 'Worksheets, sound charts, flashcards, and study guides will appear here as soon as they are uploaded from the admin panel.'}
            </p>
            {(searchTerm || selectedCategory !== 'ALL') && (
              <Button
                onClick={() => { setSelectedCategory('ALL'); setSearchTerm(''); }}
                className="mt-2 bg-brand-navy text-white text-xs font-bold rounded-xl"
              >
                Reset Filters
              </Button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {resources.map((item) => {
              const isPdf = item.mimeType.includes('pdf') || item.fileName.endsWith('.pdf');
              const isText = item.mimeType.includes('text') || item.fileName.endsWith('.txt');
              const isAudio = item.mimeType.includes('audio') || item.fileName.endsWith('.mp3');

              return (
                <Card
                  key={item.id}
                  className="bg-white rounded-3xl border border-slate-200/80 hover:border-brand-yellow hover:shadow-xl transition-all duration-300 flex flex-col justify-between overflow-hidden group"
                >
                  <div className="p-6 space-y-4">
                    {/* Top Tag & Format Badge */}
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full bg-brand-yellow/20 text-brand-navy">
                        {item.category.replace('_', ' ')}
                      </span>
                      <span className="text-[11px] font-bold text-slate-400 flex items-center gap-1">
                        {isPdf && '📄 PDF Document'}
                        {isText && '📝 Study Note'}
                        {isAudio && '🎧 Audio Guide'}
                        {!isPdf && !isText && !isAudio && '📁 Downloadable'}
                      </span>
                    </div>

                    {/* Title & Description */}
                    <div>
                      <h3 className="font-black text-slate-900 text-base group-hover:text-brand-navy transition-colors line-clamp-2">
                        {item.title}
                      </h3>
                      {item.description && (
                        <p className="text-xs text-slate-500 mt-2 leading-relaxed line-clamp-3">
                          {item.description}
                        </p>
                      )}
                    </div>

                    {/* Associated Course / Metadata */}
                    <div className="bg-slate-50 p-3 rounded-2xl border border-slate-100 space-y-1 text-xs text-slate-600">
                      {item.courseTitle && (
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="text-slate-400 font-medium">Course:</span>
                          <span className="font-bold text-brand-blue truncate max-w-[180px]">{item.courseTitle}</span>
                        </div>
                      )}
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="text-slate-400 font-medium">File Size:</span>
                        <span className="font-bold text-slate-700">{formatFileSize(item.sizeBytes)}</span>
                      </div>
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="text-slate-400 font-medium">Downloads:</span>
                        <span className="font-bold text-emerald-700">{item.downloadCount} learners</span>
                      </div>
                    </div>
                  </div>

                  {/* Actions Bar */}
                  <div className="p-4 bg-slate-50/70 border-t border-slate-100 flex items-center gap-2">
                    <button
                      onClick={() => handleDownload(item)}
                      disabled={downloadingId === item.id}
                      className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-brand-navy hover:bg-slate-800 text-brand-yellow font-bold text-xs shadow-md transition-all cursor-pointer disabled:opacity-50"
                    >
                      <Download className="w-4 h-4" />
                      {downloadingId === item.id ? 'Downloading...' : 'Download File'}
                    </button>

                    <button
                      onClick={() => setPreviewItem(item)}
                      title="Quick Preview"
                      className="p-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-slate-600 transition-colors"
                    >
                      <Eye className="w-4 h-4" />
                    </button>

                    <button
                      onClick={() => handleCopyLink(item)}
                      title="Copy Direct Download Link"
                      className="p-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-slate-600 transition-colors"
                    >
                      {copiedId === item.id ? <Check className="w-4 h-4 text-emerald-600" /> : <ExternalLink className="w-4 h-4" />}
                    </button>
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </section>

      {/* Document Quick Preview Modal */}
      {previewItem && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-150">
          <div className="bg-white rounded-3xl max-w-xl w-full p-6 shadow-2xl space-y-5 animate-in zoom-in-95 duration-150 max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-start border-b border-slate-100 pb-4">
              <div>
                <span className="text-xs font-bold text-brand-orange uppercase">Learning Resource Details</span>
                <h3 className="text-lg font-black text-slate-900 mt-0.5">{previewItem.title}</h3>
              </div>
              <button
                onClick={() => setPreviewItem(null)}
                className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 font-bold flex items-center justify-center"
              >
                ✕
              </button>
            </div>

            <div className="space-y-3 text-xs text-slate-600 bg-slate-50 p-4 rounded-2xl border border-slate-100">
              <p className="font-semibold text-slate-800 leading-relaxed">{previewItem.description || 'Verified Phonics training document provided by Viji Phonics Academy.'}</p>
              
              <div className="grid grid-cols-2 gap-2 pt-3 border-t border-slate-200 text-[11px]">
                <div>Category: <strong className="text-slate-800">{previewItem.category}</strong></div>
                <div>Format: <strong className="text-slate-800">{previewItem.fileName.split('.').pop()?.toUpperCase()}</strong></div>
                <div>Size: <strong className="text-slate-800">{formatFileSize(previewItem.sizeBytes)}</strong></div>
                <div>Downloads: <strong className="text-emerald-700">{previewItem.downloadCount}</strong></div>
              </div>
            </div>

            <div className="p-4 rounded-2xl border border-dashed border-slate-300 text-center space-y-2 bg-amber-50/50">
              <BookOpen className="w-8 h-8 text-brand-navy mx-auto" />
              <p className="text-xs font-bold text-slate-800">Ready to save to your device</p>
              <p className="text-[11px] text-slate-500">Free educational content provided for students and parents.</p>
            </div>

            <div className="flex gap-3 justify-end pt-2">
              <Button
                variant="outline"
                onClick={() => setPreviewItem(null)}
                className="rounded-xl text-xs font-bold"
              >
                Close
              </Button>
              <Button
                onClick={() => {
                  handleDownload(previewItem);
                  setPreviewItem(null);
                }}
                className="bg-brand-navy hover:bg-slate-800 text-brand-yellow rounded-xl text-xs font-bold shadow-md"
              >
                <Download className="w-4 h-4 mr-1.5" /> Download Now
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
