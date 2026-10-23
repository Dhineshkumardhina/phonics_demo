import { getMemoryToken } from '../api/client';

export interface AcademyPaymentConfig {
  academyName: string;
  registrationMessage: string;
  upi: {
    mobile: string;
    upiId: string;
    payeeName: string;
    appsSupported: string[];
  };
  bankTransfer: {
    accountName: string;
    accountNumber: string;
    bankName: string;
    ifscCode: string;
    branch: string;
    accountType: string;
  };
  whatsappContact: string;
  whatsappDisplayNumber: string;
  contactNote: string;
  gateway?: {
    payu?: {
      enabled: boolean;
      env: string;
    };
  };
  catalog: {
    courses: Array<{
      id: string;
      code: string;
      title: string;
      amount: number;
      feeLabel: string;
      type: 'COURSE' | 'WORKSHOP';
    }>;
    notes: Array<{
      id: string;
      title: string;
      amount: number;
      feeLabel: string;
      type: 'NOTE';
    }>;
    products?: Array<{
      id: string;
      title: string;
      amount: number;
      feeLabel: string;
      type: 'PRODUCT';
    }>;
  };
}

export interface PayUOrderPayload {
  itemId: string;
  itemType: 'COURSE' | 'WORKSHOP' | 'NOTE' | 'PRODUCT' | 'DOCUMENT';
  itemTitle?: string;
  amount?: number;
  cartItems?: any[];
  participantName: string;
  email?: string;
  phone: string;
  address?: string;
  city?: string;
  pincode?: string;
}

export interface PayUOrderResponse {
  success: boolean;
  data: {
    actionUrl: string;
    params: {
      key: string;
      txnid: string;
      amount: string;
      productinfo: string;
      firstname: string;
      email: string;
      phone: string;
      surl: string;
      furl: string;
      hash: string;
      udf1?: string;
      udf2?: string;
      udf3?: string;
      udf4?: string;
      udf5?: string;
      [key: string]: string | undefined;
    };
  };
}


export interface PaymentSubmissionPayload {
  participantName: string;
  email?: string;
  phone: string;
  address?: string;
  addressNumber?: string;
  city?: string;
  pincode?: string;
  itemType: 'COURSE' | 'WORKSHOP' | 'NOTE' | 'PRODUCT' | 'DOCUMENT';
  itemId: string;
  paymentMethod: 'ONLINE_GATEWAY' | 'MANUAL_UPI' | 'MANUAL_BANK';
  utrNumber?: string;
  screenshotUrl?: string;
  gatewayTransactionId?: string;
  notes?: string;
}

export interface PaymentSubmissionResponse {
  success: boolean;
  status: 'PENDING_VERIFICATION' | 'VERIFIED' | 'REJECTED';
  message: string;
  data: {
    id: string;
    referenceNumber: string;
    participantName: string;
    itemTitle: string;
    itemType: 'COURSE' | 'WORKSHOP' | 'NOTE' | 'PRODUCT' | 'DOCUMENT';
    itemId?: string;
    amount: number;
    paymentMethod: string;
    utrNumber?: string;
    status: 'PENDING_VERIFICATION' | 'VERIFIED' | 'REJECTED';
    downloadToken?: string | null;
    downloadUrl?: string | null;
    whatsappLink?: string;
    academyWhatsApp?: string;
  };
}

export interface PaymentStatusData {
  referenceNumber: string;
  participantName: string;
  itemType: 'COURSE' | 'WORKSHOP' | 'NOTE';
  itemTitle: string;
  itemId: string;
  amount: number;
  paymentMethod: string;
  utrNumber?: string;
  status: 'PENDING_VERIFICATION' | 'VERIFIED' | 'REJECTED';
  rejectionReason?: string | null;
  verifiedAt?: string | null;
  downloadToken?: string | null;
  downloadUrl?: string | null;
}

