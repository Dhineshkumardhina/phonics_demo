import React, { useState, useEffect, useCallback } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import {
  ShieldCheck,
  CheckCircle2,
  Copy,
  Check,
  Upload,
  ArrowRight,
  MessageSquare,
  QrCode,
  Building,
  CreditCard,
  FileText,
  BookOpen,
  ArrowLeft,
  AlertCircle,
  RefreshCw,
  Download
} from 'lucide-react';
import {
  PaymentService,
  type AcademyPaymentConfig,
  type PaymentSubmissionResponse
} from '../../services/paymentService';
import { ResourceService } from '../../services/resourceService';

export const CheckoutPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const initialItemParam = searchParams.get('item') || searchParams.get('course') || searchParams.get('workshop') || searchParams.get('noteId') || '';
  const initialNameParam = searchParams.get('name') || '';
  const initialPhoneParam = searchParams.get('phone') || '';
  const initialAddressParam = searchParams.get('address') || searchParams.get('addressNumber') || '';
  const initialCityParam = searchParams.get('city') || '';
  const initialPincodeParam = searchParams.get('pincode') || '';

  const [config, setConfig] = useState<AcademyPaymentConfig | null>(null);
  const [loadingConfig, setLoadingConfig] = useState(true);
  const [currentTxnRef] = useState(
    () => `TXN-UPI-${Date.now().toString(36).toUpperCase()}-${Math.floor(1000 + Math.random() * 9000)}`
  );

  // Form Fields
  const [selectedItemId, setSelectedItemId] = useState<string>(initialItemParam || 'res-jolly-phonics-decodable-stories-99');
  const [participantName, setParticipantName] = useState(initialNameParam);
  const [phone, setPhone] = useState(initialPhoneParam);
  const [email, setEmail] = useState(searchParams.get('email') || '');
  const [address, setAddress] = useState(initialAddressParam);
  const [city, setCity] = useState(initialCityParam);
  const [pincode] = useState(initialPincodeParam);
  const [paymentMethod, setPaymentMethod] = useState<'ONLINE_GATEWAY' | 'MANUAL_UPI' | 'MANUAL_BANK'>(
    searchParams.get('method') === 'MANUAL_UPI'
      ? 'MANUAL_UPI'
      : searchParams.get('method') === 'MANUAL_BANK'
      ? 'MANUAL_BANK'
      : 'ONLINE_GATEWAY'
  );
  const [utrNumber, setUtrNumber] = useState('');
  const [screenshotFile, setScreenshotFile] = useState<File | null>(null);
  const [screenshotPreview, setScreenshotPreview] = useState<string | null>(null);
  const [isUploadingProof, setIsUploadingProof] = useState(false);
  const [uploadedProofUrl, setUploadedProofUrl] = useState<string | null>(null);

  // Submission & State
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [submissionResult, setSubmissionResult] = useState<PaymentSubmissionResponse | null>(null);
  const [liveStatus, setLiveStatus] = useState<string | null>(null);
  const [isCheckingStatus, setIsCheckingStatus] = useState(false);
  const [downloadToken, setDownloadToken] = useState<string | null>(null);
  const [isWaitingForUpi, setIsWaitingForUpi] = useState(false);
  const [returnedFromUpi, setReturnedFromUpi] = useState(false);

  // Auto-download helper using direct Blob fetch
  const triggerFileDownload = async (fileId: string, token: string, filename?: string) => {
    await ResourceService.downloadPublicResource(
      fileId,
      token,
      filename || 'phonics-resource.pdf'
    );
  };

  // Load config on mount
  useEffect(() => {
    let isMounted = true;
    ResourceService.fetchPublicResources().catch(() => {});
    PaymentService.getConfig().then(cfg => {
      if (isMounted) {
        setConfig(cfg);
        setLoadingConfig(false);
        // If query param matches an item, select it
        if (initialItemParam) {
          setSelectedItemId(initialItemParam);
        }
      }
    }).catch(err => {
      console.warn('Could not load payment configuration:', err);
      if (isMounted) setLoadingConfig(false);
    });
    return () => { isMounted = false; };
  }, [initialItemParam]);

  // Check for return status from PayU hosted redirect
  useEffect(() => {
    const statusParam = searchParams.get('status');
    const refParam = searchParams.get('ref') || searchParams.get('txnid');
    const fileIdParam = searchParams.get('fileId') || searchParams.get('item');
    const nameParam = searchParams.get('name');
    const amountParam = Number(searchParams.get('amount')) || 0;

    if (statusParam === 'success' && refParam) {
      // Clear shopping cart on successful checkout
      try {
        localStorage.removeItem('vka_cart');
        window.dispatchEvent(new Event('cartUpdated'));
      } catch {}

      // Resolve digital fileId and item title
      let effectiveFileId = fileIdParam;
      if (!effectiveFileId || effectiveFileId === 'cart-order') {
        effectiveFileId = 'res-jolly-phonics-decodable-stories-99';
      }

      const itemTitleParam = searchParams.get('itemTitle') || 'Phonics Study Notes & Worksheets';
      const safeDownloadName = `${itemTitleParam.replace(/[/\\?%*:|"<>]/g, '-').trim()}.pdf`;

      setLiveStatus('VERIFIED');
      setSubmissionResult({
        success: true,
        status: 'VERIFIED',
        message: 'Payment verified and confirmed successfully via PayU.',
        data: {
          id: refParam,
          referenceNumber: refParam,
          participantName: nameParam || participantName || 'Enrolled Student',
          itemTitle: itemTitleParam,
          itemType: (searchParams.get('itemType') as any) || 'NOTE',
          amount: amountParam,
          paymentMethod: 'ONLINE_GATEWAY',
          status: 'VERIFIED',
          itemId: effectiveFileId,
          downloadToken: null,
          downloadUrl: effectiveFileId ? ResourceService.getPublicDownloadUrl(effectiveFileId) : null,
        },
      });

      if (effectiveFileId) {
        void PaymentService.getStatus(refParam)
          .then(async (status) => {
            if (status.status !== 'VERIFIED' || !status.data.downloadToken) return;
            const resolvedFileId = status.data.itemId || effectiveFileId;
            await triggerFileDownload(resolvedFileId, status.data.downloadToken, safeDownloadName);
            setDownloadToken(status.data.downloadToken);
          })
          .catch((error: unknown) => {
            console.error('Unable to prepare verified resource download:', error);
          });
      }
      window.history.replaceState(window.history.state, '', window.location.pathname);
    } else if (statusParam === 'failed') {
      setLiveStatus('REJECTED');
      const failMsg = searchParams.get('msg') || 'Payment was unsuccessful or cancelled by user.';
      setSubmissionResult({
        success: false,
        status: 'REJECTED',
        message: failMsg,
        data: {
          id: refParam || 'FAILED',
          referenceNumber: refParam || 'FAILED',
          participantName: nameParam || participantName || 'Participant',
          itemTitle: 'Payment Cancelled',
          itemType: 'NOTE',
          amount: 0,
          paymentMethod: 'ONLINE_GATEWAY',
          status: 'REJECTED',
        },
      });
    }
  }, [searchParams]);

  // Find currently selected item
  const selectedItem = React.useMemo(() => {
    if (!config) return null;

    const isCart = searchParams.get('from') === 'cart' || selectedItemId === 'cart-order';
    if (isCart) {
      let cartItems: any[] = [];
      try {
        const stored = localStorage.getItem('vka_cart');
        if (stored) cartItems = JSON.parse(stored);
      } catch {}
      const queryAmount = Number(searchParams.get('amount'));
      const calcAmount = cartItems.reduce((acc, c) => acc + (c.price || 0) * (c.quantity || 1), 0);
      const totalAmount = queryAmount > 0 ? queryAmount : calcAmount;
      return {
        id: 'cart-order',
        title: searchParams.get('itemTitle') || `Cart Order (${cartItems.length} items)`,
        amount: totalAmount,
        feeLabel: `₹${totalAmount} Total`,
        type: 'PRODUCT',
        cartItems,
      };
    }

    const products = (config.catalog as any).products || [];
    const all = [...config.catalog.courses, ...config.catalog.notes, ...products];
    const found = all.find(i => i.id === selectedItemId);

    // Search local resources for dynamic/custom products & live price updates
    const local = ResourceService.getLocalResources().find(r => r.id === selectedItemId);
    const queryAmount = Number(searchParams.get('amount'));

    if (found) {
      // Synchronize live price if updated in admin / local cache or query params
      const livePrice = (local && local.price !== undefined && local.price !== null)
        ? local.price
        : (queryAmount > 0 ? queryAmount : found.amount);
      return {
        ...found,
        amount: livePrice,
        feeLabel: livePrice > 0 ? `₹${livePrice} One-time` : 'FREE',
      };
    }

    if (local) {
      const livePrice = local.price !== undefined ? local.price : (queryAmount > 0 ? queryAmount : 0);
      return {
        id: local.id,
        title: local.title,
        amount: livePrice,
        feeLabel: livePrice > 0 ? `₹${livePrice} One-time` : 'FREE',
        type: (local.itemType === 'PRODUCT' ? 'PRODUCT' : 'NOTE') as any,
      };
    }

    // Check query params if item passed dynamically
    const queryItem = searchParams.get('item') || searchParams.get('noteId') || searchParams.get('course');
    if (queryItem && (queryItem === selectedItemId || !selectedItemId)) {
      const qAmount = Number(searchParams.get('amount')) || 99;
      const qTitle = searchParams.get('itemTitle') || 'Phonics Study Resource';
      const qType = (searchParams.get('type') || 'NOTE') as any;
      return {
        id: queryItem,
        title: qTitle,
        amount: qAmount,
        feeLabel: `₹${qAmount} One-time`,
        type: qType,
      };
    }

    return all[0];
  }, [config, selectedItemId, searchParams]);

  // Auto-detect return from UPI app via visibilitychange & window focus
  useEffect(() => {
    const handleReturn = () => {
      if (document.visibilityState === 'visible' && isWaitingForUpi) {
        setReturnedFromUpi(true);
      }
    };

    document.addEventListener('visibilitychange', handleReturn);
    window.addEventListener('focus', handleReturn);
    return () => {
      document.removeEventListener('visibilitychange', handleReturn);
      window.removeEventListener('focus', handleReturn);
    };
  }, [isWaitingForUpi]);

  const copyToClipboard = (text: string, fieldKey: string) => {
    navigator.clipboard.writeText(text);
    setCopiedField(fieldKey);
    setTimeout(() => setCopiedField(null), 2000);
  };

  const handleScreenshotChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 5 * 1024 * 1024) {
      alert('The selected screenshot file exceeds the maximum 5MB size limit.');
      return;
    }

    setScreenshotFile(file);
    const reader = new FileReader();
    reader.onload = () => setScreenshotPreview(reader.result as string);
    reader.readAsDataURL(file);

    // Upload immediately in background
    try {
      setIsUploadingProof(true);
      const res = await PaymentService.uploadProof(file);
      setUploadedProofUrl(res.proofUrl);
    } catch (err: any) {
      console.warn('Screenshot upload warning:', err);
    } finally {
      setIsUploadingProof(false);
    }
  };

  const validate = () => {
    const errs: Record<string, string> = {};
    if (!participantName.trim() || participantName.trim().length < 2) {
      errs.participantName = 'Please enter participant\'s full name (min 2 characters).';
    }
    if (!phone.trim() || !/^\+?[0-9\s-]{8,15}$/.test(phone.trim())) {
      errs.phone = 'Please enter a valid contact / WhatsApp mobile number.';
    }
    if (email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      errs.email = 'Please enter a valid email address.';
    }
    if ((paymentMethod === 'MANUAL_UPI' || paymentMethod === 'MANUAL_BANK') && (!utrNumber.trim() || utrNumber.trim().length < 4)) {
      errs.utrNumber = 'Please enter the transaction reference / UTR number from your payment receipt.';
    }
    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedItem || !config) return;
    if (!validate()) return;

    setIsSubmitting(true);
    try {
      // 1. Online PayU Gateway flow
      if (paymentMethod === 'ONLINE_GATEWAY') {
        const orderRes = await PaymentService.createPayUOrder({
          itemId: selectedItem.id,
          itemType: selectedItem.type as any,
          itemTitle: selectedItem.title,
          amount: currentAmount,
          cartItems: (selectedItem as any).cartItems,
          participantName: participantName.trim(),
          email: email.trim() || undefined,
          phone: phone.trim(),
          address: address.trim() || undefined,
          city: city.trim() || undefined,
          pincode: pincode.trim() || undefined,
        });

        PaymentService.redirectToPayUGateway(orderRes.data.actionUrl, orderRes.data.params);
        return;
      }

      // 2. Manual UPI / Bank Transfer flow
      let finalScreenshotUrl = uploadedProofUrl;
      if (!finalScreenshotUrl && screenshotFile) {
        try {
          const uploadRes = await PaymentService.uploadProof(screenshotFile);
          finalScreenshotUrl = uploadRes.proofUrl;
        } catch {
          // continue
        }
      }

      const res = await PaymentService.submitRegistration({
        participantName: participantName.trim(),
        phone: phone.trim(),
        email: email.trim() || undefined,
        address: address.trim() || undefined,
        addressNumber: address.trim() || undefined,
        city: city.trim() || undefined,
        pincode: pincode.trim() || undefined,
        itemType: selectedItem.type as any,
        itemId: selectedItem.id,
        paymentMethod,
        utrNumber: (paymentMethod === 'MANUAL_UPI' || paymentMethod === 'MANUAL_BANK') ? utrNumber.trim() : undefined,
        screenshotUrl: finalScreenshotUrl || undefined,
      });

      setSubmissionResult(res);
      setLiveStatus(res.status);
      if (res.data.downloadToken) {
        setDownloadToken(res.data.downloadToken);
        await triggerFileDownload(selectedItem.id, res.data.downloadToken, `${selectedItem.title}.pdf`);
      }
    } catch (err: any) {
      alert(err.message || 'Submission failed. Please check your details and try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const checkLiveStatus = useCallback(async () => {
    if (!submissionResult?.data?.referenceNumber) return;
    setIsCheckingStatus(true);
    try {
      const res = await PaymentService.getStatus(submissionResult.data.referenceNumber);
      setLiveStatus(res.status);
      if (res.data.downloadToken) {
        setDownloadToken(res.data.downloadToken);
        await triggerFileDownload(selectedItem?.id || 'res-jolly-phonics-decodable-stories-99', res.data.downloadToken, `${selectedItem?.title || 'study-material'}.pdf`);
      }
    } catch {
      // ignore
    } finally {
      setIsCheckingStatus(false);
    }
  }, [submissionResult, selectedItem]);

  if (loadingConfig || !config) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="text-center space-y-3">
          <div className="w-10 h-10 border-4 border-brand-navy border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-sm font-bold text-slate-600">Loading checkout...</p>
        </div>
      </div>
    );
  }

  if (!config.paymentsEnabled) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="max-w-lg w-full rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-sm">
          <h1 className="text-2xl font-black text-brand-navy">Checkout unavailable</h1>
          <p className="mt-3 text-sm leading-relaxed text-slate-600">
            This demo lets you explore the product experience, but it does not accept registrations or payments.
          </p>
          <Link
            to="/products"
            className="mt-6 inline-flex rounded-xl bg-brand-navy px-5 py-3 text-sm font-bold text-white hover:bg-slate-800"
          >
            Continue exploring
          </Link>
        </div>
      </div>
    );
  }

  const currentAmount = selectedItem?.amount || 0;
  const returnUrl = `${window.location.origin}${window.location.pathname}?verified=true&item=${selectedItem?.id || ''}&txn=${currentTxnRef}`;
  const upiUri = config
    ? PaymentService.generateUpiUri(
        config.upi.upiId,
        config.upi.payeeName,
        currentAmount,
        selectedItem?.title || 'Demo Platform',
        currentTxnRef,
        returnUrl
      )
    : '';
  // Genuine high-resolution QR code generator using standard QR image endpoint
  const qrCodeUrl = `https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(upiUri)}&color=12-33-68&bgcolor=255-255-255&margin=2`;

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 to-white text-slate-800 py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-4xl mx-auto space-y-8">
        
        {/* Navigation & Header */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-slate-200 pb-5">
          <div>
            <Link
              to="/phonics"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-brand-navy transition-colors mb-2"
            >
              <ArrowLeft className="w-4 h-4" /> Back to Phonics Programs
            </Link>
            <div className="flex items-center gap-2">
              <span className="px-3 py-0.5 bg-brand-yellow/30 text-brand-navy font-black text-[11px] rounded-full uppercase tracking-wider border border-amber-300">
                Official Registration
              </span>
              <span className="text-xs text-slate-400 font-semibold">• Direct Academy Enrollment</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-brand-navy mt-1 tracking-tight">
              {config.academyName} Checkout &amp; Registration
            </h1>
          </div>
          <div className="flex items-center gap-2 bg-white px-4 py-2.5 rounded-2xl border border-slate-200 shadow-xs">
            <ShieldCheck className="w-5 h-5 text-emerald-600" />
            <div className="text-left text-xs">
              <p className="font-extrabold text-slate-900 leading-tight">Secure Payment</p>
              <p className="text-[10px] text-slate-500">Verified Direct Enrollment</p>
            </div>
          </div>
        </div>

        {/* Official Registration Welcome Banner */}
        <div className="bg-brand-navy text-white rounded-3xl p-6 sm:p-7 shadow-lg relative overflow-hidden border border-brand-navy/60">
          <div className="absolute -right-10 -bottom-10 w-44 h-44 rounded-full bg-brand-yellow/10 pointer-events-none" />
          <div className="relative space-y-2 max-w-2xl">
            <h2 className="text-xl sm:text-2xl font-black text-brand-yellow tracking-tight">
              Welcome to {config.academyName}!
            </h2>
            <p className="text-xs sm:text-sm text-slate-200 leading-relaxed font-medium whitespace-pre-line">
              {config.registrationMessage}
            </p>
          </div>
        </div>

        {!submissionResult ? (
          <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            
            {/* LEFT COLUMN: Item & Participant Details */}
            <div className="lg:col-span-7 space-y-6">
              
              {/* Item Selection Card */}
              <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-xs space-y-4">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <h3 className="text-base font-extrabold text-brand-navy flex items-center gap-2">
                    <BookOpen className="w-4 h-4 text-brand-orange" />
                    Selected Course or Study Note
                  </h3>
                  <span className="text-xs font-bold text-slate-500">Step 1 of 3</span>
                </div>

                {/* Course / Note selector dropdown */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                    Course / Workshop / Note Item *
                  </label>
                  <select
                    value={selectedItemId}
                    onChange={e => setSelectedItemId(e.target.value)}
                    className="w-full h-12 rounded-2xl border border-slate-200 px-3.5 text-xs sm:text-sm font-semibold text-slate-900 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-navy/20 cursor-pointer"
                  >
                    {selectedItem?.id === 'cart-order' && (
                      <option value="cart-order">
                        🛒 {selectedItem.title} — {selectedItem.feeLabel}
                      </option>
                    )}
                    <optgroup label="Workshops & Masterclasses">
                      {config.catalog.courses.filter(c => c.type === 'WORKSHOP').map(item => (
                        <option key={item.id} value={item.id}>
                          {item.title} — {item.feeLabel}
                        </option>
                      ))}
                    </optgroup>
                    <optgroup label="Kids Phonics & Grammar Courses">
                      {config.catalog.courses.filter(c => c.type === 'COURSE').map(item => (
                        <option key={item.id} value={item.id}>
                          {item.title} — {item.feeLabel}
                        </option>
                      ))}
                    </optgroup>
                    <optgroup label="Paid Notes & Worksheets">
                      {config.catalog.notes.map(item => (
                        <option key={item.id} value={item.id}>
                          {item.title} — {item.feeLabel}
                        </option>
                      ))}
                    </optgroup>
                    {selectedItem && 
                      selectedItem.id !== 'cart-order' &&
                      !config.catalog.courses.some(c => c.id === selectedItem.id) &&
                      !config.catalog.notes.some(n => n.id === selectedItem.id) && (
                        <optgroup label="Selected Material / Document">
                          <option value={selectedItem.id}>
                            📄 {selectedItem.title} — {selectedItem.feeLabel}
                          </option>
                        </optgroup>
                    )}
                  </select>
                </div>

                {/* Selected Item Summary Card */}
                {selectedItem && (
                  <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100 space-y-3">
                    <div className="flex items-center justify-between">
                      <div>
                        <span className="text-[10px] font-bold text-brand-orange uppercase tracking-wider">
                          {selectedItem.id === 'cart-order' ? 'Shopping Cart Order' : (selectedItem.type || 'DOCUMENT').replace('_', ' ')}
                        </span>
                        <p className="font-extrabold text-slate-900 text-sm">{selectedItem.title}</p>
                        <p className="text-xs text-slate-500 mt-0.5">{selectedItem.feeLabel}</p>
                      </div>
                      <div className="text-right">
                        <p className="text-[10px] uppercase font-bold text-slate-400">Total Fee</p>
                        <p className="text-xl font-black text-brand-navy">₹{selectedItem.amount}</p>
                      </div>
                    </div>

                    {(selectedItem as any).cartItems && (selectedItem as any).cartItems.length > 0 && (
                      <div className="pt-2 border-t border-slate-200 space-y-1.5 text-xs">
                        <p className="text-[10px] font-black uppercase tracking-wider text-slate-400">
                          Items in this Cart:
                        </p>
                        {((selectedItem as any).cartItems as any[]).map((c: any) => (
                          <div key={c.id} className="flex justify-between items-center text-slate-700">
                            <span className="line-clamp-1 font-medium">
                              {c.title} <span className="text-slate-400 font-bold">x{c.quantity}</span>
                            </span>
                            <span className="font-bold shrink-0">₹{(c.price || 0) * (c.quantity || 1)}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Participant & Delivery Details Card */}
              <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-xs space-y-4">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <h3 className="text-base font-extrabold text-brand-navy flex items-center gap-2">
                    <FileText className="w-4 h-4 text-brand-orange" />
                    Participant &amp; Contact Details
                  </h3>
                  <span className="text-xs font-bold text-slate-500">Step 2 of 3</span>
                </div>

                <div className="space-y-3.5">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Full Name *
                    </label>
                    <input
                      type="text"
                      placeholder="Enter full name"
                      value={participantName}
                      onChange={e => setParticipantName(e.target.value)}
                      className={`w-full h-11 rounded-xl border px-3.5 text-xs sm:text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 ${
                        errors.participantName ? 'border-rose-400 focus:ring-rose-200' : 'border-slate-200 focus:ring-brand-navy/20'
                      }`}
                    />
                    {errors.participantName && (
                      <p className="text-[11px] text-rose-500 font-bold mt-1">{errors.participantName}</p>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Contact / WhatsApp Number *
                      </label>
                      <input
                        type="tel"
                        placeholder="+91 98765 43210"
                        value={phone}
                        onChange={e => setPhone(e.target.value)}
                        className={`w-full h-11 rounded-xl border px-3.5 text-xs sm:text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 ${
                          errors.phone ? 'border-rose-400 focus:ring-rose-200' : 'border-slate-200 focus:ring-brand-navy/20'
                        }`}
                      />
                      {errors.phone && (
                        <p className="text-[11px] text-rose-500 font-bold mt-1">{errors.phone}</p>
                      )}
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Email Address (Optional)
                      </label>
                      <input
                        type="email"
                        placeholder="name@example.com"
                        value={email}
                        onChange={e => setEmail(e.target.value)}
                        className={`w-full h-11 rounded-xl border px-3.5 text-xs sm:text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 ${
                          errors.email ? 'border-rose-400 focus:ring-rose-200' : 'border-slate-200 focus:ring-brand-navy/20'
                        }`}
                      />
                      {errors.email && (
                        <p className="text-[11px] text-rose-500 font-bold mt-1">{errors.email}</p>
                      )}
                    </div>
                  </div>

                  {/* Location field */}
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      City / Location (Optional)
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Chennai, Tamil Nadu"
                      value={city}
                      onChange={e => {
                        setCity(e.target.value);
                        setAddress(e.target.value);
                      }}
                      className="w-full h-11 rounded-xl border border-slate-200 px-3.5 text-xs sm:text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-brand-navy/20"
                    />
                  </div>
                </div>
              </div>

            </div>

            {/* RIGHT COLUMN: Payment Method & Details */}
            <div className="lg:col-span-5 space-y-6">
              <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-xs space-y-5">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <h3 className="text-base font-extrabold text-brand-navy flex items-center gap-2">
                    <CreditCard className="w-4 h-4 text-brand-orange" />
                    Payment Modes
                  </h3>
                  <span className="text-xs font-bold text-slate-500">Step 3 of 3</span>
                </div>

                {/* Payment Mode Selector Tabs */}
                <div className="grid grid-cols-3 gap-1.5 p-1 bg-slate-100 rounded-2xl">
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('ONLINE_GATEWAY')}
                    className={`py-2 px-1.5 rounded-xl text-xs font-extrabold transition-all cursor-pointer flex flex-col items-center gap-1 relative ${
                      paymentMethod === 'ONLINE_GATEWAY'
                        ? 'bg-brand-navy text-white shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <span className="absolute -top-1.5 right-1 px-1.5 py-0.2 bg-emerald-500 text-[9px] text-white font-black rounded-full uppercase tracking-wider">
                      Instant
                    </span>
                    <CreditCard className="w-4 h-4 text-emerald-400" />
                    <span>PayU Online</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPaymentMethod('MANUAL_UPI')}
                    className={`py-2 px-1.5 rounded-xl text-xs font-extrabold transition-all cursor-pointer flex flex-col items-center gap-1 ${
                      paymentMethod === 'MANUAL_UPI'
                        ? 'bg-brand-navy text-white shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <QrCode className="w-4 h-4" />
                    <span>Manual UPI</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPaymentMethod('MANUAL_BANK')}
                    className={`py-2 px-1.5 rounded-xl text-xs font-extrabold transition-all cursor-pointer flex flex-col items-center gap-1 ${
                      paymentMethod === 'MANUAL_BANK'
                        ? 'bg-brand-navy text-white shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Building className="w-4 h-4" />
                    <span>Bank NEFT</span>
                  </button>
                </div>

                {/* METHOD 1: PAYU ONLINE INSTANT CHECKOUT */}
                {paymentMethod === 'ONLINE_GATEWAY' && (
                  <div className="space-y-4 animate-in fade-in duration-200">
                    <div className="p-4 bg-emerald-50 rounded-2xl border border-emerald-200/80 space-y-3">
                      <div className="flex items-center justify-between border-b border-emerald-200/60 pb-2">
                        <div className="flex items-center gap-1.5">
                          <ShieldCheck className="w-4 h-4 text-emerald-700" />
                          <span className="text-[11px] font-black text-emerald-900 uppercase tracking-wider">
                            PayU India Secure Checkout
                          </span>
                        </div>
                        <span className="text-[10px] px-2 py-0.5 bg-emerald-100 text-emerald-900 font-bold rounded-md">
                          Auto-Confirmed
                        </span>
                      </div>

                      <p className="text-xs text-slate-700 font-medium leading-relaxed">
                        Pay instantly with any UPI app, Credit/Debit card, or NetBanking. You will be redirected to PayU's 100% secure encrypted payment portal.
                      </p>

                      <div className="grid grid-cols-2 gap-2 text-xs">
                        <div className="p-2.5 rounded-xl bg-white border border-emerald-100 flex items-center gap-2">
                          <QrCode className="w-4 h-4 text-brand-navy shrink-0" />
                          <div>
                            <p className="font-extrabold text-slate-900 text-[11px]">UPI / QR</p>
                            <p className="text-[10px] text-slate-500">GPay, PhonePe, Paytm</p>
                          </div>
                        </div>
                        <div className="p-2.5 rounded-xl bg-white border border-emerald-100 flex items-center gap-2">
                          <CreditCard className="w-4 h-4 text-brand-orange shrink-0" />
                          <div>
                            <p className="font-extrabold text-slate-900 text-[11px]">Cards</p>
                            <p className="text-[10px] text-slate-500">Credit &amp; Debit</p>
                          </div>
                        </div>
                        <div className="p-2.5 rounded-xl bg-white border border-emerald-100 flex items-center gap-2">
                          <Building className="w-4 h-4 text-blue-600 shrink-0" />
                          <div>
                            <p className="font-extrabold text-slate-900 text-[11px]">NetBanking</p>
                            <p className="text-[10px] text-slate-500">SBI, HDFC, ICICI, etc.</p>
                          </div>
                        </div>
                        <div className="p-2.5 rounded-xl bg-white border border-emerald-100 flex items-center gap-2">
                          <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                          <div>
                            <p className="font-extrabold text-slate-900 text-[11px]">Instant Unlock</p>
                            <p className="text-[10px] text-slate-500">Zero wait verification</p>
                          </div>
                        </div>
                      </div>

                      <div className="p-2 bg-emerald-100/70 rounded-xl text-[11px] text-emerald-950 font-semibold flex items-center gap-2">
                        <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                        <span>Instant access — no manual screenshot upload required!</span>
                      </div>
                    </div>
                  </div>
                )}

                {/* METHOD A: MANUAL UPI PAYMENT */}
                {paymentMethod === 'MANUAL_UPI' && (
                  <div className="space-y-4 animate-in fade-in duration-200">
                    <div className="p-4 bg-amber-50 rounded-2xl border border-amber-200/80 space-y-3">
                      <div className="flex items-center justify-between border-b border-amber-200/60 pb-2">
                        <span className="text-[11px] font-black text-brand-navy uppercase tracking-wider">
                          Official Academy UPI Details
                        </span>
                        <span className="text-[10px] px-2 py-0.5 bg-amber-100 text-amber-900 font-bold rounded-md">
                          GPay • PhonePe • Paytm
                        </span>
                      </div>

                      {/* Recipient Details with Copy */}
                      <div className="space-y-2 text-xs">
                        <div className="flex justify-between items-center bg-white p-2.5 rounded-xl border border-amber-200/60">
                          <div>
                            <p className="text-[10px] text-slate-500 font-bold uppercase">UPI Mobile Number</p>
                            <p className="font-extrabold text-slate-900 text-sm tracking-wide">{config.upi.mobile}</p>
                          </div>
                          <button
                            type="button"
                            onClick={() => copyToClipboard(config.upi.mobile, 'upiMobile')}
                            className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer flex items-center gap-1 text-[11px] font-bold"
                          >
                            {copiedField === 'upiMobile' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                            <span>{copiedField === 'upiMobile' ? 'Copied' : 'Copy'}</span>
                          </button>
                        </div>

                        <div className="flex justify-between items-center bg-white p-2.5 rounded-xl border border-amber-200/60">
                          <div>
                            <p className="text-[10px] text-slate-500 font-bold uppercase">Official UPI ID</p>
                            <p className="font-extrabold text-brand-navy text-sm">{config.upi.upiId}</p>
                          </div>
                          <button
                            type="button"
                            onClick={() => copyToClipboard(config.upi.upiId, 'upiId')}
                            className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer flex items-center gap-1 text-[11px] font-bold"
                          >
                            {copiedField === 'upiId' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                            <span>{copiedField === 'upiId' ? 'Copied' : 'Copy'}</span>
                          </button>
                        </div>
                      </div>

                      {/* Genuine Dynamic QR Code + UPI Link */}
                      <div className="flex flex-col sm:flex-row items-center gap-4 bg-white p-3.5 rounded-2xl border border-amber-200/60 text-center sm:text-left">
                        <div className="w-28 h-28 bg-white p-1 rounded-xl border border-slate-200 flex-shrink-0 shadow-xs">
                          <img
                            src={qrCodeUrl}
                            alt="UPI Payment QR Code"
                            className="w-full h-full object-contain"
                          />
                        </div>
                        <div className="space-y-1.5 text-xs">
                          <p className="font-extrabold text-slate-900">Scan QR Code or Tap to Pay</p>
                          <p className="text-[11px] text-slate-500 leading-tight">
                            Opens GPay, PhonePe, or Paytm with the server-verified amount of <strong>₹{currentAmount}</strong>.
                          </p>
                          <a
                            href={upiUri}
                            onClick={() => {
                              setIsWaitingForUpi(true);
                              setReturnedFromUpi(false);
                            }}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white font-extrabold text-xs shadow-md hover:shadow-lg transition-all cursor-pointer mt-1"
                          >
                            <span>Pay ₹{currentAmount} via UPI App (GPay / PhonePe / Paytm)</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                          </a>

                          {isWaitingForUpi && (
                            <div className="p-2.5 bg-emerald-50 rounded-xl border border-emerald-200 text-[11px] text-emerald-900 space-y-1 mt-1 text-left">
                              <div className="flex items-center gap-1.5 font-bold">
                                <RefreshCw className="w-3.5 h-3.5 text-emerald-600 animate-spin" />
                                <span>UPI App Launched...</span>
                              </div>
                              <p className="text-slate-600 leading-tight">
                                Complete payment in your UPI app, then enter the 12-digit UTR number from your payment receipt below.
                              </p>
                            </div>
                          )}

                          {returnedFromUpi && (
                            <div className="p-2.5 bg-emerald-50 rounded-xl border border-emerald-200 text-[11px] text-emerald-800 flex items-center gap-2 mt-1 text-left font-bold">
                              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                              <span>Returned from UPI app? Please enter the 12-digit UTR number from your payment receipt below:</span>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* UTR Input */}
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        UTR / Transaction Reference Number *
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. 402918471920 (12-digit UPI Ref / UTR)"
                        value={utrNumber}
                        onChange={e => setUtrNumber(e.target.value)}
                        className={`w-full h-11 rounded-xl border px-3.5 text-xs sm:text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 ${
                          errors.utrNumber ? 'border-rose-400 focus:ring-rose-200' : 'border-slate-200 focus:ring-brand-navy/20'
                        }`}
                      />
                      {errors.utrNumber && (
                        <p className="text-[11px] text-rose-500 font-bold mt-1">{errors.utrNumber}</p>
                      )}
                    </div>
                  </div>
                )}

                {/* METHOD B: MANUAL BANK TRANSFER */}
                {paymentMethod === 'MANUAL_BANK' && (
                  <div className="space-y-4 animate-in fade-in duration-200">
                    <div className="p-4 bg-blue-50 rounded-2xl border border-blue-200/80 space-y-3">
                      <div className="flex items-center justify-between border-b border-blue-200/60 pb-2">
                        <span className="text-[11px] font-black text-brand-navy uppercase tracking-wider">
                          Official SBI Bank Transfer Details
                        </span>
                        <span className="text-[10px] px-2 py-0.5 bg-blue-100 text-blue-900 font-bold rounded-md">
                          NEFT • IMPS • RTGS
                        </span>
                      </div>

                      <div className="space-y-2 text-xs">
                        <div className="flex justify-between items-center bg-white p-2.5 rounded-xl border border-blue-200/60">
                          <div>
                            <p className="text-[10px] text-slate-500 font-bold uppercase">Account Name</p>
                            <p className="font-extrabold text-slate-900 text-sm">{config.bankTransfer.accountName}</p>
                          </div>
                          <button
                            type="button"
                            onClick={() => copyToClipboard(config.bankTransfer.accountName, 'accName')}
                            className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer flex items-center gap-1 text-[11px] font-bold"
                          >
                            {copiedField === 'accName' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                            <span>{copiedField === 'accName' ? 'Copied' : 'Copy'}</span>
                          </button>
                        </div>

                        <div className="flex justify-between items-center bg-white p-2.5 rounded-xl border border-blue-200/60">
                          <div>
                            <p className="text-[10px] text-slate-500 font-bold uppercase">Bank Name</p>
                            <p className="font-extrabold text-slate-900 text-sm">{config.bankTransfer.bankName}</p>
                          </div>
                          <span className="text-xs text-slate-400 font-semibold">{config.bankTransfer.accountType}</span>
                        </div>

                        <div className="flex justify-between items-center bg-white p-2.5 rounded-xl border border-blue-200/60">
                          <div>
                            <p className="text-[10px] text-slate-500 font-bold uppercase">Account Number</p>
                            <p className="font-black text-brand-navy text-sm tracking-wider">{config.bankTransfer.accountNumber}</p>
                          </div>
                          <button
                            type="button"
                            onClick={() => copyToClipboard(config.bankTransfer.accountNumber, 'accNum')}
                            className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer flex items-center gap-1 text-[11px] font-bold"
                          >
                            {copiedField === 'accNum' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                            <span>{copiedField === 'accNum' ? 'Copied' : 'Copy'}</span>
                          </button>
                        </div>

                        <div className="flex justify-between items-center bg-white p-2.5 rounded-xl border border-blue-200/60">
                          <div>
                            <p className="text-[10px] text-slate-500 font-bold uppercase">IFSC Code</p>
                            <p className="font-extrabold text-brand-orange text-sm tracking-wider">{config.bankTransfer.ifscCode}</p>
                          </div>
                          <button
                            type="button"
                            onClick={() => copyToClipboard(config.bankTransfer.ifscCode, 'ifsc')}
                            className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer flex items-center gap-1 text-[11px] font-bold"
                          >
                            {copiedField === 'ifsc' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                            <span>{copiedField === 'ifsc' ? 'Copied' : 'Copy'}</span>
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* UTR Input */}
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Bank Transfer Reference / UTR Number *
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. SBIN40291847192 (Bank Reference / UTR)"
                        value={utrNumber}
                        onChange={e => setUtrNumber(e.target.value)}
                        className={`w-full h-11 rounded-xl border px-3.5 text-xs sm:text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 ${
                          errors.utrNumber ? 'border-rose-400 focus:ring-rose-200' : 'border-slate-200 focus:ring-brand-navy/20'
                        }`}
                      />
                      {errors.utrNumber && (
                        <p className="text-[11px] text-rose-500 font-bold mt-1">{errors.utrNumber}</p>
                      )}
                    </div>
                  </div>
                )}


                {/* Optional Screenshot Upload (for Manual UPI or Bank Transfer) */}
                {(paymentMethod === 'MANUAL_UPI' || paymentMethod === 'MANUAL_BANK') && (
                  <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 space-y-2">
                    <label className="block text-xs font-bold text-slate-800">
                      Payment Screenshot / Receipt Proof (Optional)
                    </label>
                    <div className="flex items-center gap-3">
                      <label className="flex items-center gap-2 px-3 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-100 cursor-pointer text-xs font-bold text-slate-700 shadow-xs">
                        <Upload className="w-4 h-4 text-brand-navy" />
                        <span>{screenshotFile ? 'Change Screenshot' : 'Choose Screenshot'}</span>
                        <input
                          type="file"
                          accept="image/*,application/pdf"
                          onChange={handleScreenshotChange}
                          className="hidden"
                        />
                      </label>
                      {screenshotFile && (
                        <span className="text-xs text-emerald-600 font-bold truncate max-w-[180px]">
                          ✓ {screenshotFile.name}
                        </span>
                      )}
                      {isUploadingProof && (
                        <span className="text-[11px] text-slate-400 font-medium">Uploading...</span>
                      )}
                    </div>
                    {screenshotPreview && (
                      <div className="mt-2 w-24 h-24 rounded-xl border border-slate-200 overflow-hidden bg-white">
                        <img src={screenshotPreview} alt="Receipt preview" className="w-full h-full object-cover" />
                      </div>
                    )}
                  </div>
                )}

                {/* Price Breakdown */}
                <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100 space-y-2 text-xs">
                  <div className="flex justify-between text-slate-600">
                    <span>Applicable Course/Note Fee</span>
                    <span>₹{currentAmount} INR</span>
                  </div>
                  <div className="flex justify-between text-slate-600">
                    <span>Registration &amp; Enrollment Charges</span>
                    <span className="text-emerald-600 font-bold">Waived (₹0)</span>
                  </div>
                  <div className="border-t border-slate-200 pt-2 flex justify-between font-extrabold text-sm text-brand-navy">
                    <span>Total Amount Payable</span>
                    <span className="text-base text-brand-orange">₹{currentAmount} INR</span>
                  </div>
                </div>

                {/* Submit CTA */}
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full h-12 rounded-2xl bg-brand-navy hover:bg-slate-900 text-brand-yellow font-black text-sm flex items-center justify-center gap-2 shadow-lg hover:scale-101 transition-all cursor-pointer disabled:opacity-50"
                >
                  {isSubmitting ? (
                    <span>{paymentMethod === 'ONLINE_GATEWAY' ? 'Connecting to PayU...' : 'Verifying & Submitting...'}</span>
                  ) : (
                    <>
                      <span>
                        {paymentMethod === 'ONLINE_GATEWAY'
                          ? `Pay ₹${currentAmount} via PayU`
                          : `Submit Registration & Pay ₹${currentAmount}`}
                      </span>
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>

                <p className="text-[11px] text-slate-400 text-center font-medium">
                  {config.contactNote}
                </p>
              </div>
            </div>

          </form>
        ) : (
          /* =================================================================== */
          /* SUBMISSION RESULT & CONFIRMATION VIEW (Per Phase 6 Specification)  */
          /* =================================================================== */
          <div className="bg-white rounded-3xl p-7 sm:p-10 border border-slate-200 shadow-xl max-w-2xl mx-auto space-y-6 text-center animate-in zoom-in-95 duration-200">
            
            {/* Status Icon */}
            {liveStatus === 'VERIFIED' ? (
              <div className="w-20 h-20 rounded-3xl bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto shadow-sm">
                <CheckCircle2 className="w-12 h-12" />
              </div>
            ) : liveStatus === 'PENDING_VERIFICATION' ? (
              <div className="w-20 h-20 rounded-3xl bg-amber-100 text-amber-700 flex items-center justify-center mx-auto shadow-sm">
                <RefreshCw className="w-10 h-10 animate-spin" />
              </div>
            ) : (
              <div className="w-20 h-20 rounded-3xl bg-rose-100 text-rose-600 flex items-center justify-center mx-auto shadow-sm">
                <AlertCircle className="w-12 h-12" />
              </div>
            )}

            {/* Status Badge */}
            <div>
              <span
                className={`inline-block px-3 py-1 text-xs font-black rounded-full uppercase tracking-wider mb-2 ${
                  liveStatus === 'VERIFIED'
                    ? 'bg-emerald-100 text-emerald-800'
                    : liveStatus === 'PENDING_VERIFICATION'
                    ? 'bg-amber-100 text-amber-900 border border-amber-300'
                    : 'bg-rose-100 text-rose-800'
                }`}
              >
                {liveStatus === 'VERIFIED'
                  ? 'Payment Verified & Confirmed'
                  : liveStatus === 'PENDING_VERIFICATION'
                  ? 'Awaiting Payment Verification'
                  : 'Payment Not Approved'}
              </span>

              <h2 className="text-2xl font-black text-brand-navy tracking-tight">
                {liveStatus === 'VERIFIED'
                  ? 'Registration Confirmed!'
                  : 'Payment Submitted'}
              </h2>

              {/* Exact messages required by Phase 6 */}
              <p className="text-slate-600 text-xs sm:text-sm mt-2 max-w-lg mx-auto leading-relaxed whitespace-pre-line font-medium">
                {liveStatus === 'VERIFIED'
                  ? submissionResult?.data.itemType === 'NOTE' || submissionResult?.data.itemType === 'DOCUMENT'
                    ? downloadToken
                      ? 'Your payment has been verified and your secure resource download is ready.'
                      : 'Your payment has been verified, but secure resource access could not be confirmed. Please contact demo@example.com for assistance.'
                    : `Thank you for choosing Demo Platform!\n\nYour payment has been verified and your registration is confirmed. The relevant workshop or course details will be shared with you.\n\nWe look forward to welcoming you!`
                  : `Your payment details have been submitted and are awaiting verification. Your registration will be confirmed after the payment is verified.`}
              </p>
            </div>

            {/* Registration Details Summary */}
            <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100 text-left text-xs space-y-2 max-w-md mx-auto">
              <div className="flex justify-between py-1 border-b border-slate-200">
                <span className="text-slate-500">Tracking Reference</span>
                <span className="font-extrabold text-brand-navy">{submissionResult.data.referenceNumber}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-200">
                <span className="text-slate-500">Participant</span>
                <span className="font-bold text-slate-800">{submissionResult.data.participantName}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-200">
                <span className="text-slate-500">Selected Item</span>
                <span className="font-bold text-slate-800">{submissionResult.data.itemTitle}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-200">
                <span className="text-slate-500">Amount</span>
                <span className="font-extrabold text-brand-orange">₹{submissionResult.data.amount} INR</span>
              </div>
              {submissionResult.data.utrNumber && (
                <div className="flex justify-between py-1 border-b border-slate-200">
                  <span className="text-slate-500">Submitted UTR / Ref</span>
                  <span className="font-bold text-slate-800">{submissionResult.data.utrNumber}</span>
                </div>
              )}
              <div className="flex justify-between py-1">
                <span className="text-slate-500">Current Status</span>
                <span className={`font-bold ${liveStatus === 'VERIFIED' ? 'text-emerald-700' : 'text-amber-700'}`}>
                  {liveStatus === 'VERIFIED' ? 'Verified' : 'Pending Verification'}
                </span>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="pt-2 flex flex-col sm:flex-row gap-3 justify-center">
              {/* WhatsApp Support Action */}
              {submissionResult.data.whatsappLink && (
                <a
                  href={submissionResult.data.whatsappLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-6 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs inline-flex items-center justify-center gap-2 shadow-sm transition-all cursor-pointer"
                >
                  <MessageSquare className="w-4 h-4" />
                  <span>Send Details to Admin WhatsApp ({config.whatsappDisplayNumber})</span>
                </a>
              )}

              {/* Check Verification Status Poller */}
              <button
                type="button"
                onClick={checkLiveStatus}
                disabled={isCheckingStatus}
                className="px-5 py-3 rounded-xl border border-slate-300 hover:bg-slate-50 text-slate-700 font-extrabold text-xs inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isCheckingStatus ? 'animate-spin' : ''}`} />
                <span>{isCheckingStatus ? 'Checking...' : 'Check Verification Status'}</span>
              </button>

              {/* If digital download token is available, show download and auto-download banner */}
              {liveStatus === 'VERIFIED' && downloadToken && (
                <div className="w-full max-w-md mx-auto pt-2 space-y-3">
                  <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-2xl flex items-center justify-between text-left">
                    <div className="flex items-center gap-2.5">
                      <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                      <div>
                        <p className="text-xs font-black text-emerald-950">Automatic Download Initiated</p>
                        <p className="text-[11px] text-emerald-700">Your study notes are downloading now.</p>
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      const dynamicName = submissionResult?.data?.itemTitle || searchParams.get('itemTitle') || selectedItem?.title || 'Phonics-Notes';
                      const safeFilename = `${dynamicName.replace(/[/\\?%*:|"<>]/g, '-').trim()}.pdf`;
                      const effFileId = submissionResult?.data?.itemId || searchParams.get('fileId') || selectedItem?.id || 'res-jolly-phonics-decodable-stories-99';
                      triggerFileDownload(effFileId, downloadToken, safeFilename);
                    }}
                    className="w-full py-3.5 px-6 rounded-2xl bg-brand-navy hover:bg-slate-900 text-brand-yellow font-black text-sm inline-flex items-center justify-center gap-2 shadow-lg hover:scale-101 transition-all cursor-pointer"
                  >
                    <Download className="w-4 h-4 animate-bounce" />
                    <span>Download Purchased Notes (PDF)</span>
                  </button>
                </div>
              )}
            </div>

            {liveStatus === 'PENDING_VERIFICATION' && (
              <p className="text-[11px] text-slate-400 max-w-sm mx-auto">
                Our administration verifies manual transfers promptly. You can check back anytime using reference <strong>{submissionResult.data.referenceNumber}</strong> or confirm with our coordinator on WhatsApp.
              </p>
            )}
          </div>
        )}

      </div>
    </div>
  );
};
