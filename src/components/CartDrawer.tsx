import { useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  MessageCircle,
  Minus,
  Plus,
  Smartphone,
  Trash2,
  X,
} from 'lucide-react';
import type { Order, PaymentMethod, StoreInfo } from '../../shared/types';
import { formatINR } from '../utils/format';
import { buildUpiDeepLink, type UpiAppId } from '../utils/upi';

export interface CartEntry {
  key: string;
  productId: string;
  name: string;
  variantLabel: string;
  unitPrice: number;
  quantity: number;
  imageUrl: string;
}

interface CartDrawerProps {
  open: boolean;
  items: CartEntry[];
  storeInfo: StoreInfo;
  onClose: () => void;
  onUpdateQty: (key: string, delta: number) => void;
  onRemove: (key: string) => void;
  onOrderConfirmed: (order: Order) => void;
}

const UPI_APPS: Array<{ id: UpiAppId; label: string; method: PaymentMethod; accent: string }> = [
  { id: 'phonepe', label: 'PhonePe', method: 'PhonePe UPI', accent: '#7B3FE4' },
  { id: 'gpay', label: 'Google Pay', method: 'Google Pay UPI', accent: '#4285F4' },
  { id: 'paytm', label: 'Paytm', method: 'Paytm UPI', accent: '#00BAF2' },
];