export interface AdminPaymentRecord {
  id: string;
  referenceNumber: string;
  participantName: string;
  email?: string | null;
  phone: string;
  itemType: 'COURSE' | 'WORKSHOP' | 'NOTE';
  itemId: string;
  itemTitle: string;
  amount: number;
  paymentMethod: 'ONLINE_GATEWAY' | 'MANUAL_UPI' | 'MANUAL_BANK';
  utrNumber?: string | null;
  screenshotUrl?: string | null;
  status: 'PENDING_VERIFICATION' | 'VERIFIED' | 'REJECTED';
  rejectionReason?: string | null;
  verifiedBy?: string | null;
  verifiedAt?: string | null;
  notes?: string | null;
  createdAt: string;
  updatedAt: string;
}

export class PaymentService {
  /**
   * Fetch official academy configuration & pricing
   */
  static async getConfig(): Promise<AcademyPaymentConfig> {
    try {
      const res = await fetch('/api/payments/config');
      if (res.ok) {
        const json = await res.json();
        if (json.success && json.data) {
          return json.data;
        }
      }
    } catch {
      console.warn('Could not fetch remote payment config, falling back to static config');
    }

    // High availability fallback matching academy specification
    return {
      academyName: 'Vijis Kids Academy',
      registrationMessage:
        'Thank you for your interest in joining our course!\n\nTo register, please provide your participant details and complete the applicable payment.',
      upi: {
        mobile: '7094736395',
        upiId: 'srsraju1997@oksbi',
        payeeName: 'Vijis Kids Academy',
        appsSupported: ['Google Pay', 'PhonePe', 'Paytm', 'BHIM', 'Any UPI App'],
      },
      bankTransfer: {
        accountName: 'Sivambiga Raju',
        accountNumber: '38716292422',
        bankName: 'State Bank of India (SBI)',
        ifscCode: 'SBIN0071004',
        branch: 'SBI Main Branch',
        accountType: 'Savings Account',
      },
      whatsappContact: '918220853392',
      whatsappDisplayNumber: '8220853392',
      contactNote: 'For payment verification screenshots and support, reach out to our WhatsApp coordinator at +91 82208 53392.',
      catalog: {
        courses: [
          { id: 'LEVEL_1', code: 'VKA-L1', title: 'Basic Phonics (Level 1 Foundation)', amount: 1000, feeLabel: 'From ₹1,000 / mo', type: 'COURSE' },
          { id: 'LEVEL_2', code: 'VKA-L2', title: 'Advanced Phonics (Level 2 Fluency)', amount: 1000, feeLabel: 'From ₹1,000 / mo', type: 'COURSE' },
          { id: 'GRAMMAR', code: 'VKA-GRM', title: 'Advanced Grammar', amount: 1000, feeLabel: 'From ₹1,000 / mo', type: 'COURSE' },
          { id: 'TAMIL_PHONICS', code: 'VKA-TAM', title: 'Tamil Phonics for Kids', amount: 4000, feeLabel: '₹4,000 / mo', type: 'COURSE' },
          { id: 'ADULT_PHONICS', code: 'VKA-MST-PHO', title: 'Phonics Teacher Training Masterclass (10 Days)', amount: 5500, feeLabel: '₹5,500 One-time', type: 'WORKSHOP' },
          { id: 'ADULT_GRAMMAR', code: 'VKA-MST-GRM', title: 'Grammar for Adults Certification (8 Days)', amount: 5500, feeLabel: '₹5,500 One-time', type: 'WORKSHOP' },
        ],
        notes: [
          { id: 'res-jolly-phonics-decodable-stories-99', title: 'Jolly Phonics: Decodable Story Lines for Kids (Groups 1 - 7 Sounds)', amount: 99, feeLabel: '₹99 One-time', type: 'NOTE' },
          { id: 'res-uploaded-study-note-doc', title: 'Phonics Study Notes & Learning Exercises', amount: 99, feeLabel: '₹99 One-time', type: 'NOTE' },
          { id: 'res-jolly-phonics-long-vowel-sounds', title: 'Jolly Phonics: Different Spellings for Long Vowel Sounds & Diphthongs', amount: 0, feeLabel: 'FREE', type: 'NOTE' },
        ],
        products: []
      }
    };
  }

  /**
   * Upload payment proof screenshot
   */
  static async uploadProof(file: File): Promise<{ proofUrl: string; fileName: string }> {
    const formData = new FormData();
    formData.append('file', file);

    const res = await fetch('/api/payments/proof-upload', {
      method: 'POST',
      body: formData,
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({ message: 'Failed to upload screenshot' }));
      throw new Error(err.message || 'Failed to upload screenshot.');
    }

    const json = await res.json();
    return json.data;
  }

