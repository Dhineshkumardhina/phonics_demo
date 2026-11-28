import React, { useState, useEffect, useCallback } from 'react';
import { Card } from '../../components/ui/Card';
import {
  Search,
  MessageSquare,
  ShieldCheck,
  CheckCircle2,
  XCircle,
  Clock,
  Eye,
  Copy,
  Check,
  RefreshCw,
  FileText
} from 'lucide-react';
import { getWhatsAppLink } from '../../services/phonicsService';
import { getMemoryToken } from '../../api/client';
import {
  PaymentService,
  type AdminPaymentRecord
} from '../../services/paymentService';

interface FeeRecord {
  id: string;
  studentId: string;
  studentName: string;
  parentName: string;
  phone: string;
  courseName: string;
  amount: number;
  dueDate: string;
  status: 'PAID' | 'PENDING' | 'OVERDUE';
}

export const AdminFeesManagement: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'VERIFICATION' | 'LEDGER'>('VERIFICATION');

  // Manual Payments Verification Queue State
  const [paymentSubmissions, setPaymentSubmissions] = useState<AdminPaymentRecord[]>([]);
  const [verificationLoading, setVerificationLoading] = useState(true);
  const [verificationFilter, setVerificationFilter] = useState<string>('ALL');
  const [verificationSearch, setVerificationSearch] = useState('');
  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);

  // Screenshot modal preview state
  const [previewScreenshotUrl, setPreviewScreenshotUrl] = useState<string | null>(null);
  const [rejectModalRecord, setRejectModalRecord] = useState<AdminPaymentRecord | null>(null);
  const [rejectionReason, setRejectionReason] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Student Fee Ledger State
  const [feeRecords, setFeeRecords] = useState<FeeRecord[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');

  // Load Admin Manual Payment Submissions
  const loadPaymentSubmissions = useCallback(async () => {
    setVerificationLoading(true);
    try {
      const data = await PaymentService.fetchAdminPayments(verificationFilter);
      setPaymentSubmissions(data || []);
    } catch (err) {
      console.error('Error fetching admin payments queue:', err);
      setPaymentSubmissions([]);
    } finally {
      setVerificationLoading(false);
    }
  }, [verificationFilter]);

  // Fees Ledger Local Overrides for persistence
  const FEES_OVERRIDES_KEY = 'vka_fees_ledger_overrides';
  const getFeeLedgerOverrides = (): Record<string, FeeRecord['status']> => {
    try {
      const raw = localStorage.getItem(FEES_OVERRIDES_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  };
  const saveFeeLedgerOverride = (feeId: string, status: FeeRecord['status']) => {
    try {
      const overrides = getFeeLedgerOverrides();
      overrides[feeId] = status;
      localStorage.setItem(FEES_OVERRIDES_KEY, JSON.stringify(overrides));
    } catch {}
  };

  // Load Existing Fees Ledger
  const fetchFees = async () => {
    try {
      const token = getMemoryToken();
      const res = await fetch('/api/fees', {
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        }
      });
      if (res.ok) {
        const json = await res.json();
        if (json.success && Array.isArray(json.data)) {
          const overrides = getFeeLedgerOverrides();
          const merged = json.data.map((f: FeeRecord) => ({
            ...f,
            status: overrides[f.id] || overrides[f.studentId] || f.status || 'PAID',
          }));
          setFeeRecords(merged);
        }
      }
    } catch (err) {
      console.error('Error fetching fees:', err);
    }
  };

  useEffect(() => {
    loadPaymentSubmissions();
    fetchFees();
  }, [loadPaymentSubmissions]);

  // Handle Admin Verification / Approval
  const handleVerify = async (record: AdminPaymentRecord) => {
    if (!confirm(`Are you sure you want to verify and confirm payment of ₹${record.amount} for ${record.participantName}? This will grant access/confirm registration.`)) {
      return;
    }

    setActionLoadingId(record.id);
    try {
      await PaymentService.verifyPayment(record.id, 'VERIFIED');
      await loadPaymentSubmissions();
      fetchFees();
    } catch (err: any) {
      alert(err.message || 'Failed to verify payment.');
    } finally {
      setActionLoadingId(null);
    }
  };

  // Handle Admin Rejection
  const handleConfirmReject = async () => {
    if (!rejectModalRecord) return;

    setActionLoadingId(rejectModalRecord.id);
    try {
      await PaymentService.verifyPayment(
        rejectModalRecord.id,
        'REJECTED',
        rejectionReason.trim() || 'Invalid UTR or payment could not be verified in bank records.'
      );
      setRejectModalRecord(null);
      setRejectionReason('');
      await loadPaymentSubmissions();
    } catch (err: any) {
      alert(err.message || 'Failed to reject payment.');
    } finally {
      setActionLoadingId(null);
    }
  };

  const copyToClipboard = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  // Filter verification records
  const filteredSubmissions = paymentSubmissions.filter(p => {
    const q = verificationSearch.toLowerCase();
    const matchesSearch =
      p.participantName.toLowerCase().includes(q) ||
      (p.email && p.email.toLowerCase().includes(q)) ||
      p.phone.toLowerCase().includes(q) ||
      (p.utrNumber && p.utrNumber.toLowerCase().includes(q)) ||
      p.referenceNumber.toLowerCase().includes(q) ||
      p.itemTitle.toLowerCase().includes(q);

    const matchesStatus =
      verificationFilter === 'ALL' || p.status === verificationFilter;

    return matchesSearch && matchesStatus;
  });

  // Verification Summary Stats
  const pendingCount = paymentSubmissions.filter(p => p.status === 'PENDING_VERIFICATION').length;
  const pendingAmount = paymentSubmissions.filter(p => p.status === 'PENDING_VERIFICATION').reduce((sum, p) => sum + (Number(p.amount) || 0), 0);
  const verifiedCount = paymentSubmissions.filter(p => p.status === 'VERIFIED').length;
  const verifiedAmount = paymentSubmissions.filter(p => p.status === 'VERIFIED').reduce((sum, p) => sum + (Number(p.amount) || 0), 0);
  const rejectedCount = paymentSubmissions.filter(p => p.status === 'REJECTED').length;

  // Ledger stats
  const filteredFees = feeRecords.filter(f => {
    const matchesSearch = f.studentName.toLowerCase().includes(searchTerm.toLowerCase()) ||
                          f.parentName.toLowerCase().includes(searchTerm.toLowerCase()) ||
                          f.studentId.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesStatus = statusFilter === 'ALL' || f.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const totalCollected = feeRecords.filter(f => f.status === 'PAID').reduce((sum, f) => sum + Number(f.amount), 0);
  const totalPending = feeRecords.filter(f => f.status !== 'PAID').reduce((sum, f) => sum + Number(f.amount), 0);

  const handleFeeRecordStatusChange = async (id: string, newStatus: FeeRecord['status']) => {
    setFeeRecords(prev => prev.map(f => f.id === id ? { ...f, status: newStatus } : f));
    saveFeeLedgerOverride(id, newStatus);

    try {
      const token = getMemoryToken();
      await fetch(`/api/fees/${id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: JSON.stringify({ status: newStatus })
      });
    } catch (err) {
      console.error('Error updating fee status on server:', err);
    }
  };

  return (
    <div className="space-y-6">
      
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 bg-brand-yellow/30 text-brand-navy font-bold text-xs rounded-full uppercase tracking-wider border border-amber-300">
              Admin Financial Operations
            </span>
            <span className="text-xs text-slate-400 font-semibold">• Demo Platform</span>
          </div>
          <h1 className="text-2xl font-black text-slate-900 mt-1">Payment Verification &amp; Fee Ledger</h1>
          <p className="text-xs sm:text-sm text-slate-500">
            Verify manual UPI and Bank transfer registrations, review payment screenshots, and manage student tuition ledgers.
          </p>
        </div>

        {/* Tab Switcher */}
        <div className="flex items-center p-1 bg-slate-100 rounded-2xl border border-slate-200 shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab('VERIFICATION')}
            className={`px-4 py-2 rounded-xl text-xs font-black transition-all cursor-pointer flex items-center gap-2 ${
              activeTab === 'VERIFICATION'
                ? 'bg-brand-navy text-white shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <ShieldCheck className="w-4 h-4 text-brand-yellow" />
            <span>Manual Verification Queue</span>
            {pendingCount > 0 && (
              <span className="px-1.5 py-0.2 rounded-full bg-amber-400 text-brand-navy text-[10px] font-black">
                {pendingCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('LEDGER')}
            className={`px-4 py-2 rounded-xl text-xs font-black transition-all cursor-pointer flex items-center gap-2 ${
              activeTab === 'LEDGER'
                ? 'bg-brand-navy text-white shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <FileText className="w-4 h-4" />
            <span>Student Fee Ledger</span>
          </button>
        </div>
      </div>

      {/* ======================================================================= */}
      {/* TAB 1: MANUAL PAYMENT VERIFICATION QUEUE (PHASE 3 REQUIREMENT)        */}
      {/* ======================================================================= */}
      {activeTab === 'VERIFICATION' && (
        <div className="space-y-6 animate-in fade-in duration-200">
          
          {/* Summary Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-6">
            <Card className="bg-amber-50/70 border-amber-200">
              <Card.Content className="p-5">
                <div className="flex justify-between items-start">
                  <div>
                    <p className="text-xs font-black text-amber-800 uppercase tracking-wider">Awaiting Verification</p>
                    <p className="text-3xl font-black text-amber-900 mt-1">{pendingCount}</p>
                    <p className="text-xs text-amber-700 font-semibold mt-0.5">₹{pendingAmount.toLocaleString()} Pending Review</p>
                  </div>
                  <div className="p-2.5 rounded-xl bg-amber-200/60 text-amber-900">
                    <Clock className="w-5 h-5" />
                  </div>
                </div>
              </Card.Content>
            </Card>

            <Card className="bg-emerald-50/70 border-emerald-200">
              <Card.Content className="p-5">
                <div className="flex justify-between items-start">
                  <div>
                    <p className="text-xs font-black text-emerald-800 uppercase tracking-wider">Verified Payments</p>
                    <p className="text-3xl font-black text-emerald-900 mt-1">{verifiedCount}</p>
                    <p className="text-xs text-emerald-700 font-semibold mt-0.5">₹{verifiedAmount.toLocaleString()} Confirmed Revenue</p>
                  </div>
                  <div className="p-2.5 rounded-xl bg-emerald-200/60 text-emerald-900">
                    <CheckCircle2 className="w-5 h-5" />
                  </div>
                </div>
              </Card.Content>
            </Card>

            <Card className="bg-rose-50/70 border-rose-200">
              <Card.Content className="p-5">
                <div className="flex justify-between items-start">
                  <div>
                    <p className="text-xs font-black text-rose-800 uppercase tracking-wider">Rejected Submissions</p>
                    <p className="text-3xl font-black text-rose-900 mt-1">{rejectedCount}</p>
                    <p className="text-xs text-rose-700 font-semibold mt-0.5">Invalid UTR / Bank Mismatch</p>
                  </div>
                  <div className="p-2.5 rounded-xl bg-rose-200/60 text-rose-900">
                    <XCircle className="w-5 h-5" />
                  </div>
                </div>
              </Card.Content>
            </Card>
          </div>

          {/* Filters & Refresh */}
          <div className="flex flex-col sm:flex-row gap-3 bg-white p-4 rounded-2xl border border-slate-200 justify-between items-center">
            <div className="relative w-full sm:w-80">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
              <input
                type="text"
                placeholder="Search participant, UTR, ref..."
                value={verificationSearch}
                onChange={e => setVerificationSearch(e.target.value)}
                className="w-full pl-9 pr-3 py-2 text-xs sm:text-sm rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-brand-navy/20"
              />
            </div>

            <div className="flex items-center gap-2 w-full sm:w-auto">
              <select
                value={verificationFilter}
                onChange={e => setVerificationFilter(e.target.value)}
                className="py-2 px-3 text-xs font-bold rounded-xl border border-slate-200 bg-white text-slate-800 focus:outline-none cursor-pointer"
              >
                <option value="ALL">All Verification Statuses</option>
                <option value="PENDING_VERIFICATION">Pending Verification ({pendingCount})</option>
                <option value="VERIFIED">Verified ({verifiedCount})</option>
                <option value="REJECTED">Rejected ({rejectedCount})</option>
              </select>

              <button
                type="button"
                onClick={loadPaymentSubmissions}
                disabled={verificationLoading}
                className="p-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-600 cursor-pointer"
                title="Refresh Queue"
              >
                <RefreshCw className={`w-4 h-4 ${verificationLoading ? 'animate-spin' : ''}`} />
              </button>
            </div>
          </div>

          {/* Verification Table */}
          <Card>
            <Card.Content className="p-0 overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs sm:text-sm">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold uppercase text-[11px] tracking-wider">
                  <tr>
                    <th className="p-4">Participant &amp; Contact</th>
                    <th className="p-4">Item &amp; Type</th>
                    <th className="p-4">Amount</th>
                    <th className="p-4">Payment Method</th>
                    <th className="p-4">UTR / Screenshot</th>
                    <th className="p-4">Submission Date</th>
                    <th className="p-4">Current Status</th>
                    <th className="p-4 text-right">Verification Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 font-medium">
                  {filteredSubmissions.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="p-8 text-center text-slate-500">
                        {verificationLoading ? 'Loading payment verification submissions...' : 'No payment submissions found matching the selected filter.'}
                      </td>
                    </tr>
                  ) : (
                    filteredSubmissions.map(sub => (
                      <tr key={sub.id} className="hover:bg-slate-50/80 transition-colors">
                        {/* Participant */}
                        <td className="p-4">
                          <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200">
                            {sub.referenceNumber}
                          </span>
                          <p className="font-extrabold text-slate-900 text-sm mt-1">{sub.participantName}</p>
                          <div className="text-[11px] text-slate-500 space-y-0.5">
                            <p>📞 {sub.phone}</p>
                            {sub.email && <p className="truncate max-w-[160px]">✉️ {sub.email}</p>}
                          </div>
                        </td>

                        {/* Item */}
                        <td className="p-4">
                          <span className="inline-block text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-md bg-brand-yellow/20 text-brand-navy border border-amber-200/80">
                            {sub.itemType}
                          </span>
                          <p className="font-bold text-slate-800 text-xs sm:text-sm line-clamp-1 mt-1">{sub.itemTitle}</p>
                        </td>

                        {/* Amount */}
                        <td className="p-4">
                          <span className="font-black text-brand-navy text-sm sm:text-base">₹{sub.amount}</span>
                          <span className="text-[10px] text-slate-400 block font-semibold">INR</span>
                        </td>

                        {/* Payment Method */}
                        <td className="p-4">
                          <span className="inline-flex items-center gap-1 font-bold text-xs px-2.5 py-1 rounded-xl bg-slate-100 text-slate-800 border border-slate-200">
                            {sub.paymentMethod === 'MANUAL_UPI' ? 'UPI Transfer' : sub.paymentMethod === 'MANUAL_BANK' ? 'Bank Transfer' : 'Online Gateway'}
                          </span>
                        </td>

                        {/* UTR & Screenshot Proof */}
                        <td className="p-4">
                          {sub.utrNumber ? (
                            <div className="flex items-center gap-1.5">
                              <span className="font-mono font-bold text-xs text-brand-navy bg-slate-100 px-2 py-0.5 rounded border border-slate-200 truncate max-w-[130px]">
                                {sub.utrNumber}
                              </span>
                              <button
                                type="button"
                                onClick={() => copyToClipboard(sub.utrNumber!, sub.id)}
                                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                                title="Copy UTR"
                              >
                                {copiedId === sub.id ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                              </button>
                            </div>
                          ) : (
                            <span className="text-slate-400 text-xs">No UTR</span>
                          )}

                          {sub.screenshotUrl && (
                            <button
                              type="button"
                              onClick={() => setPreviewScreenshotUrl(sub.screenshotUrl!)}
                              className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-bold text-brand-orange hover:text-orange-700 cursor-pointer"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              <span>View Receipt Screenshot</span>
                            </button>
                          )}
                        </td>

                        {/* Submission Date */}
                        <td className="p-4 text-xs text-slate-600 font-semibold">
                          {new Date(sub.createdAt).toLocaleDateString('en-IN', {
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric',
                          })}
                          <span className="block text-[10px] text-slate-400">
                            {new Date(sub.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </span>
                        </td>

                        {/* Status */}
                        <td className="p-4">
                          <span
                            className={`inline-block px-3 py-1 rounded-full text-xs font-black uppercase tracking-wider ${
                              sub.status === 'VERIFIED'
                                ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                                : sub.status === 'PENDING_VERIFICATION'
                                ? 'bg-amber-100 text-amber-800 border border-amber-300 animate-pulse'
                                : 'bg-rose-100 text-rose-800 border border-rose-300'
                            }`}
                          >
                            {sub.status === 'VERIFIED' ? 'Verified' : sub.status === 'PENDING_VERIFICATION' ? 'Pending Verification' : 'Rejected'}
                          </span>
                          {sub.verifiedBy && (
                            <p className="text-[10px] text-slate-400 mt-1">By: {sub.verifiedBy}</p>
                          )}
                          {sub.rejectionReason && (
                            <p className="text-[10px] text-rose-500 font-semibold mt-0.5 line-clamp-1" title={sub.rejectionReason}>
                              Note: {sub.rejectionReason}
                            </p>
                          )}
                        </td>

                        {/* Actions */}
                        <td className="p-4 text-right">
                          {sub.status === 'PENDING_VERIFICATION' ? (
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                type="button"
                                disabled={actionLoadingId === sub.id}
                                onClick={() => handleVerify(sub)}
                                className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs inline-flex items-center gap-1 shadow-xs transition-all cursor-pointer disabled:opacity-50"
                                title="Approve and confirm payment"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                <span>Approve</span>
                              </button>

                              <button
                                type="button"
                                disabled={actionLoadingId === sub.id}
                                onClick={() => {
                                  setRejectModalRecord(sub);
                                  setRejectionReason('');
                                }}
                                className="px-2.5 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-bold text-xs inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                                title="Reject payment"
                              >
                                <XCircle className="w-3.5 h-3.5" />
                                <span>Reject</span>
                              </button>
                            </div>
                          ) : sub.status === 'VERIFIED' ? (
                            <span className="text-xs font-bold text-emerald-700 inline-flex items-center gap-1">
                              <CheckCircle2 className="w-4 h-4" /> Verified
                            </span>
                          ) : (
                            <span className="text-xs font-bold text-rose-600 inline-flex items-center gap-1">
                              <XCircle className="w-4 h-4" /> Rejected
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
        </div>
      )}

      {/* ======================================================================= */}
      {/* TAB 2: STUDENT COURSE FEE LEDGER (PRESERVED WORKING FEATURE)           */}
      {/* ======================================================================= */}
      {activeTab === 'LEDGER' && (
        <div className="space-y-6 animate-in fade-in duration-200">
          
          {/* Summary Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            <Card className="bg-emerald-50 border-emerald-200">
              <Card.Content className="p-6">
                <p className="text-xs font-bold text-emerald-800 uppercase tracking-wider">Total Collected Revenue</p>
                <p className="text-3xl font-black text-emerald-900 mt-1">₹{totalCollected.toLocaleString()} INR</p>
              </Card.Content>
            </Card>

            <Card className="bg-amber-50 border-amber-200">
              <Card.Content className="p-6">
                <p className="text-xs font-bold text-amber-800 uppercase tracking-wider">Pending / Overdue Fees</p>
                <p className="text-3xl font-black text-amber-900 mt-1">₹{totalPending.toLocaleString()} INR</p>
              </Card.Content>
            </Card>

            <Card className="bg-blue-50 border-blue-200">
              <Card.Content className="p-6">
                <p className="text-xs font-bold text-blue-800 uppercase tracking-wider">Payment Reminders</p>
                <p className="text-sm font-bold text-blue-900 mt-2">Demo contact details are not configured.</p>
              </Card.Content>
            </Card>
          </div>

          {/* Filters */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-white p-4 rounded-2xl border border-slate-200">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
              <input
                type="text"
                placeholder="Search student ID, name..."
                value={searchTerm}
                onChange={e => setSearchTerm(e.target.value)}
                className="w-full pl-9 pr-3 py-2 text-sm rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-brand-blue"
              />
            </div>

            <div>
              <select
                value={statusFilter}
                onChange={e => setStatusFilter(e.target.value)}
                className="w-full py-2 px-3 text-sm rounded-xl border border-slate-200 bg-white font-medium focus:outline-none cursor-pointer"
              >
                <option value="ALL">All Payment Statuses</option>
                <option value="PAID">PAID</option>
                <option value="PENDING">PENDING</option>
                <option value="OVERDUE">OVERDUE</option>
              </select>
            </div>
          </div>

          {/* Table */}
          <Card>
            <Card.Content className="p-0 overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs sm:text-sm">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold uppercase">
                  <tr>
                    <th className="p-4">Student &amp; Parent</th>
                    <th className="p-4">Course Item</th>
                    <th className="p-4">Amount</th>
                    <th className="p-4">Due Date</th>
                    <th className="p-4">Payment Status</th>
                    <th className="p-4 text-right">WhatsApp Reminder</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 font-medium">
                  {filteredFees.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="p-8 text-center text-slate-500">
                        No fee records in database. Fee payments will appear here as students enroll.
                      </td>
                    </tr>
                  ) : (
                    filteredFees.map(fee => (
                      <tr key={fee.id} className="hover:bg-slate-50/80">
                        <td className="p-4">
                          <span className="font-extrabold text-brand-navy">{fee.studentId}</span>
                          <p className="font-bold text-slate-900 text-base">{fee.studentName}</p>
                          <span className="text-xs text-slate-500">Parent: {fee.parentName}</span>
                        </td>
                        <td className="p-4 font-bold text-slate-800">{fee.courseName}</td>
                        <td className="p-4 font-extrabold text-brand-navy">₹{fee.amount.toLocaleString()} INR</td>
                        <td className="p-4 text-xs font-semibold text-slate-600">{fee.dueDate}</td>
                        <td className="p-4">
                          <select
                            value={fee.status}
                            onChange={(e) => handleFeeRecordStatusChange(fee.id, e.target.value as any)}
                            className={`px-3 py-1.5 rounded-full text-xs font-black border cursor-pointer transition-all outline-none shadow-xs ${
                              fee.status === 'PAID'
                                ? 'bg-emerald-50 text-emerald-800 border-emerald-300 focus:ring-2 focus:ring-emerald-400'
                                : fee.status === 'PENDING'
                                ? 'bg-amber-50 text-amber-800 border-amber-300 focus:ring-2 focus:ring-amber-400'
                                : 'bg-rose-50 text-rose-800 border-rose-300 focus:ring-2 focus:ring-rose-400'
                            }`}
                            title="Change payment status (PAID, PENDING, OVERDUE)"
                          >
                            <option value="PAID" className="bg-white text-emerald-800 font-bold">● PAID</option>
                            <option value="PENDING" className="bg-white text-amber-800 font-bold">● PENDING</option>
                            <option value="OVERDUE" className="bg-white text-rose-800 font-bold">● OVERDUE</option>
                          </select>
                        </td>
                        <td className="p-4 text-right">
                          <a
                            href={getWhatsAppLink(`Hello ${fee.parentName}, fee notice regarding ${fee.studentName}'s ${fee.courseName} fee (₹${fee.amount} INR)...`)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-500 text-white font-bold text-xs hover:bg-emerald-600 transition-all cursor-pointer shadow-xs"
                            title="Send WhatsApp payment reminder"
                          >
                            <MessageSquare className="w-3.5 h-3.5" /> Send Reminder
                          </a>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </Card.Content>
          </Card>
        </div>
      )}

      {/* ======================================================================= */}
      {/* SCREENSHOT PREVIEW MODAL                                              */}
      {/* ======================================================================= */}
      {previewScreenshotUrl && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/70 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setPreviewScreenshotUrl(null)}
        >
          <div
            className="bg-white rounded-3xl max-w-lg w-full p-6 space-y-4 shadow-2xl border border-slate-200"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex justify-between items-center border-b border-slate-100 pb-3">
              <h3 className="font-extrabold text-brand-navy text-sm sm:text-base flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-600" />
                Submitted Payment Screenshot Proof
              </h3>
              <button
                type="button"
                onClick={() => setPreviewScreenshotUrl(null)}
                className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 font-bold flex items-center justify-center cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="rounded-2xl border border-slate-200 overflow-hidden max-h-[60vh] bg-slate-100 flex items-center justify-center">
              <img
                src={previewScreenshotUrl}
                alt="Payment proof screenshot"
                className="w-full h-auto object-contain max-h-[60vh]"
                onError={(e) => {
                  (e.target as any).src = 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="300" height="200" viewBox="0 0 300 200"><rect width="100%" height="100%" fill="%23122144"/><text x="50%" y="50%" fill="%23FDC840" font-family="sans-serif" font-size="14" font-weight="bold" text-anchor="middle">Payment Screenshot Attached</text></svg>';
                }}
              />
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => setPreviewScreenshotUrl(null)}
                className="px-5 py-2 rounded-xl bg-brand-navy text-white text-xs font-bold hover:bg-slate-800 cursor-pointer"
              >
                Close Preview
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================================= */}
      {/* REJECTION REASON MODAL                                                */}
      {/* ======================================================================= */}
      {rejectModalRecord && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/70 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setRejectModalRecord(null)}
        >
          <div
            className="bg-white rounded-3xl max-w-md w-full p-6 space-y-4 shadow-2xl border border-slate-200"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex justify-between items-center border-b border-slate-100 pb-3">
              <h3 className="font-extrabold text-rose-700 text-base flex items-center gap-2">
                <XCircle className="w-5 h-5 text-rose-600" />
                Reject Payment Submission
              </h3>
              <button
                type="button"
                onClick={() => setRejectModalRecord(null)}
                className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 font-bold flex items-center justify-center cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="space-y-3 text-xs text-slate-700">
              <p>
                Rejecting submission <strong>{rejectModalRecord.referenceNumber}</strong> for participant <strong>{rejectModalRecord.participantName}</strong> (₹{rejectModalRecord.amount}).
              </p>

              <div>
                <label className="block text-xs font-bold text-slate-800 mb-1">
                  Reason for Rejection *
                </label>
                <textarea
                  rows={3}
                  placeholder="e.g. UTR number not found in SBI bank account statement or amount mismatch."
                  value={rejectionReason}
                  onChange={e => setRejectionReason(e.target.value)}
                  className="w-full p-3 rounded-xl border border-slate-200 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-rose-200"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setRejectModalRecord(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-slate-700 text-xs font-bold hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmReject}
                className="px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-black cursor-pointer shadow-sm"
              >
                Confirm Rejection
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