export function CartDrawer({
  open,
  items,
  storeInfo,
  onClose,
  onUpdateQty,
  onRemove,
  onOrderConfirmed,
}: CartDrawerProps) {
  const [step, setStep] = useState<'bag' | 'checkout' | 'confirmed'>('bag');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerAddress, setCustomerAddress] = useState('');
  const [postalCode, setPostalCode] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('PhonePe UPI');
  const [upiReference, setUpiReference] = useState('');
  const [notes, setNotes] = useState('');
  const [copiedUpi, setCopiedUpi] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [confirmedOrder, setConfirmedOrder] = useState<Order | null>(null);

  if (!open) return null;

  const subtotal = items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
  const qualifiesFree = subtotal >= storeInfo.freeDeliveryThreshold;
  const deliveryFee =
    items.length === 0 || paymentMethod === 'Store Pickup' || qualifiesFree ? 0 : storeInfo.deliveryFee;
  const total = subtotal + deliveryFee;
  const remainingForFree = Math.max(0, storeInfo.freeDeliveryThreshold - subtotal);
  const isUpiPayment =
    paymentMethod === 'PhonePe UPI' ||
    paymentMethod === 'Google Pay UPI' ||
    paymentMethod === 'Paytm UPI' ||
    paymentMethod === 'Any UPI App';

  const whatsappDigits = storeInfo.phoneDisplay.replace(/\D/g, '').slice(-10) || '9620183101';

  function copyUpiId() {
    navigator.clipboard?.writeText(storeInfo.upiId).catch(() => {});
    setCopiedUpi(true);
    window.setTimeout(() => setCopiedUpi(false), 2000);
  }

  function handleLaunchUpiApp(appId: UpiAppId, amount: number, note: string, method?: PaymentMethod) {
    if (method) setPaymentMethod(method);
    const link = buildUpiDeepLink(appId, {
      upiId: storeInfo.upiId,
      payeeName: storeInfo.upiPayeeName,
      amount,
      note,
    });
    const anchor = document.createElement('a');
    anchor.href = link;
    anchor.style.display = 'none';
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
  }

  async function handleCheckoutSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const resp = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerName,
          customerPhone,
          customerAddress,
          postalCode,
          paymentMethod,
          upiReference,
          notes,
          items: items.map((i) => ({
            productId: i.productId,
            variantLabel: i.variantLabel,
            quantity: i.quantity,
          })),
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setError(data.error || 'Could not place order. Please review your details.');
        return;
      }
      setConfirmedOrder(data.order);
      setStep('confirmed');
      onOrderConfirmed(data.order);
      setCustomerName('');
      setCustomerPhone('');
      setCustomerAddress('');
      setPostalCode('');
      setUpiReference('');
      setNotes('');
    } catch {
      setError('Network error while placing order. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  function handleClose() {
    if (step === 'confirmed') setStep('bag');
    setError('');
    onClose();
  }

  const inputCls =
    'w-full border border-[#2E2E38] bg-[#141418] px-3 py-2.5 text-sm text-[#F5F2EB] placeholder:text-[#6E6A63] focus:border-[#D4A84F] focus:outline-none';

  return (
    <div
      className="gm-animate-fade fixed inset-0 z-50 flex justify-end bg-[#09090C]/75"
      role="dialog"
      aria-modal="true"
      aria-label="Shopping Bag"
      onClick={(e) => {
        if (e.target === e.currentTarget) handleClose();
      }}
    >
      <div className="gm-animate-drawer-right flex h-full w-full max-w-md flex-col border-l border-[#2E2E38] bg-[#1B1B21] text-[#F5F2EB]">
        <div className="flex items-center justify-between border-b border-[#2E2E38] px-6 py-4">
          <h2 className="font-display text-2xl font-semibold text-[#F5F2EB]">
            {step === 'bag' ? 'Your Cart' : step === 'checkout' ? 'Direct UPI & Delivery' : 'Order Confirmed'}
          </h2>
          <button
            type="button"
            onClick={handleClose}
            className="inline-flex h-9 w-9 items-center justify-center text-[#A7A29A] hover:text-[#F5F2EB]"
            aria-label="Close bag"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {step === 'confirmed' && confirmedOrder ? (
          <div className="flex flex-1 flex-col justify-between overflow-y-auto p-6">
            <div>
              <div className="flex items-center gap-3">
                <CheckCircle2 className="h-7 w-7 text-[#D4A84F] shrink-0" />
                <div>
                  <div className="font-mono text-xs text-[#A7A29A]">Order {confirmedOrder.id}</div>
                  <div className="font-display text-2xl font-semibold">Thank you, {confirmedOrder.customerName}</div>
                </div>
              </div>

              <p className="mt-4 text-sm leading-relaxed text-[#CFCAC0]">
                Your order is saved at our Malleshwaram showroom. Selected payment:{' '}
                <strong className="text-[#F5F2EB]">{confirmedOrder.paymentMethod}</strong>.
              </p>

              {/* Direct UPI App Pay Buttons on confirmation receipt */}
              {confirmedOrder.paymentMethod !== 'COD' && confirmedOrder.paymentMethod !== 'Store Pickup' && (
                <div className="mt-5 border border-[#2E2E38] bg-[#22222A] p-4">
                  <div className="flex items-center justify-between text-xs text-[#A7A29A]">
                    <span>Direct UPI Payment</span>
                    <span className="font-mono font-medium text-[#D4A84F] tabular-nums">
                      {formatINR(confirmedOrder.total)}
                    </span>
                  </div>
                  <div className="mt-2 flex items-center justify-between gap-2 border border-[#2E2E38] bg-[#141418] px-3 py-2">
                    <span className="font-mono text-xs text-[#F5F2EB] truncate">{storeInfo.upiId}</span>
                    <button
                      type="button"
                      onClick={copyUpiId}
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-[#D4A84F] hover:text-[#E3BA68] whitespace-nowrap shrink-0"
                    >
                      {copiedUpi ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                      {copiedUpi ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                  <div className="mt-3 grid grid-cols-3 gap-2">
                    {UPI_APPS.map((app) => (
                      <button
                        key={app.id}
                        type="button"
                        onClick={() =>
                          handleLaunchUpiApp(app.id, confirmedOrder.total, `Geetha Metals ${confirmedOrder.id}`)
                        }
                        className="flex flex-col items-center justify-center gap-1 border border-[#2E2E38] bg-[#141418] px-2 py-2.5 text-[11px] font-medium text-[#F5F2EB] transition-colors hover:border-[#D4A84F]"
                      >
                        <span
                          className="h-2.5 w-2.5 rounded-full"
                          style={{ backgroundColor: app.accent }}
                          aria-hidden="true"
                        />
                        {app.label}
                      </button>
                    ))}
                  </div>
                  <a
                    href={`https://wa.me/91${whatsappDigits}?text=${encodeURIComponent(
                      `Hello Geetha Metals, I placed order ${confirmedOrder.id} for ${formatINR(
                        confirmedOrder.total,
                      )} and am sharing my UPI payment screenshot.`,
                    )}`}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-3 flex w-full items-center justify-center gap-2 bg-[#1F8A4C] px-3 py-2 text-xs font-medium text-white hover:bg-[#26A058]"
                  >
                    <MessageCircle className="h-3.5 w-3.5" />
                    Send Payment Screenshot on WhatsApp
                  </a>
                </div>
              )}

              <div className="mt-5 divide-y divide-[#2E2E38] border-y border-[#2E2E38] text-sm">
                {confirmedOrder.items.map((item, idx) => (
                  <div key={`${item.productId}-${idx}`} className="flex justify-between py-3">
                    <div>
                      <div className="font-medium text-[#F5F2EB]">{item.name}</div>
                      <div className="text-xs text-[#A7A29A]">
                        {item.variantLabel} × {item.quantity}
                      </div>
                    </div>
                    <div className="font-mono tabular-nums text-[#D4A84F]">
                      {formatINR(item.unitPrice * item.quantity)}
                    </div>
                  </div>
                ))}
              </div>

              <div className="mt-4 space-y-1.5 text-sm">
                <div className="flex justify-between text-[#A7A29A]">
                  <span>Subtotal</span>
                  <span className="font-mono tabular-nums">{formatINR(confirmedOrder.subtotal)}</span>
                </div>
                <div className="flex justify-between text-[#A7A29A]">
                  <span>Delivery</span>
                  <span className="font-mono tabular-nums">
                    {confirmedOrder.deliveryFee === 0 ? 'Free' : formatINR(confirmedOrder.deliveryFee)}
                  </span>
                </div>
                <div className="flex justify-between border-t border-[#2E2E38] pt-2 font-medium text-[#F5F2EB]">
                  <span>Total</span>
                  <span className="font-mono tabular-nums text-[#D4A84F]">{formatINR(confirmedOrder.total)}</span>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={handleClose}
              className="mt-6 w-full bg-[#D4A84F] py-3 text-sm font-semibold text-[#141418] hover:bg-[#E3BA68]"
            >
              Continue Browsing
            </button>
          </div>
        ) : step === 'checkout' ? (
          <form onSubmit={handleCheckoutSubmit} className="flex flex-1 flex-col overflow-y-auto p-6">
            <div className="space-y-4">
              {/* Direct UPI App Pay Box */}
              <div className="border border-[#2E2E38] bg-[#22222A] p-4">
                <div className="flex items-center gap-2 text-xs font-medium text-[#F5F2EB]">
                  <Smartphone className="h-4 w-4 text-[#D4A84F]" />
                  Direct UPI Pay (PhonePe / GPay / Paytm)
                </div>
                <p className="mt-1 text-[11px] leading-relaxed text-[#A7A29A]">
                  Tap an app to pay{' '}
                  <span className="font-mono font-medium text-[#D4A84F] tabular-nums">{formatINR(total)}</span>{' '}
                  directly to <strong className="text-[#F5F2EB]">{storeInfo.upiPayeeName}</strong>.
                </p>

                <div className="mt-3 grid grid-cols-3 gap-2">
                  {UPI_APPS.map((app) => (
                    <button
                      key={app.id}
                      type="button"
                      onClick={() =>
                        handleLaunchUpiApp(app.id, total, 'Geetha Metals Order', app.method)
                      }
                      className={`flex flex-col items-center gap-1 border px-2 py-2.5 text-xs font-medium transition-colors ${
                        paymentMethod === app.method
                          ? 'border-[#D4A84F] bg-[#141418] text-[#F5F2EB]'
                          : 'border-[#2E2E38] bg-[#141418] text-[#A7A29A] hover:border-[#6A655D]'
                      }`}
                    >
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: app.accent }}
                        aria-hidden="true"
                      />
                      <span>{app.label}</span>
                    </button>
                  ))}
                </div>

                <div className="mt-3 flex items-center justify-between gap-2 border border-[#2E2E38] bg-[#141418] px-3 py-2">
                  <div className="min-w-0">
                    <div className="text-[10px] text-[#A7A29A]">Store UPI ID</div>
                    <div className="truncate font-mono text-xs text-[#F5F2EB]">{storeInfo.upiId}</div>
                  </div>
                  <button
                    type="button"
                    onClick={copyUpiId}
                    className="inline-flex items-center gap-1 border border-[#2E2E38] bg-[#22222A] px-2.5 py-1 text-[11px] font-medium text-[#D4A84F] hover:border-[#D4A84F] whitespace-nowrap shrink-0"
                  >
                    {copiedUpi ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                    {copiedUpi ? 'Copied' : 'Copy'}
                  </button>
                </div>

                <a
                  href={buildUpiDeepLink('generic', {
                    upiId: storeInfo.upiId,
                    payeeName: storeInfo.upiPayeeName,
                    amount: total,
                    note: 'Geetha Metals Order',
                  })}
                  onClick={() => setPaymentMethod('Any UPI App')}
                  className="mt-2 inline-flex items-center gap-1 text-[11px] font-medium text-[#D4A84F] hover:underline"
                >
                  Open any other UPI app
                  <ExternalLink className="h-3 w-3" />
                </a>

                {isUpiPayment && (
                  <div className="mt-3">
                    <label className="mb-1 block text-[11px] font-medium text-[#F5F2EB]">
                      UTR / Transaction Ref (Optional, after paying)
                    </label>
                    <input
                      value={upiReference}
                      onChange={(e) => setUpiReference(e.target.value)}
                      placeholder="12-digit UPI reference number"
                      className="w-full border border-[#2E2E38] bg-[#141418] px-2.5 py-2 font-mono text-xs text-[#F5F2EB] placeholder:text-[#6E6A63] focus:border-[#D4A84F] focus:outline-none"
                    />
                  </div>
                )}

                <div className="mt-3 flex gap-2 border-t border-[#2E2E38] pt-3">
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('COD')}
                    className={`flex-1 border px-2 py-1.5 text-[11px] font-medium ${
                      paymentMethod === 'COD'
                        ? 'border-[#D4A84F] bg-[#D4A84F] text-[#141418]'
                        : 'border-[#2E2E38] bg-[#141418] text-[#A7A29A]'
                    }`}
                  >
                    Cash on Delivery
                  </button>
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('Store Pickup')}
                    className={`flex-1 border px-2 py-1.5 text-[11px] font-medium ${
                      paymentMethod === 'Store Pickup'
                        ? 'border-[#D4A84F] bg-[#D4A84F] text-[#141418]'
                        : 'border-[#2E2E38] bg-[#141418] text-[#A7A29A]'
                    }`}
                  >
                    Store Pickup (Free)
                  </button>
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#F5F2EB]">Full Name</label>
                <input
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Ananya Rao"
                  className={inputCls}
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#F5F2EB]">Mobile Number</label>
                <input
                  required
                  type="tel"
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="98450 XXXXX"
                  className={`${inputCls} font-mono`}
                />
              </div>

              {paymentMethod !== 'Store Pickup' && (
                <>
                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-[#F5F2EB]">Delivery Address</label>
                    <textarea
                      required
                      rows={2}
                      value={customerAddress}
                      onChange={(e) => setCustomerAddress(e.target.value)}
                      placeholder="House / Flat No., Street, Landmark"
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-[#F5F2EB]">Postal Code</label>
                    <input
                      required
                      maxLength={6}
                      value={postalCode}
                      onChange={(e) => setPostalCode(e.target.value.replace(/\D/g, ''))}
                      placeholder="560003"
                      className={`${inputCls} font-mono`}
                    />
                  </div>
                </>
              )}

              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#F5F2EB]">
                  Gift Wrap / Order Note (Optional)
                </label>
                <input
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Festival gift wrapping or preferred delivery window"
                  className={inputCls}
                />
              </div>

              {error && (
                <div className="border border-[#B94A48]/50 bg-[#B94A48]/15 px-3 py-2 text-xs text-[#F2A4A2]">
                  {error}
                </div>
              )}
            </div>

            <div className="mt-5 space-y-3 border-t border-[#2E2E38] pt-4">
              <div className="flex justify-between text-sm font-medium text-[#F5F2EB]">
                <span>Total Payable ({paymentMethod})</span>
                <span className="font-mono tabular-nums text-[#D4A84F]">{formatINR(total)}</span>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setStep('bag')}
                  className="border border-[#2E2E38] px-4 py-3 text-xs font-medium text-[#F5F2EB] hover:bg-[#22222A]"
                >
                  Back
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex-1 bg-[#D4A84F] py-3 text-sm font-semibold text-[#141418] hover:bg-[#E3BA68] disabled:bg-[#2E2E38] disabled:text-[#7C776F]"
                >
                  {submitting ? 'Placing Order…' : 'Place Order'}
                </button>
              </div>
            </div>
          </form>
        ) : (
          <>
            {items.length > 0 && (
              <div className="border-b border-[#2E2E38] bg-[#22222A] px-6 py-2.5 text-xs text-[#CFCAC0]">
                {qualifiesFree ? (
                  'Your order qualifies for complimentary Bengaluru delivery.'
                ) : (
                  <>
                    Add{' '}
                    <span className="font-mono font-medium text-[#D4A84F] tabular-nums">
                      {formatINR(remainingForFree)}
                    </span>{' '}
                    more for free Bengaluru delivery.
                  </>
                )}
              </div>
            )}

            <div className="flex-1 overflow-y-auto px-6 py-4">
              {items.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center py-12 text-center">
                  <p className="font-display text-2xl text-[#F5F2EB]">Your cart is empty</p>
                  <p className="mt-2 max-w-xs text-xs leading-relaxed text-[#A7A29A]">
                    Explore brass temple lamps, copper vessels, panchaloha idols, and German silver giftware from our
                    Malleshwaram showroom.
                  </p>
                </div>
              ) : (
                <ul className="divide-y divide-[#2E2E38]">
                  {items.map((item) => (
                    <li key={item.key} className="flex gap-4 py-4">
                      <img
                        src={item.imageUrl}
                        alt={item.name}
                        referrerPolicy="no-referrer"
                        className="h-20 w-24 shrink-0 border border-[#2E2E38] bg-[#101014] object-cover"
                      />
                      <div className="flex flex-1 flex-col">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="font-display text-lg leading-tight font-semibold text-[#F5F2EB]">
                              {item.name}
                            </div>
                            <div className="text-xs text-[#A7A29A]">{item.variantLabel}</div>
                          </div>
                          <button
                            type="button"
                            onClick={() => onRemove(item.key)}
                            className="p-1 text-[#7C776F] hover:text-[#E06C65]"
                            aria-label={`Remove ${item.name}`}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>

                        <div className="mt-auto flex items-center justify-between pt-2">
                          <div className="inline-flex items-center border border-[#2E2E38] bg-[#141418]">
                            <button
                              type="button"
                              onClick={() => onUpdateQty(item.key, -1)}
                              className="px-2 py-1 text-[#F5F2EB] hover:bg-[#22222A]"
                              aria-label="Decrease quantity"
                            >
                              <Minus className="h-3 w-3" />
                            </button>
                            <span className="w-7 text-center font-mono text-xs tabular-nums">{item.quantity}</span>
                            <button
                              type="button"
                              onClick={() => onUpdateQty(item.key, 1)}
                              className="px-2 py-1 text-[#F5F2EB] hover:bg-[#22222A]"
                              aria-label="Increase quantity"
                            >
                              <Plus className="h-3 w-3" />
                            </button>
                          </div>
                          <span className="font-mono text-sm font-medium text-[#D4A84F] tabular-nums">
                            {formatINR(item.unitPrice * item.quantity)}
                          </span>
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {items.length > 0 && (
              <div className="space-y-3 border-t border-[#2E2E38] bg-[#141418] px-6 py-5">
                <div className="space-y-1.5 text-sm">
                  <div className="flex justify-between text-[#A7A29A]">
                    <span>Subtotal</span>
                    <span className="font-mono tabular-nums">{formatINR(subtotal)}</span>
                  </div>
                  <div className="flex justify-between text-[#A7A29A]">
                    <span>Delivery</span>
                    <span className="font-mono tabular-nums">
                      {qualifiesFree ? 'Free' : formatINR(storeInfo.deliveryFee)}
                    </span>
                  </div>
                  <div className="flex justify-between border-t border-[#2E2E38] pt-2 font-medium text-[#F5F2EB]">
                    <span>Estimated Total</span>
                    <span className="font-mono tabular-nums text-[#D4A84F]">
                      {formatINR(subtotal + (qualifiesFree ? 0 : storeInfo.deliveryFee))}
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setStep('checkout')}
                  className="w-full bg-[#D4A84F] py-3 text-sm font-semibold text-[#141418] transition-colors hover:bg-[#E3BA68]"
                >
                  Pay via PhonePe / GPay / Paytm
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