  /**
   * Submit registration and payment
   */
  static async submitRegistration(payload: PaymentSubmissionPayload): Promise<PaymentSubmissionResponse> {
    const res = await fetch('/api/payments/registration', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    const text = await res.text();
    let json: any = {};
    try {
      if (text.trim()) json = JSON.parse(text);
    } catch {
      // non-JSON response body
    }

    if (!res.ok) {
      throw new Error(json.message || `Payment submission failed (${res.status}).`);
    }

    return json;
  }

  /**
   * Check status of a registration / payment
   */
  static async getStatus(referenceNumber: string): Promise<{
    status: 'PENDING_VERIFICATION' | 'VERIFIED' | 'REJECTED';
    message: string;
    data: PaymentStatusData;
  }> {
    const res = await fetch(`/api/payments/status/${encodeURIComponent(referenceNumber)}`);
    const text = await res.text();
    let json: any = {};
    try {
      if (text.trim()) json = JSON.parse(text);
    } catch {
      // non-JSON response body
    }
    if (!res.ok) {
      throw new Error(json.message || 'Could not find payment status.');
    }
    return json;
  }

  /**
   * Admin: List all payment records for verification
   */
  static async fetchAdminPayments(statusFilter: string = 'ALL'): Promise<AdminPaymentRecord[]> {
    const token = getMemoryToken();
    const res = await fetch(`/api/payments/admin/list?status=${encodeURIComponent(statusFilter)}`, {
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
    });

    if (!res.ok) {
      throw new Error('Failed to retrieve payments queue.');
    }

    const json = await res.json();
    return json.data || [];
  }

  /**
   * Admin: Approve or Reject a payment
   */
  static async verifyPayment(
    id: string,
    status: 'VERIFIED' | 'REJECTED',
    reason?: string
  ): Promise<AdminPaymentRecord> {
    const token = getMemoryToken();
    const res = await fetch(`/api/payments/admin/${encodeURIComponent(id)}/verify`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({ status, reason }),
    });

    const json = await res.json();
    if (!res.ok) {
      throw new Error(json.message || 'Failed to update payment status.');
    }

    return json.data;
  }

  /**
   * Generate standard UPI payment URI with deep link & return URL parameters
   */
  static generateUpiUri(upiId: string, payeeName: string, amount: number, note: string, txnRef?: string, returnUrl?: string): string {
    const cleanPayee = encodeURIComponent(payeeName);
    const cleanNote = encodeURIComponent(note || 'Vijis Kids Academy');
    let uri = `upi://pay?pa=${upiId}&pn=${cleanPayee}&am=${amount}&cu=INR&tn=${cleanNote}`;
    if (txnRef) {
      uri += `&tr=${encodeURIComponent(txnRef)}`;
    }
    if (returnUrl) {
      uri += `&url=${encodeURIComponent(returnUrl)}`;
    }
    return uri;
  }

  /**
   * Create a PayU hosted payment order
   */
  static async createPayUOrder(payload: PayUOrderPayload): Promise<PayUOrderResponse> {
    const res = await fetch('/api/payments/payu/create-order', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const text = await res.text();
    let json: any = {};
    try {
      if (text.trim()) json = JSON.parse(text);
    } catch {
      // non-JSON response body
    }
    if (!res.ok || !json.success) {
      throw new Error(json.message || `Failed to initiate PayU payment (${res.status}).`);
    }
    return json;
  }

  /**
   * Submit hidden POST form to redirect browser to PayU gateway
   */
  static redirectToPayUGateway(actionUrl: string, params: Record<string, string | undefined>): void {
    const form = document.createElement('form');
    form.method = 'POST';
    form.action = actionUrl;
    form.style.display = 'none';

    Object.entries(params).forEach(([key, val]) => {
      if (val !== undefined && val !== null) {
        const input = document.createElement('input');
        input.type = 'hidden';
        input.name = key;
        input.value = String(val);
        form.appendChild(input);
      }
    });

    document.body.appendChild(form);
    form.submit();
  }
}

