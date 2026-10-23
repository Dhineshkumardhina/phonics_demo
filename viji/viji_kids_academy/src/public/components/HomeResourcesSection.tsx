import React, { useState, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Download,
  Search,
  FileText,
  BookOpen,
  ExternalLink,
  Eye,
  FileCheck,
  Check,
  Bookmark,
  Printer,
  ChevronRight,
  Lock,
  CreditCard,
  ShieldCheck,
  CheckCircle2,
  QrCode,
  ArrowRight,
  Smartphone,
  RefreshCw,
  MessageSquare
} from 'lucide-react';
import { ResourceService, type PublicResourceItem } from '../../services/resourceService';
import { PaymentService } from '../../services/paymentService';


export const HomeResourcesSection: React.FC = () => {
  const [resources, setResources] = useState<PublicResourceItem[]>(() => ResourceService.getLocalResources());
  const [loading, setLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [previewItem, setPreviewItem] = useState<PublicResourceItem | null>(null);
  const [checkoutItem, setCheckoutItem] = useState<PublicResourceItem | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [pricingFilter, setPricingFilter] = useState<'ALL' | 'FREE' | 'PAID'>('ALL');

  // Unlocked / Paid items store in localStorage
  const [unlockedTokens, setUnlockedTokens] = useState<Record<string, string>>(() => {
    try {
      const stored = localStorage.getItem('vka_unlocked_resources');
      return stored ? JSON.parse(stored) : {};
    } catch {
      return {};
    }
  });

  // Checkout modal form states
  const [buyerName, setBuyerName] = useState('');
  const [buyerEmail, setBuyerEmail] = useState('');
  const [buyerPhone, setBuyerPhone] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'UPI' | 'CARD' | 'NETBANKING'>('UPI');
  const [isProcessingPayment, setIsProcessingPayment] = useState(false);
  const [paymentSuccessData, setPaymentSuccessData] = useState<{
    txnRef: string;
    downloadUrl: string;
    title: string;
    adminWhatsappLink?: string;
    buyerName?: string;
    buyerPhone?: string;
  } | null>(null);
  const [isWaitingForUpi, setIsWaitingForUpi] = useState(false);
  const [userUtr, setUserUtr] = useState('');
  const [utrError, setUtrError] = useState('');
  const [justReturnedFromUpi, setJustReturnedFromUpi] = useState(false);

  // Prevent background scroll and allow Escape key to exit modals
  useEffect(() => {
    if (previewItem || checkoutItem) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (!isProcessingPayment) {
          setPreviewItem(null);
          setCheckoutItem(null);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [previewItem, checkoutItem, isProcessingPayment]);

  const loadResources = useCallback(async () => {
    try {
      const data = await ResourceService.fetchPublicResources({
        search: searchTerm.trim() || undefined,
      });
      if (data && data.length) {
        setResources(data);
      }
    } catch {
      console.warn('Could not load public resources from API');
    } finally {
      setLoading(false);
    }
  }, [searchTerm]);

  useEffect(() => {
    loadResources();
  }, [loadResources]);

  // Synchronize immediately if admin updates document prices or resources in another tab/view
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

  const handleDownload = async (item: PublicResourceItem, customToken?: string) => {
    const token = customToken || unlockedTokens[item.id];
    setDownloadingId(item.id);
    const downloadUrl = ResourceService.getPublicDownloadUrl(item.id, token);

    try {
      // 1. Fetch file as binary Blob so the browser triggers an authentic direct file download
      const res = await fetch(downloadUrl);
      if (res.ok) {
        const blob = await res.blob();
        const blobUrl = window.URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = blobUrl;
        link.download = item.fileName || 'phonics-resource.pdf';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        setTimeout(() => window.URL.revokeObjectURL(blobUrl), 3000);
      } else {
        // Fallback: direct synthetic click
        const link = document.createElement('a');
        link.href = downloadUrl;
        link.setAttribute('download', item.fileName || 'phonics-resource.pdf');
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
      }
    } catch (err) {
      console.warn('Blob download fetch error, triggering fallback link:', err);
      const link = document.createElement('a');
      link.href = downloadUrl;
      link.setAttribute('download', item.fileName || 'phonics-resource.pdf');
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } finally {
      setTimeout(() => {
        setDownloadingId(null);
        setResources(prev =>
          prev.map(r => (r.id === item.id ? { ...r, downloadCount: (r.downloadCount || 0) + 1 } : r))
        );
      }, 1200);
    }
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

  const handleOpenCheckout = (item: PublicResourceItem) => {
    setCheckoutItem(item);
    setPaymentSuccessData(null);
    setIsWaitingForUpi(false);
    setUserUtr('');
    setUtrError('');
    setJustReturnedFromUpi(false);
  };

  // Directly hit PayU API and redirect to gateway (no intermediate checkout page)
  const handleDirectPayU = async (item: PublicResourceItem, name?: string, email?: string, phone?: string) => {
    try {
      setIsProcessingPayment(true);
      const orderRes = await PaymentService.createPayUOrder({
        itemId: item.id,
        itemType: 'DOCUMENT' as any,
        itemTitle: item.title,
        amount: item.price || 0,
        participantName: name || 'Customer',
        email: email || undefined,
        phone: phone || '0000000000',
      });
      PaymentService.redirectToPayUGateway(orderRes.data.actionUrl, orderRes.data.params);
    } catch (err: any) {
      setIsProcessingPayment(false);
      alert(err.message || 'Could not connect to payment gateway. Please try again.');
    }
  };


  // Launch customer's native UPI app (GPay / PhonePe / Paytm / BHIM)
  const handleLaunchUpiApp = (item: PublicResourceItem) => {
    setIsWaitingForUpi(true);
    setJustReturnedFromUpi(false);
    setUtrError('');

    const upiPayee = 'srsraju1997@oksbi';
    const payeeName = 'Vijis Kids Academy';
    const amount = Number(item.price) >= 0 ? Number(item.price) : 99;
    const cleanNote = encodeURIComponent(`VKA Phonics - ${item.title.slice(0, 24)}`);
    const returnUrl = encodeURIComponent(`${window.location.origin}${window.location.pathname}#notes`);
    const upiUri = `upi://pay?pa=${upiPayee}&pn=${encodeURIComponent(payeeName)}&am=${amount}&cu=INR&tn=${cleanNote}&url=${returnUrl}`;

    // Launch UPI app
    window.location.href = upiUri;
  };

  // Detect when user returns from UPI app to this browser tab (does NOT fake payment completion)
  useEffect(() => {
    const handleReturnFromApp = () => {
      if (document.visibilityState === 'visible' && isWaitingForUpi) {
        setJustReturnedFromUpi(true);
      }
    };

    document.addEventListener('visibilitychange', handleReturnFromApp);
    window.addEventListener('focus', handleReturnFromApp);
    return () => {
      document.removeEventListener('visibilitychange', handleReturnFromApp);
      window.removeEventListener('focus', handleReturnFromApp);
    };
  }, [isWaitingForUpi]);

  // Verify entered UTR number from customer's UPI receipt and unlock download
  const handleVerifyUtrAndDownload = async () => {
    if (!checkoutItem) return;
    const cleanUtr = userUtr.trim();
    if (!cleanUtr || cleanUtr.length < 6) {
      setUtrError('Please enter the 12-digit UPI Reference / UTR Number from your payment receipt (e.g. 402918471920).');
      return;
    }

    setIsProcessingPayment(true);
    setUtrError('');
    try {
      const finalName = buyerName.trim() || 'Parent';
      const finalEmail = buyerEmail.trim() || 'parent@vijiskidsacademy.com';

      const res = await ResourceService.purchaseResource(checkoutItem.id, {
        buyerName: finalName,
        buyerEmail: finalEmail,
        buyerPhone: buyerPhone.trim(),
        paymentMethod: 'UPI',
        transactionReference: cleanUtr,
      });

      const updatedTokens = {
        ...unlockedTokens,
        [checkoutItem.id]: res.downloadToken,
      };
      setUnlockedTokens(updatedTokens);
      try {
        localStorage.setItem('vka_unlocked_resources', JSON.stringify(updatedTokens));
      } catch {}

      const adminWa = res.adminWhatsappLink || `https://wa.me/918220853392?text=${encodeURIComponent(
        `🔔 *New Phonics Document Purchase!*\n\n` +
        `📚 *Document:* ${res.title}\n` +
        `💰 *Amount Paid:* ₹${checkoutItem.price}\n` +
        `👤 *Buyer Name:* ${finalName}\n` +
        `📱 *Phone:* ${buyerPhone.trim()}\n` +
        `🔖 *UTR / Ref:* ${cleanUtr}\n` +
        `📥 *File Access:* Auto-Downloaded\n\n` +
        `Recorded in Vijis Kids Academy Admin Panel.`
      )}`;

      setPaymentSuccessData({
        txnRef: cleanUtr,
        downloadUrl: res.downloadUrl,
        title: res.title,
        adminWhatsappLink: adminWa,
        buyerName: finalName,
        buyerPhone: buyerPhone.trim(),
      });
      setIsWaitingForUpi(false);

      // Now trigger automatic direct PDF download
      await handleDownload(checkoutItem, res.downloadToken);

      // Dispatch details to Admin WhatsApp
      try {
        window.open(adminWa, '_blank');
      } catch {}
    } catch (err: any) {
      setUtrError(err.message || 'Payment verification failed. Please check your UTR number.');
    } finally {
      setIsProcessingPayment(false);
    }
  };

  const handleProcessPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!checkoutItem) return;

    if (paymentMethod === 'UPI') {
      const cleanUtr = userUtr.trim();
      if (!cleanUtr || cleanUtr.length < 6) {
        setUtrError('Please enter the 12-digit UPI UTR / Transaction Reference number from your payment receipt.');
        setIsWaitingForUpi(true);
        return;
      }
    }

    const finalName = buyerName.trim() || 'Valued Parent';
    const finalEmail = buyerEmail.trim() || 'parent@vijiskidsacademy.com';

    try {
      setIsProcessingPayment(true);
      const res = await ResourceService.purchaseResource(checkoutItem.id, {
        buyerName: finalName,
        buyerEmail: finalEmail,
        buyerPhone: buyerPhone.trim(),
        paymentMethod,
        transactionReference: paymentMethod === 'UPI' ? userUtr.trim() : undefined,
      });

      // Save token in local state & localStorage to unlock this resource permanently
      const updatedTokens = {
        ...unlockedTokens,
        [checkoutItem.id]: res.downloadToken,
      };
      setUnlockedTokens(updatedTokens);
      try {
        localStorage.setItem('vka_unlocked_resources', JSON.stringify(updatedTokens));
      } catch {}

      const cleanUtrOrRef = userUtr.trim() || res.transactionReference;
      const adminWa = res.adminWhatsappLink || `https://wa.me/918220853392?text=${encodeURIComponent(
        `🔔 *New Phonics Document Purchase!*\n\n` +
        `📚 *Document:* ${res.title}\n` +
        `💰 *Amount Paid:* ₹${checkoutItem.price}\n` +
        `👤 *Buyer Name:* ${finalName}\n` +
        `📱 *Phone:* ${buyerPhone.trim()}\n` +
        `🔖 *UTR / Ref:* ${cleanUtrOrRef}\n` +
        `📥 *File Access:* Auto-Downloaded\n\n` +
        `Recorded in Vijis Kids Academy Admin Panel.`
      )}`;

      setPaymentSuccessData({
        txnRef: cleanUtrOrRef,
        downloadUrl: res.downloadUrl,
        title: res.title,
        adminWhatsappLink: adminWa,
        buyerName: finalName,
        buyerPhone: buyerPhone.trim(),
      });

      // IMMEDIATELY & AUTOMATICALLY trigger the file download
      await handleDownload(checkoutItem, res.downloadToken);

      // Open WhatsApp confirmation for admin
      try {
        window.open(adminWa, '_blank');
      } catch {}
    } catch (err: any) {
      alert(err.message || 'Payment processing failed. Please try again.');
    } finally {
      setIsProcessingPayment(false);
    }
  };

  return (
    <section id="resources" className="py-20 md:py-24 bg-slate-50 relative z-10 border-b border-slate-100">
      <div id="notes" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Header Title Section */}
        <div className="text-center max-w-3xl mx-auto mb-12">
          <motion.div
            initial={{ opacity: 0, y: 15 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-brand-yellow/20 text-brand-navy text-xs font-black uppercase tracking-wider border border-brand-yellow/40 mb-4"
          >
            <BookOpen className="w-3.5 h-3.5 text-brand-orange" />
            Learning Resources &amp; Phonics Study Notes
          </motion.div>

          <motion.h2
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="text-3xl sm:text-4xl md:text-5xl font-black text-brand-navy tracking-tight"
          >
            Phonics Study Notes &amp; Worksheets
          </motion.h2>

          <div className="w-24 h-1.5 bg-brand-yellow mx-auto mt-4 rounded-full" />

          <p className="mt-4 text-base sm:text-lg text-slate-600 font-medium leading-relaxed">
            Download verified phonics worksheets, 42-sound action charts, tricky word flashcards, and step-by-step reading guides for parents, tutors, and kids.
          </p>

          <div className="mt-5 flex justify-center">
            <a
              href="/products"
              className="inline-flex items-center gap-2 bg-brand-navy hover:bg-slate-900 text-brand-yellow font-black text-xs sm:text-sm px-5 py-2.5 rounded-full shadow-md hover:shadow-lg transition-all hover:scale-105"
            >
              <span>Browse Dedicated Study Materials Store</span>
              <ArrowRight className="w-4 h-4 text-brand-yellow" />
            </a>
          </div>

          {/* Real-time Search Input with High-Contrast Button */}
          <form onSubmit={handleSearchSubmit} className="max-w-2xl mx-auto mt-8 flex flex-col sm:flex-row gap-2.5">
            <div className="relative flex-1">
              <Search className="w-5 h-5 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search notes, sound charts, tricky words, or worksheets..."
                className="w-full pl-12 pr-4 py-3.5 rounded-2xl bg-white border-2 border-slate-200 text-slate-900 font-semibold placeholder-slate-400 text-sm focus:outline-none focus:ring-2 focus:ring-brand-yellow focus:border-brand-navy shadow-sm transition-all"
              />
            </div>
            <button
              type="submit"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 bg-brand-navy hover:bg-slate-900 text-brand-yellow font-black text-sm px-6 sm:px-8 py-3.5 rounded-2xl shadow-lg hover:shadow-xl transition-all hover:scale-105 shrink-0 cursor-pointer border-2 border-brand-navy"
            >
              <Search className="w-4 h-4 text-brand-yellow" />
              <span className="tracking-wide">Search Notes</span>
            </button>
          </form>

          {/* Pricing Tabs: All / Free / Paid Materials */}
          <div className="mt-8 flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              onClick={() => setPricingFilter('ALL')}
              className={`px-4 py-2 rounded-2xl text-xs sm:text-sm font-black transition-all cursor-pointer ${
                pricingFilter === 'ALL'
                  ? 'bg-brand-navy text-brand-yellow shadow-md scale-105'
                  : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
              }`}
            >
              All Study Materials ({resources.length})
            </button>

            <button
              type="button"
              onClick={() => setPricingFilter('FREE')}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-2xl text-xs sm:text-sm font-black transition-all cursor-pointer ${
                pricingFilter === 'FREE'
                  ? 'bg-emerald-600 text-white shadow-md scale-105'
                  : 'bg-white text-emerald-800 hover:bg-emerald-50 border border-emerald-200'
              }`}
            >
              <Download className="w-4 h-4 text-emerald-400" />
              Free Resources ({resources.filter(r => !r.isPaid && (r.price || 0) === 0).length})
            </button>

            <button
              type="button"
              onClick={() => setPricingFilter('PAID')}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-2xl text-xs sm:text-sm font-black transition-all cursor-pointer ${
                pricingFilter === 'PAID'
                  ? 'bg-amber-600 text-white shadow-md scale-105'
                  : 'bg-white text-amber-800 hover:bg-amber-50 border border-amber-200'
              }`}
            >
              <Lock className="w-4 h-4 text-amber-400" />
              Paid Worksheets &amp; Guides ({resources.filter(r => r.isPaid || (r.price || 0) > 0).length})
            </button>
          </div>
        </div>

        {/* Dynamic Grid Display */}
        {loading ? (
          <div className="py-16 text-center">
            <div className="animate-spin rounded-full h-10 w-10 border-4 border-brand-yellow border-t-brand-navy mx-auto mb-3" />
            <p className="text-sm font-bold text-slate-500">Fetching latest study notes &amp; worksheets...</p>
          </div>
        ) : (() => {
          const filteredResources = resources.filter(item => {
            const isPaidItem = !!item.isPaid || (item.price || 0) > 0;
            const matchesPricing = pricingFilter === 'ALL' || (pricingFilter === 'PAID' ? isPaidItem : !isPaidItem);
            const matchesSearch = !searchTerm.trim() ||
              item.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
              item.fileName.toLowerCase().includes(searchTerm.toLowerCase()) ||
              (item.description && item.description.toLowerCase().includes(searchTerm.toLowerCase()));
            return matchesPricing && matchesSearch;
          });

          return filteredResources.length === 0 ? (
            <div className="bg-white rounded-3xl p-12 text-center border-2 border-slate-100 shadow-sm max-w-lg mx-auto space-y-4">
              <div className="w-16 h-16 rounded-2xl bg-amber-500/10 flex items-center justify-center mx-auto text-brand-orange border border-amber-200">
                <BookOpen className="w-8 h-8" />
              </div>
              <h3 className="text-lg font-black text-slate-900">
                {resources.length === 0 ? 'No Study Materials Published Yet' : 'No matching materials found'}
              </h3>
              <p className="text-xs sm:text-sm text-slate-500 leading-relaxed max-w-sm mx-auto">
                {resources.length === 0
                  ? 'Our trainers will publish exciting phonics worksheets, charts, and guides here soon.'
                  : 'Try resetting your filters or search terms to see available worksheets, charts, and guides.'}
              </p>
              {resources.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchTerm('');
                    setPricingFilter('ALL');
                  }}
                  className="mt-2 inline-flex items-center justify-center px-5 py-2.5 bg-brand-navy hover:bg-slate-900 text-brand-yellow text-xs font-black rounded-xl cursor-pointer transition-all shadow-md"
                >
                  Reset All Filters
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-8">
              {filteredResources.map((item, idx) => {
              const isPdf = item.mimeType?.includes('pdf') || item.fileName.endsWith('.pdf');
              const isNote = item.category === 'STUDY_NOTE' || item.mimeType?.includes('text');
              const isPaid = (item.price || 0) > 0;
              const isUnlocked = !isPaid || !!unlockedTokens[item.id];

              return (
                <motion.div
                  key={item.id}
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: idx * 0.05, duration: 0.3 }}
                  whileHover={{ y: -5 }}
                  className={`bg-white rounded-3xl border-2 ${
                    isPaid ? 'border-amber-200/80 hover:border-brand-yellow' : 'border-slate-100 hover:border-brand-blue/50'
                  } shadow-sm hover:shadow-xl transition-all duration-300 flex flex-col justify-between overflow-hidden group`}
                >
                  <div className="p-5 sm:p-6 md:p-7 space-y-4">
                    {/* Top Tag & Format Badge */}
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-black uppercase px-3 py-1 rounded-full bg-brand-yellow/20 text-brand-navy border border-brand-yellow/30">
                        {item.category.replace(/_/g, ' ')}
                      </span>

                      {/* Visible Price / Amount Badge */}
                      {isPaid ? (
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/15 border border-amber-300 text-amber-900 text-xs font-black tracking-wide shadow-xs">
                          {isUnlocked ? (
                            <>
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                              <span className="text-emerald-700">UNLOCKED</span>
                            </>
                          ) : (
                            <>
                              <Lock className="w-3 h-3 text-amber-600" />
                              <span>₹{item.price}</span>
                            </>
                          )}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-300 text-emerald-800 text-xs font-black tracking-wide">
                          <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                          <span>FREE</span>
                        </span>
                      )}
                    </div>

                    {/* Title & Description */}
                    <div>
                      <div className="flex items-center gap-1.5 mb-1.5 text-[11px] font-bold text-slate-400">
                        {isNote ? (
                          <>
                            <Bookmark className="w-3.5 h-3.5 text-brand-blue" /> Verified Study Guide
                          </>
                        ) : isPdf ? (
                          <>
                            <FileText className="w-3.5 h-3.5 text-rose-500" /> Printable Worksheet
                          </>
                        ) : (
                          <>
                            <FileCheck className="w-3.5 h-3.5 text-emerald-500" /> Sound Cards
                          </>
                        )}
                      </div>

                      <h3 className="font-extrabold text-slate-900 text-lg group-hover:text-brand-orange transition-colors line-clamp-2">
                        {item.title}
                      </h3>
                      {item.description && (
                        <p className="text-xs text-slate-600 mt-2.5 leading-relaxed line-clamp-3">
                          {item.description}
                        </p>
                      )}
                    </div>

                    {/* Associated Course / Metadata Box */}
                    <div className="bg-slate-50 p-3.5 rounded-2xl border border-slate-100 space-y-1.5 text-xs text-slate-600">
                      {item.courseTitle && (
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="text-slate-400 font-medium">Curriculum:</span>
                          <span className="font-bold text-brand-blue truncate max-w-[170px]">{item.courseTitle}</span>
                        </div>
                      )}
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="text-slate-400 font-medium">Price / Fee:</span>
                        {isPaid ? (
                          <span className="font-extrabold text-amber-800 bg-amber-100/60 px-2 py-0.5 rounded text-xs">
                            ₹{item.price}
                          </span>
                        ) : (
                          <span className="font-black text-emerald-700 bg-emerald-100/60 px-2 py-0.5 rounded text-[10px] uppercase tracking-wider">
                            ₹0 (Free Download)
                          </span>
                        )}
                      </div>
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="text-slate-400 font-medium">File Size:</span>
                        <span className="font-bold text-slate-700">{formatFileSize(item.sizeBytes)}</span>
                      </div>
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="text-slate-400 font-medium">Downloads:</span>
                        <span className="font-bold text-emerald-600">{item.downloadCount || 0} learners</span>
                      </div>
                    </div>
                  </div>

                  {/* Card Bottom Actions */}
                  <div className="p-3.5 sm:p-4 bg-slate-50/80 border-t border-slate-100 flex items-center gap-1.5 sm:gap-2">
                    {/* Primary Action Button (Free or Paid) */}
                    {isUnlocked ? (
                      <button
                        onClick={() => handleDownload(item)}
                        disabled={downloadingId === item.id}
                        className={`flex-1 inline-flex items-center justify-center gap-1.5 sm:gap-2 py-2.5 px-3 sm:px-4 rounded-xl font-black text-xs shadow-md transition-all cursor-pointer disabled:opacity-50 ${
                          isPaid
                            ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                            : 'bg-brand-navy hover:bg-slate-900 text-brand-yellow'
                        }`}
                      >
                        {downloadingId === item.id ? (
                          <Download className="w-4 h-4 animate-bounce" />
                        ) : isPaid ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-200" />
                        ) : (
                          <Download className="w-4 h-4" />
                        )}
                        <span>
                          {downloadingId === item.id
                            ? 'Downloading...'
                            : isPaid
                            ? '✓ Paid • Download PDF'
                            : 'Download Free PDF'}
                        </span>
                      </button>
                    ) : (
                      <button
                        onClick={() => handleDirectPayU(item)}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 sm:gap-2 py-2.5 px-3 sm:px-4 rounded-xl bg-brand-yellow hover:bg-amber-400 text-brand-navy font-black text-xs shadow-md transition-all cursor-pointer hover:scale-[1.02]"
                      >
                        <CreditCard className="w-4 h-4 text-brand-navy" />
                        <span>Pay ₹{item.price} via PayU</span>
                      </button>

                    )}

                    <button
                      onClick={() => setPreviewItem(item)}
                      title="Quick Read / Details"
                      className="p-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 transition-colors cursor-pointer shadow-sm"
                    >
                      <Eye className="w-4 h-4" />
                    </button>

                    <button
                      onClick={() => handleCopyLink(item)}
                      title="Copy Direct Share Link"
                      className="p-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 transition-colors cursor-pointer shadow-sm"
                    >
                      {copiedId === item.id ? <Check className="w-4 h-4 text-emerald-600" /> : <ExternalLink className="w-4 h-4" />}
                    </button>
                  </div>
                </motion.div>
              );
            })}
          </div>
        );
      })()}

        {/* Bottom Callout Note */}
        <div className="mt-12 sm:mt-14 p-5 sm:p-8 rounded-3xl bg-brand-navy text-white flex flex-col md:flex-row items-center justify-between gap-5 sm:gap-6 shadow-xl border-4 border-brand-yellow/20">
          <div className="space-y-1.5 text-center md:text-left">
            <h3 className="text-xl font-black text-brand-yellow">Need 1-on-1 Guidance with these Study Notes?</h3>
            <p className="text-slate-300 text-xs sm:text-sm max-w-xl">
              Our certified phonics instructors provide individualized online sessions for children ages 4.5 to 8+ years.
            </p>
          </div>
          <a
            href="/phonics"
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 bg-brand-yellow text-brand-navy hover:bg-yellow-400 font-black text-xs sm:text-sm px-6 py-3 rounded-2xl shadow-lg transition-transform hover:scale-105 shrink-0 text-center"
          >
            Explore Phonics Programs <ChevronRight className="w-4 h-4" />
          </a>
        </div>

      </div>

      {/* ======================================================================= */}
      {/* MODAL 1: CHECKOUT / PAYMENT MODAL (Portaled to body to prevent stacking context bleed) */}
      {/* ======================================================================= */}
      {typeof document !== 'undefined' && createPortal(
        <AnimatePresence>
          {checkoutItem && (
            <div 
              className="fixed inset-0 z-[9999] bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto"
              onClick={(e) => {
                if (e.target === e.currentTarget && !isProcessingPayment) {
                  setCheckoutItem(null);
                }
              }}
            >
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="bg-white rounded-3xl max-w-lg w-full p-6 sm:p-8 shadow-2xl space-y-6 my-8 border border-slate-100 relative z-10"
              >
              {/* Header */}
              <div className="flex justify-between items-start border-b border-slate-100 pb-4">
                <div>
                  <span className="text-[10px] font-black uppercase tracking-wider bg-amber-100 text-amber-800 px-2.5 py-0.5 rounded-full inline-block">
                    Verified Phonics Material
                  </span>
                  <h3 className="text-xl font-black text-slate-900 mt-1">
                    {paymentSuccessData ? 'Payment Confirmed!' : 'Unlock Study Note'}
                  </h3>
                </div>
                <button
                  onClick={() => setCheckoutItem(null)}
                  className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 font-bold flex items-center justify-center cursor-pointer"
                >
                  ✕
                </button>
              </div>

              {paymentSuccessData ? (
                /* Success State */
                <div className="space-y-5 text-center py-4">
                  <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto animate-bounce">
                    <CheckCircle2 className="w-10 h-10" />
                  </div>
                  <div>
                    <span className="inline-block px-3 py-1 bg-emerald-100 text-emerald-800 font-extrabold text-xs rounded-full uppercase tracking-wider mb-2">
                      ✓ Payment Confirmed — ₹{checkoutItem.price}
                    </span>
                    <h4 className="text-xl font-black text-slate-900">Your PDF is Downloading!</h4>
                    <p className="text-xs text-slate-600 mt-1 max-w-sm mx-auto leading-relaxed">
                      Thank you! <strong>{paymentSuccessData.title}</strong> has been unlocked and is downloading directly to your device.
                    </p>
                    <div className="mt-3 p-3 bg-slate-50 rounded-xl border border-slate-200 text-xs text-slate-700 flex justify-between items-center max-w-sm mx-auto">
                      <span className="text-slate-500">Receipt Ref:</span>
                      <strong className="font-mono text-brand-navy">{paymentSuccessData.txnRef}</strong>
                    </div>
                  </div>

                  <div className="pt-2 flex flex-col gap-2.5 max-w-sm mx-auto">
                    {paymentSuccessData.adminWhatsappLink && (
                      <a
                        href={paymentSuccessData.adminWhatsappLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="w-full py-3.5 px-4 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-lg hover:shadow-xl transition-all cursor-pointer"
                      >
                        <MessageSquare className="w-4 h-4 text-emerald-100" />
                        <span>Send Details to Admin WhatsApp (82208 53392)</span>
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => handleDownload(checkoutItem)}
                      className="w-full py-3 px-4 rounded-xl bg-brand-navy hover:bg-slate-900 text-brand-yellow font-black text-xs flex items-center justify-center gap-2 shadow-md transition-transform hover:scale-101 cursor-pointer"
                    >
                      <Download className="w-4 h-4" />
                      <span>Download PDF Again</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setCheckoutItem(null)}
                      className="w-full py-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-bold text-slate-700 cursor-pointer"
                    >
                      Done / Close
                    </button>
                  </div>
                </div>
              ) : (
                /* Payment Form */
                <form onSubmit={handleProcessPayment} className="space-y-4">
                  {/* Price Banner */}
                  <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 flex items-center justify-between">
                    <div>
                      <p className="text-[11px] font-bold text-amber-800 uppercase tracking-wider">Item Selected</p>
                      <p className="text-sm font-extrabold text-slate-900 line-clamp-1">{checkoutItem.title}</p>
                    </div>
                    <div className="text-right">
                      <span className="text-[11px] text-slate-500 block">Total Amount</span>
                      <span className="text-2xl font-black text-brand-navy">₹{checkoutItem.price}</span>
                    </div>
                  </div>

                  {/* Customer Information */}
                  <div className="space-y-3">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">Parent / Learner Name</label>
                      <input
                        type="text"
                        placeholder="Enter your name (e.g. Parent)"
                        value={buyerName}
                        onChange={e => setBuyerName(e.target.value)}
                        className="w-full p-2.5 text-xs rounded-xl border border-slate-200 font-semibold focus:outline-none focus:ring-2 focus:ring-brand-yellow"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">Email Address (to receive access)</label>
                      <input
                        type="email"
                        placeholder="Enter your email address"
                        value={buyerEmail}
                        onChange={e => setBuyerEmail(e.target.value)}
                        className="w-full p-2.5 text-xs rounded-xl border border-slate-200 font-semibold focus:outline-none focus:ring-2 focus:ring-brand-yellow"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">WhatsApp / Phone Number</label>
                      <input
                        type="tel"
                        placeholder="Enter WhatsApp / phone number"
                        value={buyerPhone}
                        onChange={e => setBuyerPhone(e.target.value)}
                        className="w-full p-2.5 text-xs rounded-xl border border-slate-200 font-semibold focus:outline-none focus:ring-2 focus:ring-brand-yellow"
                      />
                    </div>
                  </div>

                  {/* Payment Method Selector */}
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">Select Payment Method</label>
                    <div className="grid grid-cols-3 gap-2">
                      <button
                        type="button"
                        onClick={() => setPaymentMethod('UPI')}
                        className={`p-2.5 rounded-xl border text-xs font-bold flex flex-col items-center gap-1 transition-all cursor-pointer ${
                          paymentMethod === 'UPI'
                            ? 'border-brand-navy bg-brand-navy text-brand-yellow shadow-md'
                            : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        <QrCode className="w-4 h-4" />
                        <span>UPI / QR</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setPaymentMethod('CARD')}
                        className={`p-2.5 rounded-xl border text-xs font-bold flex flex-col items-center gap-1 transition-all cursor-pointer ${
                          paymentMethod === 'CARD'
                            ? 'border-brand-navy bg-brand-navy text-brand-yellow shadow-md'
                            : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        <CreditCard className="w-4 h-4" />
                        <span>Card</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setPaymentMethod('NETBANKING')}
                        className={`p-2.5 rounded-xl border text-xs font-bold flex flex-col items-center gap-1 transition-all cursor-pointer ${
                          paymentMethod === 'NETBANKING'
                            ? 'border-brand-navy bg-brand-navy text-brand-yellow shadow-md'
                            : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        <ShieldCheck className="w-4 h-4" />
                        <span>NetBanking</span>
                      </button>
                    </div>
                    {/* Academy Details Display */}
                    {paymentMethod === 'UPI' && (
                      <div className="space-y-3 pt-1">
                        {/* 1. PRIMARY BUTTON: Direct Redirect to Customer's UPI App */}
                        <button
                          type="button"
                          onClick={() => handleLaunchUpiApp(checkoutItem)}
                          className="w-full py-3.5 px-4 rounded-2xl bg-gradient-to-r from-emerald-600 via-emerald-500 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white font-extrabold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-lg hover:shadow-xl transition-all cursor-pointer animate-pulse"
                        >
                          <Smartphone className="w-4 h-4 text-emerald-100" />
                          <span>Pay ₹{checkoutItem.price} via UPI App (GPay / PhonePe / Paytm)</span>
                          <ArrowRight className="w-4 h-4" />
                        </button>

                        {/* 2. Active Verification Card after UPI App is Launched */}
                        {isWaitingForUpi && (
                          <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-300 text-xs space-y-3 animate-in fade-in">
                            <div className="flex items-center justify-between pb-2 border-b border-emerald-200">
                              <div className="flex items-center gap-2 font-black text-emerald-900">
                                <Smartphone className="w-4 h-4 text-emerald-600" />
                                <span>UPI App Launched</span>
                              </div>
                              <span className="text-[10px] bg-emerald-200 text-emerald-900 font-extrabold px-2 py-0.5 rounded-full">
                                Amount: ₹{checkoutItem.price}
                              </span>
                            </div>

                            {justReturnedFromUpi && (
                              <div className="p-2.5 rounded-xl bg-white border border-emerald-300 text-[11px] font-bold text-emerald-800 flex items-center gap-2">
                                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                                <span>Welcome back from your UPI app! Enter your 12-digit UTR receipt number below:</span>
                              </div>
                            )}

                            <p className="text-[11px] text-slate-600 leading-relaxed">
                              Complete the payment in <strong>Google Pay, PhonePe, or Paytm</strong>, then enter the <strong>12-digit UTR / UPI Reference Number</strong> from your payment receipt to verify and download:
                            </p>

                            <div className="space-y-1">
                              <input
                                type="text"
                                placeholder="Enter 12-digit UTR (e.g. 402918471920)"
                                value={userUtr}
                                onChange={e => {
                                  setUserUtr(e.target.value);
                                  setUtrError('');
                                }}
                                className="w-full h-11 px-3.5 rounded-xl border border-emerald-300 bg-white font-mono text-xs font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500 placeholder:font-sans placeholder:font-normal"
                              />
                              {utrError && <p className="text-[11px] text-rose-500 font-bold">{utrError}</p>}
                            </div>

                            <button
                              type="button"
                              onClick={handleVerifyUtrAndDownload}
                              disabled={isProcessingPayment}
                              className="w-full py-3 px-4 rounded-xl bg-brand-navy hover:bg-slate-900 text-brand-yellow font-black text-xs flex items-center justify-center gap-2 shadow-md hover:scale-101 transition-all cursor-pointer disabled:opacity-50"
                            >
                              {isProcessingPayment ? (
                                <>
                                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                                  <span>Verifying &amp; Downloading...</span>
                                </>
                              ) : (
                                <>
                                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                                  <span>Verify UTR &amp; Download PDF Now</span>
                                </>
                              )}
                            </button>
                          </div>
                        )}

                        {/* 3. Scan QR Code & Manual Details for Desktop Users */}
                        <div className="p-3.5 rounded-2xl bg-amber-50/70 border border-amber-200 text-xs space-y-2">
                          <div className="flex flex-col sm:flex-row items-center gap-3">
                            <img
                              src={`https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=${encodeURIComponent(`upi://pay?pa=srsraju1997@oksbi&pn=Vijis%20Kids%20Academy&am=${checkoutItem.price}&cu=INR&tn=${encodeURIComponent('Vijis Kids Academy - ' + checkoutItem.title.slice(0, 24))}`)}&color=12-33-68&bgcolor=255-255-255&margin=1`}
                              alt="UPI QR Code"
                              className="w-22 h-22 rounded-xl border border-amber-200 bg-white p-1 shrink-0 shadow-xs"
                            />
                            <div className="space-y-1 text-slate-700 text-center sm:text-left">
                              <p className="font-extrabold text-brand-navy text-xs">Or Scan QR from Any Phone Camera / UPI App</p>
                              <p className="text-[11px]">GPay / PhonePe / Paytm: <strong>7094736395</strong></p>
                              <p className="text-[11px]">UPI ID: <strong className="text-brand-navy font-mono">srsraju1997@oksbi</strong></p>
                              <p className="text-[10px] text-slate-500">Payee: Vijis Kids Academy</p>
                            </div>
                          </div>
                        </div>

                        {/* 4. Manual UTR Field if scanning QR code or paying separately */}
                        {!isWaitingForUpi && (
                          <div className="space-y-1">
                            <label className="block text-[11px] font-bold text-slate-700">
                              12-Digit UPI UTR / Transaction Reference Number *
                            </label>
                            <input
                              type="text"
                              placeholder="e.g. 402918471920 (from GPay / PhonePe / Paytm receipt)"
                              value={userUtr}
                              onChange={e => {
                                setUserUtr(e.target.value);
                                setUtrError('');
                              }}
                              className="w-full p-2.5 text-xs rounded-xl border border-slate-200 font-mono font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-brand-yellow placeholder:font-sans placeholder:font-normal"
                            />
                            {utrError && <p className="text-[11px] text-rose-500 font-bold">{utrError}</p>}
                          </div>
                        )}
                      </div>
                    )}

                    {paymentMethod === 'CARD' && (
                      <div className="mt-2.5 p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs space-y-2">
                        <div className="flex items-center gap-1.5 font-black text-emerald-900">
                          <ShieldCheck className="w-4 h-4 text-emerald-700" />
                          <span>PayU 100% Secure Checkout (Cards / UPI / NetBanking)</span>
                        </div>
                        <p className="text-[11px] text-slate-600 leading-relaxed">
                          Pay instantly with Credit/Debit cards (Visa, MasterCard, RuPay), any UPI app, or 50+ NetBanking banks. Auto-confirmed with instant PDF download.
                        </p>
                        <button
                          type="button"
                          onClick={() => {
                            setCheckoutItem(null);
                            handleDirectPayU(checkoutItem, buyerName, buyerEmail, buyerPhone);
                          }}
                          className="w-full py-2.5 px-3 rounded-xl bg-brand-navy hover:bg-slate-900 text-brand-yellow font-black text-xs flex items-center justify-center gap-1.5 cursor-pointer shadow-md transition-transform hover:scale-101"
                        >
                          <CreditCard className="w-4 h-4 text-emerald-400" />
                          <span>Continue to PayU Online Checkout</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>

                      </div>
                    )}

                    {paymentMethod === 'NETBANKING' && (
                      <div className="mt-2.5 p-3 rounded-xl bg-blue-50 border border-blue-200 text-xs space-y-1">
                        <p className="font-extrabold text-brand-navy">SBI Bank Transfer Details:</p>
                        <p className="text-[11px] text-slate-700">Account: <strong>38716292422</strong> • IFSC: <strong>SBIN0071004</strong></p>
                        <p className="text-[11px] text-slate-700">Name: <strong>Sivambiga Raju</strong> • State Bank of India</p>
                      </div>
                    )}

                      <div className="mt-2 text-right">
                        <button
                          type="button"
                          onClick={() => {
                            setCheckoutItem(null);
                            handleDirectPayU(checkoutItem, buyerName, buyerEmail, buyerPhone);
                          }}
                          className="text-[11px] font-bold text-brand-orange hover:text-orange-700 inline-flex items-center gap-1 cursor-pointer"
                        >
                          <span>Pay ₹{checkoutItem.price} via PayU Secure Gateway</span>
                          <ArrowRight className="w-3 h-3" />
                        </button>
                      </div>

                  </div>

                  {/* Trust Badge */}
                  <div className="flex items-center gap-2 p-3 bg-slate-50 rounded-xl text-[11px] text-slate-600 border border-slate-100">
                    <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>Instant access unlock with verified official PDF watermark.</span>
                  </div>

                  {/* Actions */}
                  <div className="pt-2 flex gap-3">
                    <button
                      type="button"
                      onClick={() => setCheckoutItem(null)}
                      className="px-4 py-3 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={isProcessingPayment}
                      className="flex-1 py-3 px-6 rounded-2xl bg-brand-navy hover:bg-slate-900 text-brand-yellow font-black text-xs sm:text-sm flex items-center justify-center gap-2 shadow-lg transition-transform hover:scale-105 cursor-pointer disabled:opacity-50"
                    >
                      {isProcessingPayment ? (
                        <span>Processing Payment...</span>
                      ) : (
                        <>
                          <span>Pay ₹{checkoutItem.price} &amp; Download</span>
                          <ArrowRight className="w-4 h-4" />
                        </>
                      )}
                    </button>
                  </div>
                </form>
              )}
            </motion.div>
          </div>
        )}
      </AnimatePresence>,
      document.body
    )}

      {/* ======================================================================= */}
      {/* MODAL 2: NOTE PREVIEW MODAL (Portaled to body to prevent stacking context bleed) */}
      {/* ======================================================================= */}
      {typeof document !== 'undefined' && createPortal(
        <AnimatePresence>
          {previewItem && (
            <div 
              className="fixed inset-0 z-[9999] bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto"
              onClick={(e) => {
                if (e.target === e.currentTarget) {
                  setPreviewItem(null);
                }
              }}
            >
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="bg-white rounded-3xl max-w-xl w-full p-6 sm:p-8 shadow-2xl space-y-5 my-8 max-h-[90vh] overflow-y-auto border border-slate-100 relative z-10"
              >
              <div className="flex justify-between items-start border-b border-slate-100 pb-4">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-black text-brand-orange uppercase tracking-wider">Phonics Study Resource</span>
                    {(previewItem.price || 0) > 0 ? (
                      <span className="text-xs font-black bg-amber-100 text-amber-800 px-2 py-0.5 rounded-full">
                        ₹{previewItem.price}
                      </span>
                    ) : (
                      <span className="text-xs font-black bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-full">
                        FREE
                      </span>
                    )}
                  </div>
                  <h3 className="text-xl font-black text-slate-900 mt-1">{previewItem.title}</h3>
                </div>
                <button
                  onClick={() => setPreviewItem(null)}
                  className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 font-bold flex items-center justify-center cursor-pointer"
                >
                  ✕
                </button>
              </div>

              <div className="space-y-3 text-xs text-slate-700 bg-slate-50 p-5 rounded-2xl border border-slate-100">
                <p className="font-semibold leading-relaxed text-slate-800 text-sm">
                  {previewItem.description || 'Verified Phonics teaching document provided by Vijis Kids Academy.'}
                </p>

                <div className="grid grid-cols-2 gap-3 pt-3 border-t border-slate-200 text-xs">
                  <div>Category: <strong className="text-slate-900">{previewItem.category.replace(/_/g, ' ')}</strong></div>
                  <div>Format: <strong className="text-slate-900">{previewItem.fileName.split('.').pop()?.toUpperCase()}</strong></div>
                  <div>Price: <strong className="text-brand-orange">{(previewItem.price || 0) > 0 ? `₹${previewItem.price}` : 'Free'}</strong></div>
                  <div>File Size: <strong className="text-slate-900">{formatFileSize(previewItem.sizeBytes)}</strong></div>
                </div>

                {previewItem.id === 'res-jolly-phonics-decodable-stories-99' && (
                  <div className="mt-3 p-3.5 rounded-xl bg-amber-500/10 border border-amber-200 text-xs space-y-2">
                    <div className="flex items-center justify-between pb-1.5 border-b border-amber-200/60">
                      <span className="font-extrabold text-brand-navy">19-Page Decodable Stories Booklet:</span>
                      <span className="text-[10px] bg-amber-100 text-amber-900 font-black px-2 py-0.5 rounded-full">₹{previewItem.price} ONLY</span>
                    </div>
                    <div className="space-y-1 text-slate-700 font-medium text-[11px]">
                      <div>• <strong>Group 1 Sounds (s, a, t, i, p, n):</strong> 5 Stories (The Napping Cat, Pip, Ants sit, etc.)</div>
                      <div>• <strong>Group 2 Sounds (c, k, e, h, r, m, d):</strong> 3 Stories (A red hen, Mack is a dog, The cat sat)</div>
                      <div>• <strong>Groups 1 &amp; 2 Sounds Combined:</strong> 10 Stories (The Red Hen, Mud, Sam's desk &amp; rocket)</div>
                      <div>• <strong>Group 3 Sounds (g, o, u, l, f, b):</strong> 4 Stories (A big bug, Bob is a dog, A gull, Big bog)</div>
                      <div>• <strong>Groups 1, 2 &amp; 3 Combined:</strong> 6 Stories (Little duck in fog, Ben the king of the mud)</div>
                      <div>• <strong>Groups 1 to 4 Sounds:</strong> 6 Stories (Goat on road, Green bee, Rain on a train, Storm)</div>
                      <div>• <strong>Groups 1 to 5 Sounds:</strong> 6 Stories (Moon &amp; zoo, Flying book, Zack's space rocket)</div>
                      <div>• <strong>Groups 1 to 6 Sounds:</strong> 8 Stories (Rich dog Chip, Fish dish, Thin moth Seth, Throne)</div>
                      <div>• <strong>Groups 1 to 7 Sounds (Full 42 Sounds):</strong> 6 Stories (Quick duck, Shiny coin, The Queen &amp; owl)</div>
                    </div>
                  </div>
                )}

                {previewItem.id === 'res-jolly-phonics-long-vowel-sounds' && (
                  <div className="mt-3 p-3.5 rounded-xl bg-amber-500/10 border border-amber-200 text-xs space-y-2">
                    <div className="flex items-center justify-between pb-1.5 border-b border-amber-200/60">
                      <span className="font-extrabold text-brand-navy">5-Page Jolly Phonics Reference Included:</span>
                      <span className="text-[10px] bg-emerald-100 text-emerald-800 font-black px-2 py-0.5 rounded-full">FREE ACCESS</span>
                    </div>
                    <div className="space-y-1 text-slate-700 font-medium text-[11px]">
                      <div>• <strong>Long "a" (9 spellings):</strong> a, ai, ay, ei, ey, a_e, ea, eigh, aigh</div>
                      <div>• <strong>Long "i" (11 spellings):</strong> i, y, i_e, igh, ie, ign, y_e, -ld/-nd, ye, uy, ui</div>
                      <div>• <strong>Long "o" (9 spellings):</strong> o, oa, ow, o_e, oe, ough, ou, -ld/-st/-lt, oo</div>
                      <div>• <strong>Long "e" (10 spellings):</strong> e, ee, ea, e_e, ie, ey, ei, i, eo, y</div>
                      <div>• <strong>Long "u" &amp; Diphthongs:</strong> u, ue, u_e, ew, ui, eu, ou, etc. with full word examples</div>
                    </div>
                  </div>
                )}
              </div>

              <div className="p-4 rounded-2xl border border-dashed border-amber-300 text-center space-y-1.5 bg-amber-50/50">
                <Printer className="w-7 h-7 text-brand-navy mx-auto" />
                <p className="text-xs font-bold text-slate-800">Printable &amp; High-Resolution Document</p>
                <p className="text-[11px] text-slate-500">Educational content prepared for students, teachers, and parents.</p>
              </div>

              <div className="flex gap-3 justify-end pt-2">
                <button
                  type="button"
                  onClick={() => setPreviewItem(null)}
                  className="px-5 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 text-xs font-bold transition-colors cursor-pointer"
                >
                  Close / Exit
                </button>

                {(previewItem.price || 0) > 0 && !unlockedTokens[previewItem.id] ? (
                  <button
                    type="button"
                    onClick={() => {
                      const item = previewItem;
                      setPreviewItem(null);
                      handleOpenCheckout(item);
                    }}
                    className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-brand-yellow hover:bg-amber-400 text-brand-navy text-xs font-black shadow-md cursor-pointer transition-all hover:scale-105"
                  >
                    <CreditCard className="w-4 h-4" />
                    <span>Pay ₹{previewItem.price} &amp; Download</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      handleDownload(previewItem);
                      setPreviewItem(null);
                    }}
                    className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-brand-navy hover:bg-slate-900 text-brand-yellow text-xs font-black shadow-md cursor-pointer transition-all hover:scale-105"
                  >
                    <Download className="w-4 h-4" />
                    <span>Download File</span>
                  </button>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>,
      document.body
    )}
    </section>
  );
};
