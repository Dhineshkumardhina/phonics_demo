import React, { useState, useEffect } from 'react';
import { ParentService } from '../../services/parentService';
import type { ParentPaymentItem, ParentInvoiceData } from '../../services/parentService';
import {
  CreditCard,
  Printer,
  CheckCircle2,
  Clock,
  XCircle,
  X,
  FileText,
  AlertCircle,
  ShieldCheck
} from 'lucide-react';

export const ParentPayments: React.FC = () => {
  const [payments, setPayments] = useState<ParentPaymentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Invoice modal state
  const [selectedInvoice, setSelectedInvoice] = useState<ParentInvoiceData | null>(null);
  const [invoiceLoading, setInvoiceLoading] = useState(false);
  const [invoiceError, setInvoiceError] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;
    const fetchPayments = async () => {
      try {
        setLoading(true);
        setError(null);
        const res = await ParentService.getPayments();
        if (isMounted) {
          setPayments(res);
        }
      } catch (err: any) {
        if (isMounted) {
          console.error('Error fetching payments:', err);
          setError(err?.response?.data?.message || 'Failed to load tuition records');
        }
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    fetchPayments();
    return () => {
      isMounted = false;
    };
  }, []);

  const handleOpenInvoice = async (invoiceId: string) => {
    try {
      setInvoiceLoading(true);
      setInvoiceError(null);
      const data = await ParentService.getInvoice(invoiceId);
      setSelectedInvoice(data);
    } catch (err: any) {
      console.error('Failed to load invoice:', err);
      setInvoiceError(err?.response?.data?.message || 'Failed to retrieve invoice details');
    } finally {
      setInvoiceLoading(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  if (loading && payments.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[50vh]">
        <div className="animate-spin rounded-full h-10 w-10 border-4 border-brand-yellow border-t-brand-navy"></div>
        <p className="mt-3 text-sm font-bold text-slate-500">Loading fee records...</p>
      </div>
    );
  }

  const totalPaid = payments
    .filter((p) => p.status === 'COMPLETED')
    .reduce((sum, p) => sum + p.amount, 0);

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Header */}
      <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <span className="text-[11px] font-black uppercase tracking-wider text-brand-orange bg-amber-50 px-2.5 py-0.5 rounded-full">
            Tuition & Receipts
          </span>
          <h2 className="text-xl md:text-2xl font-black text-slate-800 mt-1">
            Tuition Fees & Official Receipts
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Transparent records of all tuition fees, GST receipts, and transaction references for your child.
          </p>
        </div>

        <div className="flex items-center gap-3 bg-slate-50 border border-slate-200 px-4 py-2.5 rounded-xl">
          <CreditCard className="w-6 h-6 text-brand-navy shrink-0" />
          <div>
            <p className="text-[10px] font-bold text-slate-400 uppercase">Tuition Paid</p>
            <p className="text-2xl font-black text-brand-navy leading-none">
              ₹{totalPaid.toLocaleString('en-IN')}
            </p>
          </div>
        </div>
      </div>

      {error && (
        <div className="bg-rose-50 border border-rose-200 text-rose-800 text-sm p-4 rounded-xl flex items-center gap-3">
          <AlertCircle className="w-5 h-5 text-rose-500 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Payments Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase tracking-wider">
              <tr>
                <th className="py-3.5 px-4">Invoice #</th>
                <th className="py-3.5 px-4">Child / Student</th>
                <th className="py-3.5 px-4">Course Description</th>
                <th className="py-3.5 px-4">Amount</th>
                <th className="py-3.5 px-4">Payment Method</th>
                <th className="py-3.5 px-4">Date</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4 text-right">Receipt</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {payments.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-slate-400">
                    No payment records found for your account.
                  </td>
                </tr>
              ) : (
                payments.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3.5 px-4 font-mono font-bold text-brand-navy">
                      {p.invoiceNumber}
                    </td>
                    <td className="py-3.5 px-4">
                      <p className="font-extrabold text-slate-800">{p.childName}</p>
                      <p className="text-[10px] text-slate-400 font-mono">{p.studentIdNumber}</p>
                    </td>
                    <td className="py-3.5 px-4 text-slate-700 font-medium">
                      {p.courseTitle}
                    </td>
                    <td className="py-3.5 px-4 font-extrabold text-slate-900">
                      ₹{p.amount.toLocaleString('en-IN')}
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="bg-slate-100 text-slate-700 font-bold px-2 py-0.5 rounded-md text-[10px] uppercase">
                        {p.provider}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-slate-500">
                      {new Date(p.paymentDate).toLocaleDateString()}
                    </td>
                    <td className="py-3.5 px-4">
                      <span
                        className={`inline-flex items-center gap-1 text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full ${
                          p.status === 'COMPLETED'
                            ? 'bg-emerald-100 text-emerald-800'
                            : p.status === 'PENDING'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-rose-100 text-rose-800'
                        }`}
                      >
                        {p.status === 'COMPLETED' && <CheckCircle2 className="w-3 h-3" />}
                        {p.status === 'PENDING' && <Clock className="w-3 h-3" />}
                        {p.status === 'FAILED' && <XCircle className="w-3 h-3" />}
                        {p.status}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <button
                        onClick={() => handleOpenInvoice(p.id)}
                        className="bg-brand-navy/5 hover:bg-brand-navy hover:text-white text-brand-navy font-bold text-[11px] px-3 py-1.5 rounded-lg border border-slate-200 transition-all cursor-pointer inline-flex items-center gap-1.5"
                      >
                        <FileText className="w-3.5 h-3.5" />
                        View Invoice
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Invoice Modal */}
      {(selectedInvoice || invoiceLoading) && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-2xl w-full max-h-[90vh] overflow-y-auto shadow-2xl border border-slate-200 p-6 md:p-8 animate-in fade-in zoom-in-95 duration-150 relative">
            {/* Modal Controls */}
            <div className="flex items-center justify-between border-b border-slate-200 pb-4 mb-6 print:hidden">
              <div className="flex items-center gap-2">
                <span className="text-xs font-black uppercase bg-emerald-100 text-emerald-800 px-2.5 py-0.5 rounded-full">
                  Official Receipt
                </span>
                <span className="text-xs text-slate-400 font-mono">
                  {selectedInvoice?.invoiceNumber}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={handlePrint}
                  className="bg-brand-navy hover:bg-slate-800 text-brand-yellow font-black text-xs px-3.5 py-1.5 rounded-xl transition-all flex items-center gap-1.5 cursor-pointer shadow-xs"
                >
                  <Printer className="w-3.5 h-3.5" /> Print Receipt
                </button>
                <button
                  onClick={() => setSelectedInvoice(null)}
                  className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {invoiceError && (
              <div className="bg-rose-50 border border-rose-200 text-rose-800 text-xs p-3.5 rounded-xl mb-4 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-rose-500 shrink-0" />
                <span>{invoiceError}</span>
              </div>
            )}

            {invoiceLoading ? (
              <div className="py-16 text-center">
                <div className="animate-spin rounded-full h-8 w-8 border-4 border-brand-yellow border-t-brand-navy mx-auto"></div>
                <p className="mt-3 text-xs text-slate-500 font-bold">Generating invoice document...</p>
              </div>
            ) : selectedInvoice ? (
              <div className="space-y-6 text-xs text-slate-700">
                {/* Invoice Header */}
                <div className="flex justify-between items-start border-b border-slate-100 pb-6">
                  <div>
                    <h3 className="text-xl font-black text-brand-navy tracking-tight">
                      {selectedInvoice.academy.name}
                    </h3>
                    <p className="text-[11px] text-slate-500 italic mt-0.5">
                      {selectedInvoice.academy.tagline}
                    </p>
                    <p className="text-[11px] text-slate-500 mt-2 max-w-xs">
                      {selectedInvoice.academy.address}
                    </p>
                    <p className="text-[11px] text-slate-500 mt-1">
                      GSTIN: <strong className="font-mono">{selectedInvoice.academy.gstin}</strong>
                    </p>
                  </div>

                  <div className="text-right">
                    <p className="text-xs font-black text-slate-400 uppercase tracking-wider">Invoice Number</p>
                    <p className="text-lg font-black font-mono text-brand-navy">{selectedInvoice.invoiceNumber}</p>
                    <p className="text-xs text-slate-500 mt-1">
                      Date: {new Date(selectedInvoice.date).toLocaleDateString()}
                    </p>
                    <span className="inline-block mt-2 text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                      Payment {selectedInvoice.status}
                    </span>
                  </div>
                </div>

                {/* Billing & Student Details Grid */}
                <div className="grid grid-cols-2 gap-4 bg-slate-50 p-4 rounded-2xl border border-slate-100">
                  <div>
                    <p className="text-[10px] font-bold text-slate-400 uppercase">Billed To (Parent):</p>
                    <p className="text-sm font-extrabold text-slate-800 mt-0.5">
                      {selectedInvoice.billingTo.parentName}
                    </p>
                    <p className="text-[11px] text-slate-600">{selectedInvoice.billingTo.email}</p>
                    <p className="text-[11px] text-slate-600">{selectedInvoice.billingTo.phone}</p>
                    <p className="text-[11px] text-slate-500 mt-1">
                      {selectedInvoice.billingTo.address}, {selectedInvoice.billingTo.city}
                    </p>
                  </div>

                  <div>
                    <p className="text-[10px] font-bold text-slate-400 uppercase">Enrolled Student:</p>
                    <p className="text-sm font-extrabold text-slate-800 mt-0.5">
                      {selectedInvoice.student.name}
                    </p>
                    <p className="text-[11px] text-slate-600 font-mono">
                      ID: {selectedInvoice.student.studentIdNumber}
                    </p>
                    <p className="text-[11px] text-slate-600">{selectedInvoice.student.gradeOrLevel}</p>
                  </div>
                </div>

                {/* Line Items Table */}
                <div className="border border-slate-200 rounded-xl overflow-hidden">
                  <table className="w-full text-left">
                    <thead className="bg-slate-100/70 border-b border-slate-200 text-slate-600 font-bold uppercase text-[10px]">
                      <tr>
                        <th className="p-3">Course Description</th>
                        <th className="p-3 text-center">Code</th>
                        <th className="p-3 text-center">Qty</th>
                        <th className="p-3 text-right">Amount (INR)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {selectedInvoice.items.map((item, idx) => (
                        <tr key={idx}>
                          <td className="p-3">
                            <p className="font-bold text-slate-800">{item.description}</p>
                            <p className="text-[10px] text-slate-400">Curriculum Level: {item.level}</p>
                          </td>
                          <td className="p-3 text-center font-mono font-bold text-slate-600">
                            {item.courseCode}
                          </td>
                          <td className="p-3 text-center">{item.quantity}</td>
                          <td className="p-3 text-right font-bold text-slate-800">
                            ₹{item.amount.toLocaleString('en-IN')}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Total Breakdown */}
                <div className="flex justify-end">
                  <div className="w-64 space-y-1.5 border-t border-slate-200 pt-3">
                    <div className="flex justify-between text-slate-600">
                      <span>Subtotal:</span>
                      <span>₹{selectedInvoice.pricing.subtotal.toLocaleString('en-IN')}</span>
                    </div>
                    <div className="flex justify-between text-slate-600">
                      <span>GST (18% inclusive):</span>
                      <span>₹0.00</span>
                    </div>
                    <div className="flex justify-between font-black text-sm text-slate-900 border-t border-slate-200 pt-2">
                      <span>Total Paid:</span>
                      <span className="text-brand-navy">
                        ₹{selectedInvoice.pricing.totalAmount.toLocaleString('en-IN')} INR
                      </span>
                    </div>
                  </div>
                </div>

                {/* Payment Confirmation Footer */}
                <div className="p-4 bg-emerald-50/60 border border-emerald-200/80 rounded-2xl flex items-center gap-3">
                  <ShieldCheck className="w-6 h-6 text-emerald-600 shrink-0" />
                  <div className="text-[11px] text-emerald-900">
                    <p className="font-bold">
                      Payment Confirmed via {selectedInvoice.paymentMethod}
                    </p>
                    <p className="font-mono text-[10px] text-emerald-700">
                      Transaction Ref: {selectedInvoice.transactionReference}
                    </p>
                  </div>
                </div>

                {selectedInvoice.notes && (
                  <p className="text-[10px] text-slate-400 text-center italic">
                    {selectedInvoice.notes}
                  </p>
                )}
              </div>
            ) : null}
          </div>
        </div>
      )}
    </div>
  );
};
