import crypto from 'crypto';

/**
 * PayU India integration helper.
 * Generates SHA-512 request hash and validates reverse response hash according to PayU India specification.
 */
export class PayUService {
  /**
   * Generate a PayU Request Hash (SHA-512).
   * Exact PayU Sequence:
   * key|txnid|amount|productinfo|firstname|email|udf1|udf2|udf3|udf4|udf5||||||SALT
   */
  static generateHash(
    payload: {
      key: string;
      txnid: string;
      amount: string; // two-decimal string, e.g. "99.00"
      productinfo: string; // alphanumeric/clean string
      firstname: string;
      email: string;
      udf1?: string;
      udf2?: string;
      udf3?: string;
      udf4?: string;
      udf5?: string;
    },
    salt: string
  ): string {
    const parts = [
      payload.key,
      payload.txnid,
      payload.amount,
      payload.productinfo,
      payload.firstname,
      payload.email,
      payload.udf1 ?? '',
      payload.udf2 ?? '',
      payload.udf3 ?? '',
      payload.udf4 ?? '',
      payload.udf5 ?? '',
      '', '', '', '', '' // udf6 to udf10 placeholders (PayU expects 11 pipes after email)
    ];
    const dataToHash = parts.join('|') + '|' + salt;
    return crypto.createHash('sha512').update(dataToHash).digest('hex');
  }

  /**
   * Validate PayU Response (Reverse) Hash.
   * Standard sequence:
   * SALT|status||||||udf5|udf4|udf3|udf2|udf1|email|firstname|productinfo|amount|txnid|key
   * If additionalCharges is present:
   * additionalCharges|SALT|status||||||udf5|udf4|udf3|udf2|udf1|email|firstname|productinfo|amount|txnid|key
   */
  static verifyResponseHash(
    response: {
      key: string;
      txnid: string;
      amount: string;
      productinfo: string;
      firstname: string;
      email: string;
      status: string;
      udf1?: string;
      udf2?: string;
      udf3?: string;
      udf4?: string;
      udf5?: string;
      additionalCharges?: string;
      hash: string;
    },
    salt: string
  ): boolean {
    if (!salt || typeof salt !== 'string' || salt.trim() === '') return false;
    if (!response || !response.hash || typeof response.hash !== 'string') return false;

    const parts = [
      salt,
      response.status,
      '', '', '', '', '', // udf10 to udf6
      response.udf5 ?? '',
      response.udf4 ?? '',
      response.udf3 ?? '',
      response.udf2 ?? '',
      response.udf1 ?? '',
      response.email ?? '',
      response.firstname ?? '',
      response.productinfo ?? '',
      response.amount,
      response.txnid,
      response.key,
    ];

    let dataToHash = parts.join('|');
    if (response.additionalCharges) {
      dataToHash = `${response.additionalCharges}|${dataToHash}`;
    }

    const calculatedHash = crypto.createHash('sha512').update(dataToHash).digest('hex').toLowerCase();
    const providedHash = response.hash.toLowerCase();
    if (calculatedHash.length !== providedHash.length) return false;

    try {
      return crypto.timingSafeEqual(Buffer.from(calculatedHash, 'utf8'), Buffer.from(providedHash, 'utf8'));
    } catch {
      return false;
    }
  }
}

/**
 * Checks whether PayU merchant credentials are configured in the environment.
 */
export function isPayUGatewayConfigured(): boolean {
  return Boolean(
    process.env.PAYU_MERCHANT_KEY &&
      process.env.PAYU_MERCHANT_SALT &&
      process.env.PAYU_MERCHANT_KEY.trim() !== '' &&
      process.env.PAYU_MERCHANT_SALT.trim() !== ''
  );
}

