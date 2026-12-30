export type UpiAppId = 'phonepe' | 'gpay' | 'paytm' | 'generic';

export interface UpiPaymentParams {
  upiId: string;
  payeeName: string;
  amount: number;
  note: string;
}

/**
 * Generates direct UPI deep links (no Razorpay/gateway) that open PhonePe,
 * Google Pay, Paytm, or the device's default UPI app with amount & payee filled in.
 */
export function buildUpiDeepLink(app: UpiAppId, params: UpiPaymentParams): string {
  const qs = new URLSearchParams({
    pa: params.upiId.trim(),
    pn: params.payeeName.trim(),
    am: params.amount.toFixed(2),
    cu: 'INR',
    tn: params.note.trim().slice(0, 60),
  }).toString();

  switch (app) {
    case 'phonepe':
      return `phonepe://pay?${qs}`;
    case 'gpay':
      return `tez://upi/pay?${qs}`;
    case 'paytm':
      return `paytmmp://pay?${qs}`;
    default:
      return `upi://pay?${qs}`;
  }
}
