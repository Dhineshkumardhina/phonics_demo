import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';

import { motion, AnimatePresence } from 'framer-motion';
import {
  Search,
  BookOpen,
  FileCheck,
  Package,
  ArrowRight,
  Eye,
  Download,
  ShoppingBag,
  ShoppingCart,
  Plus,
  Minus,
  Trash2,
  X,
  CreditCard,
  Phone,
  FileText,
  Lock,
  ChevronRight,
  Star,
  QrCode,
  Smartphone,
  CheckCircle2,
  MessageSquare,
  RefreshCw,
} from 'lucide-react';
import { ResourceService, type PublicResourceItem } from '../../services/resourceService';
import { PaymentService } from '../../services/paymentService';


export interface CartItem {
  id: string;
  title: string;
  price: number;
  quantity: number;
  itemType?: 'DOCUMENT' | 'PRODUCT';
  imageUrl?: string;
  badge?: string;
  category?: string;
  fileName?: string;
}

export const PublicProductsPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  void searchParams; // retained for future use


  const [resources, setResources] = useState<PublicResourceItem[]>(() => {
    return ResourceService.getLocalResources();
  });
  const [loading, setLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');

  // Cart State (stored in localStorage)
  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const stored = localStorage.getItem('vka_cart');
      return stored ? JSON.parse(stored) : [];
    } catch {
      return [];
    }
  });
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isCheckingOutCart, setIsCheckingOutCart] = useState(false);
  const [cartNotice, setCartNotice] = useState<string | null>(null);

  // Sync cart to localStorage
  useEffect(() => {
    try {
      localStorage.setItem('vka_cart', JSON.stringify(cart));
    } catch {}
  }, [cart]);

  const totalCartCount = useMemo(() => cart.reduce((sum, i) => sum + i.quantity, 0), [cart]);
  const totalCartAmount = useMemo(() => cart.reduce((sum, i) => sum + (i.price || 0) * i.quantity, 0), [cart]);

  const addToCart = (item: PublicResourceItem) => {
    const price = item.price || 0;
    setCart((prev) => {
      const existing = prev.find((i) => i.id === item.id);
      if (existing) {
        return prev.map((i) => (i.id === item.id ? { ...i, quantity: i.quantity + 1 } : i));
      }
      return [
        ...prev,
        {
          id: item.id,
          title: item.title,
          price,
          quantity: 1,
          itemType: item.itemType,
          imageUrl: item.imageUrl,
          badge: item.badge,
          category: item.category,
          fileName: item.fileName,
        },
      ];
    });

    setCartNotice(`Added "${item.title.slice(0, 30)}..." to Cart!`);
    setTimeout(() => setCartNotice(null), 3000);
  };

  const updateQuantity = (id: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((i) => {
          if (i.id === id) {
            const newQty = i.quantity + delta;
            return newQty > 0 ? { ...i, quantity: newQty } : null;
          }
          return i;
        })
        .filter(Boolean) as CartItem[]
    );
  };

  const removeFromCart = (id: string) => {
    setCart((prev) => prev.filter((i) => i.id !== id));
  };

  const clearCart = () => {
    setCart([]);
  };

  const getItemCartQuantity = (id: string) => {
    const found = cart.find((i) => i.id === id);
    return found ? found.quantity : 0;
  };

  // Modals
  const [selectedPreviewItem, setSelectedPreviewItem] = useState<PublicResourceItem | null>(null);
  const [buyModalItem, setBuyModalItem] = useState<PublicResourceItem | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  // Buy Modal Form Fields (Digital Delivery: Name, Phone, Email)
  const navigate = useNavigate();
  const [buyerName, setBuyerName] = useState('');
  const [buyerPhone, setBuyerPhone] = useState('');
  const [buyerEmail, setBuyerEmail] = useState('');
  const [buyPaymentMethod, setBuyPaymentMethod] = useState<'UPI' | 'ONLINE'>('UPI');
  const [buyerUtr, setBuyerUtr] = useState('');
  const [buySuccessData, setBuySuccessData] = useState<{
    title: string;
    txnRef: string;
    downloadUrl: string;
    downloadToken: string;
    itemId: string;
    adminWhatsappLink?: string;
  } | null>(null);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [isProceeding, setIsProceeding] = useState(false);

  const loadItems = useCallback(async () => {
    setLoading(true);
    try {
      const data = await ResourceService.fetchPublicResources();
      setResources(data || []);
    } catch {
      setResources(ResourceService.getLocalResources());
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    document.title = 'Phonics Worksheets & Study Notes | Vijis Kids Academy';
    loadItems();

    const handleUpdate = () => {
      setResources(ResourceService.getLocalResources());
    };

    window.addEventListener('vka_resources_updated', handleUpdate);
    window.addEventListener('resourcesUpdated', handleUpdate);
    window.addEventListener('storage', handleUpdate);

    return () => {
      window.removeEventListener('vka_resources_updated', handleUpdate);
      window.removeEventListener('resourcesUpdated', handleUpdate);
      window.removeEventListener('storage', handleUpdate);
    };
  }, [loadItems]);

  // Prevent background scroll and allow Escape key to exit any open modal
  useEffect(() => {
    if (selectedPreviewItem || buyModalItem || isCheckingOutCart || isCartOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSelectedPreviewItem(null);
        setBuyModalItem(null);
        setIsCheckingOutCart(false);
        setIsCartOpen(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [selectedPreviewItem, buyModalItem, isCheckingOutCart, isCartOpen]);

  // Filter items into Documents & Study Notes
  const documents = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return resources.filter((item) => {
      // Exclude physical products
      if (item.itemType === 'PRODUCT' || item.category === 'STUDY_KIT' || item.badge?.includes('PHYSICAL')) {
        return false;
      }
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.description?.toLowerCase().includes(q) ||
        item.category?.toLowerCase().includes(q)
      );
    });
  }, [resources, searchTerm]);

  const handleDownloadFree = async (item: PublicResourceItem) => {
    setDownloadingId(item.id);
    const downloadUrl = ResourceService.getPublicDownloadUrl(item.id);

    try {
      const res = await fetch(downloadUrl);
      if (res.ok) {
        const blob = await res.blob();
        const blobUrl = window.URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = blobUrl;
        link.download = item.fileName || `${item.title}.pdf`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        setTimeout(() => window.URL.revokeObjectURL(blobUrl), 3000);
      } else {
        window.location.href = downloadUrl;
      }
    } catch {
      window.location.href = downloadUrl;
    } finally {
      setTimeout(() => setDownloadingId(null), 1000);
    }
  };

  const handleOpenBuyModal = (item: PublicResourceItem) => {
    setBuyModalItem(item);
    setIsCheckingOutCart(false);
    setBuySuccessData(null);
    setBuyerUtr('');
    setFormErrors({});
  };

  const handleOpenCartCheckout = () => {
    if (cart.length === 0) return;
    setBuyModalItem(null);
    setIsCheckingOutCart(true);
    setIsCartOpen(false);
    setBuySuccessData(null);
    setBuyerUtr('');
    setFormErrors({});
  };

  const validateForm = () => {
    const errors: Record<string, string> = {};
    if (!buyerName.trim() || buyerName.trim().length < 2) {
      errors.buyerName = 'Please enter your full name';
    }
    if (!buyerPhone.trim() || !/^\+?[0-9\s-]{10,15}$/.test(buyerPhone.trim())) {
      errors.buyerPhone = 'Please enter a valid 10-digit mobile / WhatsApp number';
    }
    if (buyPaymentMethod === 'UPI' && (!buyerUtr.trim() || buyerUtr.trim().length < 4)) {
      errors.buyerUtr = 'Please enter the transaction reference / UTR number from your payment app';
    }
    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleProceedToPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateForm()) return;
    if (!buyModalItem && !isCheckingOutCart) return;

    setIsProceeding(true);

    const isCart = isCheckingOutCart && !buyModalItem;
    const totalAmount = isCart ? totalCartAmount : (buyModalItem?.price || 0);
    const itemId = isCart ? 'cart-order' : (buyModalItem?.id || '');
    const itemTitle = isCart
      ? `Cart Order (${cart.map((i) => `${i.title} x${i.quantity}`).join(', ')})`
      : (buyModalItem?.title || '');
    const itemType = isCart ? 'PRODUCT' : ((buyModalItem?.itemType || 'DOCUMENT') as any);
    const cartItems = isCart ? cart : undefined;

    // 1. UPI Payment flow: Instant verification, automatic document download, and Admin WhatsApp dispatch
    if (buyPaymentMethod === 'UPI') {
      try {
        const res = await ResourceService.purchaseResource(itemId, {
          buyerName: buyerName.trim(),
          buyerEmail: buyerEmail.trim(),
          buyerPhone: buyerPhone.trim(),
          paymentMethod: 'UPI',
          transactionReference: buyerUtr.trim(),
        });

        const adminWa = res.adminWhatsappLink || `https://wa.me/918220853392?text=${encodeURIComponent(
          `🔔 *New Phonics Document Purchase!*\n\n` +
          `📚 *Document:* ${itemTitle}\n` +
          `💰 *Amount:* ₹${totalAmount}\n` +
          `👤 *Buyer:* ${buyerName.trim()}\n` +
          `📱 *Phone:* ${buyerPhone.trim()}\n` +
          `🔖 *UTR:* ${buyerUtr.trim()}\n` +
          `📥 *File Access:* Auto-Downloaded\n\n` +
          `Recorded in Vijis Kids Academy Admin Panel.`
        )}`;

        setBuySuccessData({
          title: itemTitle,
          txnRef: buyerUtr.trim(),
          downloadUrl: res.downloadUrl,
          downloadToken: res.downloadToken,
          itemId,
          adminWhatsappLink: adminWa,
        });

        // Trigger automatic document download
        const dlUrl = res.downloadUrl;
        try {
          const dlRes = await fetch(dlUrl);
          if (dlRes.ok) {
            const blob = await dlRes.blob();
            const blobUrl = window.URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = blobUrl;
            link.download = `${itemTitle.replace(/[/\\?%*:|"<>]/g, '-').trim()}.pdf`;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            setTimeout(() => window.URL.revokeObjectURL(blobUrl), 3000);
          } else {
            window.location.href = dlUrl;
          }
        } catch {
          window.location.href = dlUrl;
        }

        if (isCart) clearCart();

        // Open Admin WhatsApp in a new tab
        try {
          window.open(adminWa, '_blank');
        } catch {}
      } catch (err: any) {
        alert(err.message || 'Payment submission failed. Please verify your UTR and try again.');
      } finally {
        setIsProceeding(false);
      }
      return;
    }

    // 2. Online Gateway (PayU) flow with automatic fallback to full checkout
    try {
      const orderRes = await PaymentService.createPayUOrder({
        itemId,
        itemType,
        itemTitle,
        amount: totalAmount,
        cartItems,
        participantName: buyerName.trim(),
        email: buyerEmail.trim() || undefined,
        phone: buyerPhone.trim(),
      });

      setBuyModalItem(null);
      setIsCheckingOutCart(false);

      // Redirect directly to PayU gateway
      PaymentService.redirectToPayUGateway(orderRes.data.actionUrl, orderRes.data.params);
    } catch {
      // Fallback: navigate directly to CheckoutPage where all payment options are supported
      setIsProceeding(false);
      setBuyModalItem(null);
      setIsCheckingOutCart(false);
      navigate(
        `/checkout?item=${encodeURIComponent(itemId)}&name=${encodeURIComponent(buyerName.trim())}&phone=${encodeURIComponent(buyerPhone.trim())}&email=${encodeURIComponent(buyerEmail.trim())}&amount=${totalAmount}&itemTitle=${encodeURIComponent(itemTitle)}`
      );
    }
  };


  // Card renderer shared between sections
  const renderItemCard = (item: PublicResourceItem) => {
    const isProduct = item.itemType === 'PRODUCT' || ['STUDY_KIT', 'PRODUCT', 'WORKBOOK', 'FLASHCARD'].includes(item.category);
    const price = item.price || 0;
    const isFree = price === 0;

    return (
      <motion.div
        key={item.id}
        layout
        initial={{ opacity: 0, y: 15 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25 }}
        className="bg-white rounded-2xl border border-slate-200 hover:border-brand-orange/50 shadow-sm hover:shadow-lg transition-all duration-300 flex flex-col overflow-hidden group"
      >
        {/* Thumbnail */}
        <div className="relative aspect-[4/3] bg-slate-100 overflow-hidden">
          {item.imageUrl ? (
            <img
              src={item.imageUrl}
              alt={item.title}
              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
              loading="lazy"
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-slate-100 to-amber-50 p-6 text-center">
              {isProduct ? (
                <Package className="w-16 h-16 text-brand-orange/50 mb-2" />
              ) : (
                <FileCheck className="w-16 h-16 text-brand-navy/40 mb-2" />
              )}
              <span className="text-xs font-black text-slate-400 uppercase tracking-wider">{item.category}</span>
            </div>
          )}

          {/* Badges */}
          <div className="absolute top-3 left-3 flex flex-col gap-1.5">
            {item.badge && (
              <span className="text-[10px] font-extrabold px-2.5 py-0.5 rounded-full bg-white/95 text-brand-navy shadow-sm border border-slate-200">
                {item.badge}
              </span>
            )}
          </div>

          {/* Price tag */}
          <div className="absolute top-3 right-3">
            <span className={`text-xs font-black px-3 py-1.5 rounded-full shadow-md ${
              isFree
                ? 'bg-emerald-500 text-white'
                : 'bg-brand-navy text-brand-yellow border border-brand-yellow/30'
            }`}>
              {isFree ? 'FREE' : `₹${price}`}
            </span>
          </div>
        </div>

        {/* Body */}
        <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
          <div>
            <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">
              {isFree ? (
                <>
                  <Download className="w-3.5 h-3.5 text-emerald-500" />
                  <span>Free Download</span>
                </>
              ) : (
                <>
                  <Lock className="w-3.5 h-3.5 text-blue-500" />
                  <span>Verified Study Material</span>
                </>
              )}
            </div>

            <h3 className="text-base font-black text-brand-navy group-hover:text-brand-orange transition-colors line-clamp-2 leading-snug">
              {item.title}
            </h3>

            <p className="mt-1.5 text-xs text-slate-500 font-medium line-clamp-2 leading-relaxed">
              {item.description || 'Verified phonics study resource created by Viji Kids Academy.'}
            </p>
          </div>

          {/* Actions */}
          <div className="pt-3 border-t border-slate-100 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-base font-black text-slate-900">
                {isFree ? <span className="text-emerald-600">Free</span> : `₹${price}`}
              </span>
              <span className="text-[11px] font-semibold text-slate-500 bg-slate-100 px-2.5 py-1 rounded-md">
                {item.downloadCount ? `${item.downloadCount} downloads` : 'Instant PDF Access'}
              </span>
            </div>

            <div className="flex items-center gap-2">
              {isFree ? (
                <button
                  type="button"
                  onClick={() => handleDownloadFree(item)}
                  disabled={downloadingId === item.id}
                  className="flex-1 py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs flex items-center justify-center gap-2 transition-all shadow-sm cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  {downloadingId === item.id ? 'Downloading...' : 'Download Free'}
                </button>
              ) : (
                <>
                  {getItemCartQuantity(item.id) > 0 ? (
                    <div className="flex-1 flex items-center justify-between bg-slate-100 rounded-xl px-2 py-1.5 border border-slate-300">
                      <button
                        type="button"
                        onClick={() => updateQuantity(item.id, getItemCartQuantity(item.id) - 1)}
                        className="w-7 h-7 rounded-lg bg-white border border-slate-200 flex items-center justify-center font-black hover:bg-slate-200 cursor-pointer transition-colors"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <span className="text-xs font-black text-brand-navy px-1">{getItemCartQuantity(item.id)} in cart</span>
                      <button
                        type="button"
                        onClick={() => addToCart(item)}
                        className="w-7 h-7 rounded-lg bg-brand-orange text-white flex items-center justify-center font-black hover:bg-orange-600 cursor-pointer transition-colors"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => addToCart(item)}
                      className="flex-1 py-2.5 px-3 rounded-xl bg-brand-navy hover:bg-slate-900 text-white font-black text-xs flex items-center justify-center gap-1.5 transition-all shadow-sm cursor-pointer"
                    >
                      <ShoppingCart className="w-3.5 h-3.5 text-brand-yellow" />
                      Add to Cart
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => handleOpenBuyModal(item)}
                    className="py-2.5 px-3 rounded-xl bg-brand-orange hover:bg-orange-600 text-white font-black text-xs flex items-center justify-center gap-1 transition-all shadow-sm cursor-pointer"
                    title="Buy Now"
                  >
                    <ShoppingBag className="w-3.5 h-3.5" />
                    Buy
                  </button>
                </>
              )}

              <button
                type="button"
                onClick={() => setSelectedPreviewItem(item)}
                className="p-2.5 rounded-xl border border-slate-200 hover:bg-slate-100 text-slate-500 transition-colors cursor-pointer"
                title="View Details"
              >
                <Eye className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      </motion.div>
    );
  };

  return (
    <div className="min-h-screen bg-[#f8f9fb] flex flex-col font-sans">
      {/* ── Hero Banner ── */}
      <section className="bg-gradient-to-br from-[#0d1b3e] via-[#132244] to-[#1a2f5e] text-white pt-14 pb-10 px-4 sm:px-6 lg:px-8 relative overflow-hidden">
        <div className="absolute top-0 right-1/4 w-72 h-72 bg-yellow-400/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 left-10 w-56 h-56 bg-orange-400/10 rounded-full blur-3xl pointer-events-none" />

        <div className="max-w-5xl mx-auto relative z-10 space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-yellow-400/20 text-yellow-300 text-xs font-black uppercase tracking-wider border border-yellow-400/30">
              <Star className="w-3.5 h-3.5" /> Official Academy Store
            </span>
          </div>

          <h1 className="text-3xl sm:text-4xl font-black tracking-tight leading-tight">
            Phonics Study Notes &amp; Worksheets
          </h1>
          <p className="text-slate-300 text-sm sm:text-base max-w-2xl leading-relaxed">
            Download verified Jolly Phonics worksheets, sound charts, decodable stories, and comprehensive reading guides for parents, tutors, and kids.
          </p>

          {/* Search */}
          <div className="max-w-xl pt-2">
            <div className="relative flex items-center">
              <Search className="w-4 h-4 text-slate-400 absolute left-4 pointer-events-none" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search worksheets, sound charts, decodable stories..."
                className="w-full pl-11 pr-4 py-3 rounded-xl bg-white text-slate-900 font-semibold placeholder-slate-400 text-sm shadow-lg focus:outline-none focus:ring-2 focus:ring-yellow-400"
              />
              {searchTerm && (
                <button
                  type="button"
                  onClick={() => setSearchTerm('')}
                  className="absolute right-4 text-xs font-bold text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  Clear
                </button>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* ── Cart bar ── */}
      <div className="sticky top-0 z-30 bg-white border-b border-slate-200 shadow-xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2.5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2 text-xs text-slate-600 font-semibold">
            <span className="flex items-center gap-1.5 text-brand-navy font-bold">
              <FileText className="w-3.5 h-3.5 text-blue-600" /> Study Notes &amp; Worksheets
            </span>
            <span className="bg-slate-100 text-slate-600 px-2 py-0.5 rounded-full font-bold">{documents.length} items</span>
          </div>

          <button
            type="button"
            onClick={() => setIsCartOpen(true)}
            className="relative inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-brand-navy hover:bg-slate-900 text-white font-extrabold text-xs shadow-md hover:shadow-lg transition-all cursor-pointer border border-yellow-400/30"
            title="View Cart"
          >
            <ShoppingCart className="w-4 h-4 text-yellow-400" />
            <span>Cart</span>
            {totalCartCount > 0 ? (
              <>
                <span className="bg-brand-orange text-white text-[11px] font-black px-2 py-0.5 rounded-full">
                  {totalCartCount}
                </span>
                <span className="font-extrabold text-yellow-400">₹{totalCartAmount}</span>
              </>
            ) : (
              <span className="text-slate-400 text-xs">(0)</span>
            )}
          </button>
        </div>
      </div>

      {loading ? (
        <div className="flex-1 py-28 text-center">
          <div className="w-10 h-10 border-4 border-brand-navy border-t-transparent rounded-full animate-spin mx-auto mb-4" />
          <p className="text-sm font-bold text-slate-500">Loading catalog...</p>
        </div>
      ) : (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 flex-1 w-full space-y-16">

          {/* ══════════════════════════════════════════
              SECTION 1 — DOCUMENTS
          ══════════════════════════════════════════ */}
          <section id="documents">
            {/* Section header */}
            <div className="flex items-end justify-between mb-6 pb-4 border-b-2 border-slate-200">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-blue-600 flex items-center justify-center shadow-sm">
                  <FileText className="w-5 h-5 text-white" />
                </div>
                <div>
                  <h2 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
                    Study Notes &amp; Worksheets
                  </h2>
                  <p className="text-xs text-slate-500 font-medium mt-0.5">
                    Downloadable PDFs — free &amp; paid
                    <span className="ml-2 inline-flex items-center gap-1 bg-blue-50 text-blue-700 px-2 py-0.5 rounded-full font-bold border border-blue-100">
                      {documents.length} items
                    </span>
                  </p>
                </div>
              </div>

              {/* Legend pills */}
              <div className="hidden sm:flex items-center gap-2 text-xs font-bold">
                <span className="flex items-center gap-1.5 bg-emerald-50 text-emerald-700 px-2.5 py-1 rounded-lg border border-emerald-200">
                  <Download className="w-3 h-3" /> Free
                </span>
                <span className="flex items-center gap-1.5 bg-blue-50 text-blue-700 px-2.5 py-1 rounded-lg border border-blue-200">
                  <Lock className="w-3 h-3" /> Paid
                </span>
              </div>
            </div>

            {documents.length === 0 ? (
              <div className="py-14 text-center bg-white rounded-2xl border border-slate-200">
                <BookOpen className="w-12 h-12 text-slate-300 mx-auto mb-3" />
                <p className="text-sm font-bold text-slate-500">No documents match your search.</p>
                {searchTerm && (
                  <button
                    onClick={() => setSearchTerm('')}
                    className="mt-3 text-xs text-brand-navy font-bold underline cursor-pointer"
                  >
                    Clear search
                  </button>
                )}
              </div>
            ) : (
              <>
                {/* Sub-section: Free Documents */}
                {documents.filter(d => !d.price || d.price === 0).length > 0 && (
                  <div className="mb-10">
                    <div className="flex items-center gap-2 mb-4">
                      <span className="w-2 h-2 rounded-full bg-emerald-500" />
                      <h3 className="text-sm font-black text-slate-700 uppercase tracking-wider">
                        Free Downloads
                        <span className="ml-2 text-emerald-600 font-extrabold normal-case">
                          ({documents.filter(d => !d.price || d.price === 0).length})
                        </span>
                      </h3>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
                      {documents
                        .filter(d => !d.price || d.price === 0)
                        .map(item => renderItemCard(item))}
                    </div>
                  </div>
                )}

                {/* Sub-section: Paid Documents */}
                {documents.filter(d => d.price && d.price > 0).length > 0 && (
                  <div>
                    <div className="flex items-center gap-2 mb-4">
                      <span className="w-2 h-2 rounded-full bg-blue-500" />
                      <h3 className="text-sm font-black text-slate-700 uppercase tracking-wider">
                        Paid Documents
                        <span className="ml-2 text-blue-600 font-extrabold normal-case">
                          ({documents.filter(d => d.price && d.price > 0).length})
                        </span>
                      </h3>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
                      {documents
                        .filter(d => d.price && d.price > 0)
                        .map(item => renderItemCard(item))}
                    </div>
                  </div>
                )}
              </>
            )}
          </section>

        </div>
      )}


      {/* 3. Buying & Delivery Address Modal */}
      <AnimatePresence>
        {(buyModalItem || isCheckingOutCart) && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm overflow-y-auto"
            onClick={(e) => {
              if (e.target === e.currentTarget && !isProceeding) {
                setBuyModalItem(null);
                setIsCheckingOutCart(false);
              }
            }}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="bg-white rounded-3xl max-w-lg w-full p-6 sm:p-8 shadow-2xl border border-slate-200 relative my-8"
            >
              {/* Close Button */}
              <button
                type="button"
                onClick={() => {
                  setBuyModalItem(null);
                  setIsCheckingOutCart(false);
                }}
                aria-label="Exit checkout"
                className="absolute top-4 right-4 z-20 w-10 h-10 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold flex items-center justify-center transition-all cursor-pointer hover:scale-105 active:scale-95"
              >
                <X className="w-5 h-5 stroke-[2.5]" />
              </button>

              {/* Header */}
              <div className="mb-5">
                <span className="inline-flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-brand-orange bg-orange-50 px-2.5 py-1 rounded-full mb-2">
                  <ShoppingBag className="w-3.5 h-3.5" /> Order Details &amp; Contact Info
                </span>
                <h3 className="text-xl sm:text-2xl font-black text-brand-navy">
                  {isCheckingOutCart ? 'Complete Your Cart Order' : 'Complete Your Purchase'}
                </h3>
                <p className="text-xs sm:text-sm text-slate-500 mt-1">
                  Provide your contact details and location to proceed to the payment format.
                </p>
              </div>

              {/* Selected Item / Cart Summary Card */}
              {isCheckingOutCart ? (
                <div className="bg-slate-50 rounded-2xl p-4 border border-slate-200 mb-6 space-y-2.5">
                  <div className="flex items-center justify-between text-xs font-extrabold text-slate-700 border-b border-slate-200 pb-2">
                    <span className="flex items-center gap-1.5">
                      <ShoppingCart className="w-4 h-4 text-brand-orange" />
                      Cart Items ({cart.length})
                    </span>
                    <span className="text-emerald-700 font-black text-sm">Total: ₹{totalCartAmount}</span>
                  </div>
                  <div className="max-h-36 overflow-y-auto space-y-1.5 pr-1 divide-y divide-slate-100 text-xs">
                    {cart.map((c) => (
                      <div key={c.id} className="flex justify-between items-center pt-1.5 text-slate-700">
                        <div className="min-w-0 pr-2">
                          <p className="font-bold line-clamp-1 text-brand-navy">{c.title}</p>
                          <p className="text-[11px] text-slate-500">
                            ₹{c.price} × {c.quantity}
                          </p>
                        </div>
                        <span className="font-black text-slate-800 shrink-0">₹{c.price * c.quantity}</span>
                      </div>
                    ))}
                  </div>
                </div>
              ) : buyModalItem ? (
                <div className="bg-slate-50 rounded-2xl p-4 border border-slate-200 flex items-center gap-4 mb-6">
                  <div className="w-16 h-16 rounded-xl bg-white overflow-hidden border border-slate-200 shrink-0">
                    {buyModalItem.imageUrl ? (
                      <img
                        src={buyModalItem.imageUrl}
                        alt={buyModalItem.title}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center bg-amber-50">
                        <Package className="w-8 h-8 text-brand-orange" />
                      </div>
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <h4 className="text-xs sm:text-sm font-extrabold text-brand-navy line-clamp-1">
                      {buyModalItem.title}
                    </h4>
                    <p className="text-[11px] text-slate-500 font-medium">
                      Downloadable Phonics Material (PDF)
                    </p>
                    <div className="text-sm font-black text-emerald-600 mt-0.5">
                      Total Amount: ₹{buyModalItem.price}
                    </div>
                  </div>
                </div>
              ) : null}

              {buySuccessData ? (
                /* Success Confirmation State */
                <div className="space-y-5 text-center py-4">
                  <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto animate-bounce">
                    <CheckCircle2 className="w-10 h-10" />
                  </div>
                  <div>
                    <span className="inline-block px-3 py-1 bg-emerald-100 text-emerald-800 font-extrabold text-xs rounded-full uppercase tracking-wider mb-2">
                      ✓ Payment Confirmed — Download Ready
                    </span>
                    <h4 className="text-xl font-black text-brand-navy">Your PDF is Downloading!</h4>
                    <p className="text-xs text-slate-600 mt-1 max-w-sm mx-auto leading-relaxed">
                      Thank you! <strong>{buySuccessData.title}</strong> has been unlocked and the PDF has been automatically downloaded to your device.
                    </p>
                    <div className="mt-3 p-3 bg-slate-50 rounded-xl border border-slate-200 text-xs text-slate-700 flex justify-between items-center max-w-sm mx-auto">
                      <span className="text-slate-500">Receipt Ref / UTR:</span>
                      <strong className="font-mono text-brand-navy">{buySuccessData.txnRef}</strong>
                    </div>
                  </div>

                  <div className="pt-2 flex flex-col gap-2.5 max-w-sm mx-auto">
                    {buySuccessData.adminWhatsappLink && (
                      <a
                        href={buySuccessData.adminWhatsappLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="w-full py-3.5 px-4 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs sm:text-sm flex items-center justify-center gap-2 shadow-lg hover:shadow-xl transition-all cursor-pointer"
                      >
                        <MessageSquare className="w-4 h-4 text-emerald-100" />
                        <span>Send Details to Admin WhatsApp (82208 53392)</span>
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          const dlRes = await fetch(buySuccessData.downloadUrl);
                          if (dlRes.ok) {
                            const blob = await dlRes.blob();
                            const blobUrl = window.URL.createObjectURL(blob);
                            const link = document.createElement('a');
                            link.href = blobUrl;
                            link.download = `${buySuccessData.title.replace(/[/\\?%*:|"<>]/g, '-').trim()}.pdf`;
                            document.body.appendChild(link);
                            link.click();
                            document.body.removeChild(link);
                            setTimeout(() => window.URL.revokeObjectURL(blobUrl), 3000);
                          } else {
                            window.location.href = buySuccessData.downloadUrl;
                          }
                        } catch {
                          window.location.href = buySuccessData.downloadUrl;
                        }
                      }}
                      className="w-full py-3 px-4 rounded-xl bg-brand-navy hover:bg-slate-900 text-brand-yellow font-black text-xs flex items-center justify-center gap-2 shadow-md transition-transform hover:scale-101 cursor-pointer"
                    >
                      <Download className="w-4 h-4" />
                      <span>Download PDF Again</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setBuyModalItem(null);
                        setIsCheckingOutCart(false);
                        setBuySuccessData(null);
                      }}
                      className="w-full py-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-bold text-slate-700 cursor-pointer"
                    >
                      Done / Close
                    </button>
                  </div>
                </div>
              ) : (
                /* Learner / Contact Details Form */
                <form onSubmit={handleProceedToPayment} className="space-y-4">
                  {/* Full Name */}
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Full Name <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={buyerName}
                      onChange={(e) => setBuyerName(e.target.value)}
                      placeholder="e.g. Ramesh Kumar"
                      className={`w-full px-4 py-2.5 rounded-xl border text-sm font-semibold focus:outline-none focus:ring-2 ${
                        formErrors.buyerName
                          ? 'border-rose-400 focus:ring-rose-200'
                          : 'border-slate-300 focus:ring-brand-yellow focus:border-brand-navy'
                      }`}
                    />
                    {formErrors.buyerName && (
                      <p className="text-[11px] text-rose-500 font-bold mt-1">{formErrors.buyerName}</p>
                    )}
                  </div>

                  {/* Phone Number */}
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      WhatsApp / Phone Number <span className="text-rose-500">*</span>
                    </label>
                    <div className="relative">
                      <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="tel"
                        value={buyerPhone}
                        onChange={(e) => setBuyerPhone(e.target.value)}
                        placeholder="e.g. 9876543210"
                        className={`w-full pl-10 pr-4 py-2.5 rounded-xl border text-sm font-semibold focus:outline-none focus:ring-2 ${
                          formErrors.buyerPhone
                            ? 'border-rose-400 focus:ring-rose-200'
                            : 'border-slate-300 focus:ring-brand-yellow focus:border-brand-navy'
                        }`}
                      />
                    </div>
                    {formErrors.buyerPhone && (
                      <p className="text-[11px] text-rose-500 font-bold mt-1">{formErrors.buyerPhone}</p>
                    )}
                  </div>

                  {/* Email Address */}
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Email Address (to receive download link &amp; receipt)
                    </label>
                    <input
                      type="email"
                      value={buyerEmail}
                      onChange={(e) => setBuyerEmail(e.target.value)}
                      placeholder="e.g. parent@example.com"
                      className="w-full px-4 py-2.5 rounded-xl border border-slate-300 focus:ring-brand-yellow focus:border-brand-navy text-sm font-semibold focus:outline-none focus:ring-2"
                    />
                  </div>

                  {/* Payment Method Selector */}
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      Choose Payment Method
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setBuyPaymentMethod('UPI')}
                        className={`p-2.5 rounded-xl border text-xs font-bold flex items-center justify-center gap-2 transition-all cursor-pointer ${
                          buyPaymentMethod === 'UPI'
                            ? 'border-brand-navy bg-brand-navy text-brand-yellow shadow-md'
                            : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        <QrCode className="w-4 h-4" />
                        <span>UPI / QR / Apps</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setBuyPaymentMethod('ONLINE')}
                        className={`p-2.5 rounded-xl border text-xs font-bold flex items-center justify-center gap-2 transition-all cursor-pointer ${
                          buyPaymentMethod === 'ONLINE'
                            ? 'border-brand-navy bg-brand-navy text-brand-yellow shadow-md'
                            : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        <CreditCard className="w-4 h-4" />
                        <span>Online Gateway / Cards</span>
                      </button>
                    </div>

                    {/* UPI QR & Payment Details Box */}
                    {buyPaymentMethod === 'UPI' && (
                      <div className="mt-3 p-3.5 rounded-2xl bg-amber-50/80 border border-amber-200 space-y-3">
                        {/* Direct launch UPI App Button */}
                        <a
                          href={`upi://pay?pa=srsraju1997@oksbi&pn=Vijis%20Kids%20Academy&am=${isCheckingOutCart ? totalCartAmount : (buyModalItem?.price || 0)}&cu=INR&tn=${encodeURIComponent('VKA Phonics - ' + (buyModalItem?.title || 'Notes').slice(0, 24))}`}
                          className="w-full py-2.5 px-3 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white font-extrabold text-xs flex items-center justify-center gap-2 shadow-sm transition-all cursor-pointer"
                        >
                          <Smartphone className="w-4 h-4 text-emerald-100" />
                          <span>Pay via UPI App (GPay / PhonePe / Paytm)</span>
                        </a>

                        {/* QR Code and Academy UPI Details */}
                        <div className="flex items-center gap-3 bg-white p-2.5 rounded-xl border border-amber-200">
                          <img
                            src={`https://api.qrserver.com/v1/create-qr-code/?size=120x120&data=${encodeURIComponent(`upi://pay?pa=srsraju1997@oksbi&pn=Vijis%20Kids%20Academy&am=${isCheckingOutCart ? totalCartAmount : (buyModalItem?.price || 0)}&cu=INR&tn=${encodeURIComponent('Vijis Kids Academy - ' + (buyModalItem?.title || 'Notes').slice(0, 24))}`)}&color=12-33-68&bgcolor=255-255-255&margin=1`}
                            alt="UPI QR Code"
                            className="w-18 h-18 rounded-lg border border-slate-200 bg-white p-0.5 shrink-0"
                          />
                          <div className="text-[11px] text-slate-700 space-y-0.5">
                            <p className="font-extrabold text-brand-navy">Or Scan QR from Phone / UPI</p>
                            <p>UPI ID: <strong className="font-mono text-brand-navy">srsraju1997@oksbi</strong></p>
                            <p>Payee: <strong>Vijis Kids Academy</strong></p>
                          </div>
                        </div>

                        {/* UTR Input Field */}
                        <div className="space-y-1">
                          <label className="block text-[11px] font-bold text-slate-700">
                            12-Digit UPI UTR / Transaction Reference Number <span className="text-rose-500">*</span>
                          </label>
                          <input
                            type="text"
                            value={buyerUtr}
                            onChange={(e) => {
                              setBuyerUtr(e.target.value);
                              if (formErrors.buyerUtr) {
                                setFormErrors((prev) => ({ ...prev, buyerUtr: '' }));
                              }
                            }}
                            placeholder="e.g. 402918471920 (from GPay / PhonePe receipt)"
                            className={`w-full px-3.5 py-2 rounded-xl border text-xs font-mono font-bold text-slate-900 focus:outline-none focus:ring-2 ${
                              formErrors.buyerUtr
                                ? 'border-rose-400 focus:ring-rose-200'
                                : 'border-emerald-300 focus:ring-emerald-500'
                            }`}
                          />
                          {formErrors.buyerUtr && (
                            <p className="text-[11px] text-rose-500 font-bold">{formErrors.buyerUtr}</p>
                          )}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Submit / Proceed to Payment Button */}
                  <div className="pt-2 flex flex-col sm:flex-row gap-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        setBuyModalItem(null);
                        setIsCheckingOutCart(false);
                      }}
                      className="order-last sm:order-first px-5 py-3.5 rounded-2xl border border-slate-200 hover:bg-slate-100 text-slate-700 font-extrabold text-sm transition-colors cursor-pointer text-center shrink-0"
                    >
                      Cancel / Exit
                    </button>
                    <button
                      type="submit"
                      disabled={isProceeding}
                      className="flex-1 py-3.5 px-6 rounded-2xl bg-brand-navy hover:bg-slate-900 text-brand-yellow font-black text-sm sm:text-base flex items-center justify-center gap-2 transition-all shadow-lg hover:shadow-xl hover:scale-[1.01] cursor-pointer"
                    >
                      {isProceeding ? (
                        <>
                          <RefreshCw className="w-5 h-5 animate-spin text-brand-yellow" />
                          <span>Processing &amp; Downloading...</span>
                        </>
                      ) : buyPaymentMethod === 'UPI' ? (
                        <>
                          <Download className="w-5 h-5 text-brand-yellow" />
                          <span>Verify Payment &amp; Download PDF</span>
                        </>
                      ) : (
                        <>
                          <CreditCard className="w-5 h-5 text-brand-yellow" />
                          <span>Proceed to Secure Gateway</span>
                          <ArrowRight className="w-4 h-4 text-brand-yellow" />
                        </>
                      )}
                    </button>
                  </div>
                  <p className="text-[11px] text-center text-slate-400 font-medium mt-2">
                    Verified digital delivery with instant document download upon payment confirmation.
                  </p>
                </form>
              )}
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* 4. Preview Item Modal */}
      <AnimatePresence>
        {selectedPreviewItem && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm overflow-y-auto"
            onClick={(e) => {
              if (e.target === e.currentTarget) {
                setSelectedPreviewItem(null);
              }
            }}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white rounded-3xl max-w-xl w-full p-6 sm:p-8 shadow-2xl border border-slate-200 relative my-8"
            >
              {/* Floating Top-Right Exit Button */}
              <button
                type="button"
                onClick={() => setSelectedPreviewItem(null)}
                aria-label="Exit preview"
                className="absolute top-4 right-4 z-30 w-10 h-10 rounded-full bg-white/95 hover:bg-white text-slate-700 hover:text-slate-950 shadow-lg border border-slate-200 flex items-center justify-center transition-all hover:scale-110 active:scale-95 cursor-pointer"
              >
                <X className="w-5 h-5 stroke-[2.5]" />
              </button>

              <div className="space-y-4">
                <div className="aspect-16/9 rounded-2xl overflow-hidden bg-slate-100 border border-slate-200 relative">
                  {selectedPreviewItem.imageUrl ? (
                    <img
                      src={selectedPreviewItem.imageUrl}
                      alt={selectedPreviewItem.title}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center bg-amber-50">
                      <BookOpen className="w-12 h-12 text-brand-orange" />
                    </div>
                  )}
                  <span className="absolute bottom-3 right-3 text-xs font-black px-3 py-1.5 rounded-full bg-brand-navy text-brand-yellow shadow-md">
                    {selectedPreviewItem.price ? `₹${selectedPreviewItem.price}` : 'FREE'}
                  </span>
                </div>

                <div>
                  <span className="text-[10px] font-black uppercase tracking-wider text-brand-orange bg-orange-50 px-2.5 py-1 rounded-full">
                    {selectedPreviewItem.category}
                  </span>
                  <h3 className="text-xl font-black text-brand-navy mt-2">
                    {selectedPreviewItem.title}
                  </h3>
                  <p className="text-sm text-slate-600 mt-2 leading-relaxed">
                    {selectedPreviewItem.description}
                  </p>
                </div>

                <div className="pt-4 border-t border-slate-200 flex flex-col sm:flex-row gap-2.5">
                  <button
                    type="button"
                    onClick={() => setSelectedPreviewItem(null)}
                    className="order-last sm:order-first px-5 py-3 rounded-xl border border-slate-200 hover:bg-slate-100 text-slate-700 font-extrabold text-sm flex items-center justify-center gap-1.5 transition-colors cursor-pointer shrink-0"
                  >
                    <X className="w-4 h-4 text-slate-500" />
                    Close / Exit
                  </button>

                  {selectedPreviewItem.price && selectedPreviewItem.price > 0 ? (
                    <div className="flex-1 flex gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          addToCart(selectedPreviewItem);
                        }}
                        className="flex-1 py-3 px-4 rounded-xl bg-brand-navy hover:bg-slate-900 text-white font-black text-sm flex items-center justify-center gap-2 transition-all shadow-md cursor-pointer"
                      >
                        <ShoppingCart className="w-4 h-4 text-brand-yellow" />
                        {getItemCartQuantity(selectedPreviewItem.id) > 0
                          ? `In Cart (${getItemCartQuantity(selectedPreviewItem.id)})`
                          : 'Add to Cart'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const it = selectedPreviewItem;
                          setSelectedPreviewItem(null);
                          handleOpenBuyModal(it);
                        }}
                        className="py-3 px-5 rounded-xl bg-brand-orange hover:bg-orange-600 text-white font-black text-sm flex items-center justify-center gap-2 transition-all shadow-md cursor-pointer"
                      >
                        <ShoppingBag className="w-4 h-4" />
                        Buy Now • ₹{selectedPreviewItem.price}
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        const it = selectedPreviewItem;
                        setSelectedPreviewItem(null);
                        handleDownloadFree(it);
                      }}
                      className="flex-1 py-3 px-4 rounded-xl bg-brand-navy hover:bg-slate-900 text-brand-yellow font-black text-sm flex items-center justify-center gap-2 transition-all shadow-md cursor-pointer"
                    >
                      <Download className="w-4 h-4" />
                      Download Free PDF
                    </button>
                  )}
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* 5. Slide-Over Cart Drawer */}
      <AnimatePresence>
        {isCartOpen && (
          <div className="fixed inset-0 z-50 flex justify-end">
            {/* Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsCartOpen(false)}
              className="absolute inset-0 bg-slate-900/60 backdrop-blur-xs cursor-pointer"
            />

            {/* Slide-over panel */}
            <motion.div
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', damping: 28, stiffness: 300 }}
              className="relative w-full max-w-md bg-white shadow-2xl h-full flex flex-col z-10 overflow-hidden"
            >
              {/* Drawer Header */}
              <div className="p-5 border-b border-slate-200 flex items-center justify-between bg-slate-50">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-brand-navy text-brand-yellow flex items-center justify-center shadow-xs">
                    <ShoppingCart className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-extrabold text-brand-navy text-base leading-tight">
                      Your Cart
                    </h3>
                    <p className="text-xs text-slate-500 font-semibold">
                      {totalCartCount} {totalCartCount === 1 ? 'item' : 'items'} added
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsCartOpen(false)}
                  className="p-2 rounded-full text-slate-400 hover:text-slate-600 hover:bg-slate-200/60 transition-colors cursor-pointer"
                  title="Close Cart"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Cart Content */}
              <div className="flex-1 overflow-y-auto p-5 space-y-4">
                {cart.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center text-center p-6 space-y-3">
                    <div className="w-16 h-16 rounded-full bg-slate-100 flex items-center justify-center text-slate-400">
                      <ShoppingCart className="w-8 h-8" />
                    </div>
                    <h4 className="font-black text-brand-navy text-base">Your cart is empty</h4>
                    <p className="text-xs text-slate-500 max-w-xs">
                      Explore our verified Jolly Phonics worksheets, decodable stories, and study notes to add items to your cart.
                    </p>
                    <button
                      type="button"
                      onClick={() => setIsCartOpen(false)}
                      className="px-5 py-2.5 rounded-xl bg-brand-navy text-brand-yellow font-black text-xs hover:bg-slate-900 transition-colors cursor-pointer mt-2"
                    >
                      Browse Study Notes &amp; Worksheets
                    </button>
                  </div>
                ) : (
                  cart.map((item) => (
                    <div
                      key={item.id}
                      className="bg-slate-50 rounded-2xl p-3.5 border border-slate-200 flex items-center gap-3.5"
                    >
                      {/* Image / Icon */}
                      <div className="w-14 h-14 rounded-xl bg-white overflow-hidden border border-slate-200 shrink-0 flex items-center justify-center">
                        {item.imageUrl ? (
                          <img
                            src={item.imageUrl}
                            alt={item.title}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <Package className="w-6 h-6 text-brand-orange" />
                        )}
                      </div>

                      {/* Info & Quantity controls */}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-1">
                          <h5 className="text-xs font-black text-brand-navy line-clamp-1">
                            {item.title}
                          </h5>
                          <button
                            type="button"
                            onClick={() => removeFromCart(item.id)}
                            className="text-slate-400 hover:text-rose-600 transition-colors p-1 cursor-pointer"
                            title="Remove item"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <div className="text-xs font-black text-brand-orange mt-0.5">
                          ₹{item.price} each
                        </div>

                        <div className="flex items-center justify-between mt-2">
                          {/* Quantity stepper */}
                          <div className="flex items-center bg-white border border-slate-200 rounded-lg overflow-hidden shadow-2xs">
                            <button
                              type="button"
                              onClick={() => updateQuantity(item.id, item.quantity - 1)}
                              className="w-7 h-7 flex items-center justify-center text-slate-600 hover:bg-slate-100 transition-colors font-bold cursor-pointer"
                            >
                              <Minus className="w-3 h-3" />
                            </button>
                            <span className="w-8 text-center text-xs font-black text-slate-800">
                              {item.quantity}
                            </span>
                            <button
                              type="button"
                              onClick={() => updateQuantity(item.id, item.quantity + 1)}
                              className="w-7 h-7 flex items-center justify-center text-slate-600 hover:bg-slate-100 transition-colors font-bold cursor-pointer"
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                          </div>

                          <span className="text-xs font-black text-slate-900">
                            Total: ₹{item.price * item.quantity}
                          </span>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>

              {/* Drawer Footer / Checkout summary */}
              {cart.length > 0 && (
                <div className="p-5 border-t border-slate-200 bg-slate-50 space-y-3.5">
                  <div className="space-y-1.5 text-xs">
                    <div className="flex justify-between text-slate-600 font-semibold">
                      <span>Subtotal ({totalCartCount} items)</span>
                      <span>₹{totalCartAmount}</span>
                    </div>
                    <div className="flex justify-between text-slate-600 font-semibold">
                      <span>Digital Access &amp; Delivery</span>
                      <span className="text-emerald-600 font-bold uppercase text-[11px]">Instant</span>
                    </div>
                    <div className="flex justify-between text-slate-900 font-black text-sm pt-2 border-t border-slate-200">
                      <span>Total Payable</span>
                      <span className="text-brand-navy font-black text-base">₹{totalCartAmount}</span>
                    </div>
                  </div>

                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={clearCart}
                      className="px-3.5 py-3 rounded-xl border border-slate-200 hover:bg-slate-100 text-slate-500 text-xs font-bold transition-colors cursor-pointer"
                      title="Clear Cart"
                    >
                      Clear
                    </button>
                    <button
                      type="button"
                      onClick={handleOpenCartCheckout}
                      className="flex-1 py-3 px-4 rounded-xl bg-brand-orange hover:bg-orange-600 text-white font-black text-xs sm:text-sm flex items-center justify-center gap-2 shadow-md hover:shadow-lg transition-all cursor-pointer"
                    >
                      <ShoppingBag className="w-4 h-4" />
                      Proceed to Checkout ({totalCartCount})
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )}
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Cart Notice Toast */}
      {cartNotice && (
        <div className="fixed bottom-20 right-6 z-50 bg-slate-900 text-white px-5 py-3 rounded-2xl shadow-2xl border border-slate-700 flex items-center gap-3 text-sm font-semibold">
          <span>{cartNotice}</span>
        </div>
      )}

      {/* 6. Floating Cart Pill */}
      {totalCartCount > 0 && !isCartOpen && (
        <motion.button
          initial={{ scale: 0, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          exit={{ scale: 0, opacity: 0 }}
          onClick={() => setIsCartOpen(true)}
          className="fixed bottom-6 right-6 z-40 bg-brand-navy hover:bg-slate-900 text-white pl-4 pr-5 py-3 rounded-full shadow-2xl flex items-center gap-3 border-2 border-brand-yellow/80 hover:scale-105 transition-all cursor-pointer group"
        >
          <div className="relative">
            <ShoppingCart className="w-5 h-5 text-brand-yellow group-hover:rotate-12 transition-transform" />
            <span className="absolute -top-2 -right-2 bg-brand-orange text-white text-[10px] font-black w-4.5 h-4.5 rounded-full flex items-center justify-center">
              {totalCartCount}
            </span>
          </div>
          <div className="text-left leading-tight">
            <div className="text-[10px] font-bold text-slate-300 uppercase tracking-wider">Cart ({totalCartCount})</div>
            <div className="text-sm font-black text-brand-yellow">₹{totalCartAmount}</div>
          </div>
          <ChevronRight className="w-4 h-4 text-brand-yellow" />
        </motion.button>
      )}
    </div>
  );
};
