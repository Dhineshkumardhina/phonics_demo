import React, { useEffect, useState, useRef } from 'react';
import { X, ShieldAlert, ZoomIn, ZoomOut, RotateCcw, FileText, Lock, BookOpen, Eye } from 'lucide-react';
import { getMemoryToken } from '../../api/client';

export interface DocumentViewerTarget {
  id: string;
  title: string;
  category?: string;
  mimeType?: string;
  viewUrl?: string;
  description?: string;
  content?: string;
  teacherName?: string;
}

interface SecureDocumentViewerModalProps {
  document?: DocumentViewerTarget | null;
  target?: DocumentViewerTarget | null;
  isOpen?: boolean;
  onClose: () => void;
  viewerName?: string;
}

export const SecureDocumentViewerModal: React.FC<SecureDocumentViewerModalProps> = ({
  document: propDoc,
  target: propTarget,
  isOpen,
  onClose,
  viewerName = 'Learner',
}) => {
  const document = propDoc || propTarget || null;
  const isActuallyOpen = isOpen !== undefined ? isOpen : Boolean(document);

  const [zoom, setZoom] = useState<number>(100);
  const [showWarning, setShowWarning] = useState<string | null>(null);
  const [viewTab, setViewTab] = useState<'DOCUMENT' | 'GUIDE'>('DOCUMENT');
  const containerRef = useRef<HTMLDivElement>(null);

  // Reset zoom and tab on document change
  useEffect(() => {
    setZoom(100);
    setShowWarning(null);
    setViewTab('DOCUMENT');
  }, [document?.id]);

  // Keyboard shortcut blockers (Ctrl+S, Ctrl+P, Cmd+S, Cmd+P, Ctrl+U, etc.)
  useEffect(() => {
    if (!isActuallyOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
        return;
      }

      // Block Save (Ctrl+S / Cmd+S)
      if ((e.ctrlKey || e.metaKey) && (e.key === 's' || e.key === 'S')) {
        e.preventDefault();
        triggerWarning('Saving documents is disabled. This document can only be viewed in the web portal.');
        return false;
      }

      // Block Print (Ctrl+P / Cmd+P)
      if ((e.ctrlKey || e.metaKey) && (e.key === 'p' || e.key === 'P')) {
        e.preventDefault();
        triggerWarning('Printing is disabled to protect proprietary study materials.');
        return false;
      }

      // Block View Source / Inspect (Ctrl+U)
      if ((e.ctrlKey || e.metaKey) && (e.key === 'u' || e.key === 'U')) {
        e.preventDefault();
        return false;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isActuallyOpen, onClose]);

  const triggerWarning = (msg: string) => {
    setShowWarning(msg);
    setTimeout(() => {
      setShowWarning(null);
    }, 3500);
  };

  const handleContextMenu = (e: React.MouseEvent) => {
    e.preventDefault();
    triggerWarning('Right-click context menu is disabled for protected learning documents.');
    return false;
  };

  if (!isActuallyOpen || !document) return null;

  const isPdf =
    document.mimeType?.includes('pdf') ||
    document.title.toLowerCase().endsWith('.pdf') ||
    document.viewUrl?.toLowerCase().includes('.pdf');

  const isImage =
    document.mimeType?.startsWith('image/') ||
    /\.(jpg|jpeg|png|webp|gif|svg)$/i.test(document.title);

  const token = getMemoryToken();
  const rawUrl = document.viewUrl || `/api/files/documents/view/${document.id}`;
  const displayUrl = token ? `${rawUrl}${rawUrl.includes('?') ? '&' : '?'}auth_token=${encodeURIComponent(token)}` : rawUrl;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-md p-2 sm:p-4 select-none animate-in fade-in duration-200"
      onContextMenu={handleContextMenu}
    >
      <div className="relative w-full max-w-5xl h-[92vh] bg-slate-900 border border-slate-700/80 rounded-2xl sm:rounded-3xl shadow-2xl flex flex-col overflow-hidden text-slate-100">
        {/* Header Bar */}
        <div className="flex items-center justify-between px-5 py-3.5 bg-slate-950/80 border-b border-slate-800 shrink-0 gap-3">
          <div className="flex items-center gap-3 overflow-hidden">
            <div className="w-9 h-9 rounded-xl bg-amber-500/20 border border-amber-500/40 flex items-center justify-center text-amber-400 shrink-0">
              <FileText className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-bold text-white truncate max-w-md">
                  {document.title}
                </h3>
                {document.category && (
                  <span className="hidden sm:inline-block px-2 py-0.5 rounded-md text-[10px] font-black uppercase tracking-wider bg-brand-yellow/20 text-brand-yellow border border-brand-yellow/30">
                    {document.category}
                  </span>
                )}
              </div>
              <p className="text-[11px] text-slate-400 truncate flex items-center gap-1.5 mt-0.5">
                <Lock className="w-3 h-3 text-emerald-400" />
                <span>Protected Web View Only</span>
                <span className="text-slate-600">•</span>
                <span className="text-slate-400">Downloads &amp; Printing Disabled</span>
                {document.teacherName && (
                  <>
                    <span className="text-slate-600">•</span>
                    <span className="text-brand-yellow">Assigned by {document.teacherName}</span>
                  </>
                )}
              </p>
            </div>
          </div>

          {/* Right Action Controls & View Switcher */}
          <div className="flex items-center gap-2 shrink-0">
            {/* View Mode Toggle */}
            <div className="flex items-center bg-slate-800/90 border border-slate-700 rounded-xl p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setViewTab('DOCUMENT')}
                className={`px-2.5 py-1 rounded-lg font-bold text-[11px] transition-all flex items-center gap-1 cursor-pointer ${
                  viewTab === 'DOCUMENT'
                    ? 'bg-brand-blue text-white shadow-xs'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Eye className="w-3 h-3" />
                <span className="hidden sm:inline">Document</span>
              </button>
              <button
                type="button"
                onClick={() => setViewTab('GUIDE')}
                className={`px-2.5 py-1 rounded-lg font-bold text-[11px] transition-all flex items-center gap-1 cursor-pointer ${
                  viewTab === 'GUIDE'
                    ? 'bg-brand-yellow text-brand-navy shadow-xs'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <BookOpen className="w-3 h-3" />
                <span className="hidden sm:inline">Notes &amp; Guide</span>
              </button>
            </div>

            {/* Zoom Controls for Images */}
            {isImage && viewTab === 'DOCUMENT' && (
              <div className="hidden sm:flex items-center gap-1 bg-slate-800/80 border border-slate-700 rounded-xl px-1.5 py-1 text-xs">
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.max(50, z - 15))}
                  className="p-1 rounded-lg text-slate-300 hover:text-white hover:bg-slate-700/80 transition-colors"
                  title="Zoom Out"
                >
                  <ZoomOut className="w-3.5 h-3.5" />
                </button>
                <span className="text-[11px] font-mono px-1 font-bold text-slate-300">
                  {zoom}%
                </span>
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.min(200, z + 15))}
                  className="p-1 rounded-lg text-slate-300 hover:text-white hover:bg-slate-700/80 transition-colors"
                  title="Zoom In"
                >
                  <ZoomIn className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setZoom(100)}
                  className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-700/80 transition-colors ml-0.5"
                  title="Reset Zoom"
                >
                  <RotateCcw className="w-3 h-3" />
                </button>
              </div>
            )}

            {/* Close Button */}
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
              title="Close Viewer (Esc)"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Floating Security Alert Toast */}
        {showWarning && (
          <div className="absolute top-16 left-1/2 -translate-x-1/2 z-30 bg-rose-950/95 border border-rose-500/60 text-rose-200 px-4 py-2.5 rounded-xl text-xs font-semibold shadow-2xl flex items-center gap-2 animate-in fade-in slide-in-from-top-2 duration-150">
            <ShieldAlert className="w-4 h-4 text-rose-400 shrink-0" />
            <span>{showWarning}</span>
          </div>
        )}

        {/* Document Content View Area */}
        <div
          ref={containerRef}
          className="relative flex-1 bg-slate-950 overflow-auto flex items-center justify-center p-3 sm:p-6"
        >
          {/* Subtle Watermark Grid Overlay */}
          <div className="pointer-events-none absolute inset-0 z-20 flex flex-wrap items-center justify-around opacity-[0.05] overflow-hidden select-none">
            {Array.from({ length: 12 }).map((_, i) => (
              <div
                key={i}
                className="transform -rotate-25 text-white font-extrabold text-sm sm:text-lg tracking-widest whitespace-nowrap m-12"
              >
                VIJI PHONICS ACADEMY • {viewerName.toUpperCase()} • DO NOT COPY
              </div>
            ))}
          </div>

          {/* Conditional Media Rendering */}
          {viewTab === 'DOCUMENT' && isPdf ? (
            <div className="w-full h-full relative z-10 rounded-xl overflow-hidden shadow-2xl border border-slate-800 bg-white">
              <iframe
                src={`${displayUrl}#toolbar=0&navpanes=0&scrollbar=1`}
                title={document.title}
                className="w-full h-full border-0"
                allow="fullscreen"
              />
            </div>
          ) : viewTab === 'DOCUMENT' && isImage ? (
            <div className="relative z-10 flex items-center justify-center w-full h-full overflow-auto">
              <img
                src={displayUrl}
                alt={document.title}
                draggable={false}
                style={{ transform: `scale(${zoom / 100})`, transformOrigin: 'center center' }}
                className="max-w-full max-h-full object-contain rounded-xl shadow-2xl transition-transform duration-150 pointer-events-none"
              />
            </div>
          ) : (
            // Formatted Reader View for Notes, Guides & Teaching materials
            <div className="relative z-10 w-full max-w-3xl bg-slate-900 border border-slate-800 rounded-2xl p-6 sm:p-10 shadow-2xl text-slate-200 overflow-y-auto max-h-full">
              <div className="border-b border-slate-800 pb-5 mb-6">
                <span className="text-[11px] font-black uppercase tracking-wider text-brand-yellow bg-brand-yellow/10 px-3 py-1 rounded-full border border-brand-yellow/20">
                  {document.category || 'STUDY NOTE'}
                </span>
                <h1 className="text-xl sm:text-2xl font-black text-white mt-3">
                  {document.title}
                </h1>
                {document.description && (
                  <p className="text-sm text-slate-400 mt-2 leading-relaxed font-medium">
                    {document.description}
                  </p>
                )}
              </div>

              <div className="bg-slate-950/70 p-5 sm:p-6 rounded-xl border border-slate-800 font-sans text-sm sm:text-base leading-relaxed text-slate-300 space-y-4">
                {document.content ? (
                  <div className="whitespace-pre-wrap font-mono text-xs sm:text-sm leading-relaxed text-slate-200">
                    {document.content}
                  </div>
                ) : (
                  <>
                    <p className="text-slate-300">
                      Welcome to your phonics study material. This document contains structured sound exercises, decodable phrases, and blending drills curated specifically for your curriculum.
                    </p>
                    <div className="p-4 bg-amber-500/10 border border-amber-500/20 rounded-xl text-amber-300 text-xs sm:text-sm">
                      <p className="font-bold">📘 Educator Instructions:</p>
                      <p className="mt-1 text-amber-200/90 font-medium">
                        Read each phonics rule aloud. Practice the accompanying sound drills with your teacher during live interactive sessions.
                      </p>
                    </div>

                    <div className="p-4 bg-slate-900/90 border border-slate-800 rounded-xl text-xs space-y-2 text-slate-300 font-mono">
                      <p className="font-bold text-brand-yellow">Key Phonics Learning Objectives:</p>
                      <p>• 42 Sound groups: individual phoneme identification and vocal resonance</p>
                      <p>• Sound synthesis: smooth consonant-vowel-consonant (CVC) blending drills</p>
                      <p>• Independent reading fluency &amp; sight word recognition</p>
                    </div>
                  </>
                )}
              </div>

              <div className="mt-8 pt-4 border-t border-slate-800 text-center text-xs text-slate-500">
                © Viji Phonics Academy • Protected Educational Material • Web View Only
              </div>
            </div>
          )}
        </div>

        {/* Footer Security Badge */}
        <div className="px-5 py-2.5 bg-slate-950/90 border-t border-slate-800 flex items-center justify-between text-[11px] text-slate-400 shrink-0">
          <div className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
            <span>Secured Reader Mode active for: <strong className="text-slate-200">{viewerName}</strong></span>
          </div>
          <span className="text-slate-400 font-semibold">Web Viewing Only • No Downloads</span>
        </div>
      </div>
    </div>
  );
};
