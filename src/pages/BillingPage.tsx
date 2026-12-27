import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { CreditCard, Plus, Printer, RotateCcw, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { api, getApiErrorMessage } from '../lib/api';
import {
  type Booking,
  type Payment,
  PaymentMethod,
  PaymentStatus,
  PaymentType,
  UserRole,
} from '../types';
import {
  BTN_GOLD,
  BTN_PRIMARY,
  BTN_SECONDARY,
  CARD_CLS,
  EmptyState,
  formatCurrency,
  formatDate,
  INPUT_CLS,
  LABEL_CLS,
  Modal,
  SkeletonBlock,
  StatusText,
} from '../components/ui';

export function BillingPage() {
  const { user } = useAuth();
  const { showToast } = useToast();

  const isGuest = user?.role === UserRole.GUEST;
  const isManager =
    user?.role === UserRole.SUPER_ADMIN || user?.role === UserRole.HOTEL_MANAGER;
  const isFrontDesk = isManager || user?.role === UserRole.RECEPTIONIST;

  const [payments, setPayments] = useState<Payment[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [methodFilter, setMethodFilter] = useState('ALL');

  // Record Manual Payment modal
  const [payOpen, setPayOpen] = useState(false);
  const [payBookingId, setPayBookingId] = useState('');
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState<PaymentMethod>(PaymentMethod.UPI);
  const [payType, setPayType] = useState<PaymentType>(PaymentType.PAYMENT);
  const [payRef, setPayRef] = useState('');
  const [payUpi, setPayUpi] = useState('');
  const [payCardBrand, setPayCardBrand] = useState('Visa');
  const [payCardLast4, setPayCardLast4] = useState('');
  const [payNotes, setPayNotes] = useState('');

  // Refund modal
  const [refundOpen, setRefundOpen] = useState(false);
  const [refundBookingId, setRefundBookingId] = useState('');
  const [refundAmount, setRefundAmount] = useState('');
  const [refundNotes, setRefundNotes] = useState('');

  // Razorpay Test Mode Checkout Modal
  const [rzpOpen, setRzpOpen] = useState(false);
  const [rzpBookingId, setRzpBookingId] = useState('');
  const [rzpAmount, setRzpAmount] = useState('');
  const [rzpOrder, setRzpOrder] = useState<any>(null);
  const [rzpBusy, setRzpBusy] = useState(false);

  // Printable Receipt
  const [receipt, setReceipt] = useState<Payment | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [pRes, bRes] = await Promise.all([
        api.get('/payments', {
          params: methodFilter !== 'ALL' ? { method: methodFilter } : undefined,
        }),
        api.get('/bookings'),
      ]);
      setPayments(pRes.data.payments || []);
      setBookings(bRes.data.bookings || []);
    } catch (err) {
      showToast('error', 'Failed to load billing records', getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [methodFilter, showToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const unpaidBookings = useMemo(
    () => bookings.filter((b) => b.status !== 'CANCELLED' && b.totalAmount > b.paidAmount),
    [bookings]
  );

  const totals = useMemo(() => {
    const collected = payments
      .filter((p) => p.status === PaymentStatus.PAID && p.type !== PaymentType.REFUND)
      .reduce((s, p) => s + p.amount, 0);
    const refunded = payments
      .filter((p) => p.type === PaymentType.REFUND || p.status === PaymentStatus.REFUNDED)
      .reduce((s, p) => s + p.amount, 0);
    const pending = unpaidBookings.reduce((s, b) => s + (b.totalAmount - b.paidAmount), 0);
    return { collected, refunded, pending };
  }, [payments, unpaidBookings]);

  const handleRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/payments', {
        bookingId: payBookingId,
        amount: Number(payAmount),
        method: payMethod,
        type: payType,
        referenceCode: payRef || undefined,
        upiHandle: payMethod === PaymentMethod.UPI ? payUpi || undefined : undefined,
        cardBrand: payMethod === PaymentMethod.CARD ? payCardBrand : undefined,
        cardLast4: payMethod === PaymentMethod.CARD && /^\d{4}$/.test(payCardLast4) ? payCardLast4 : undefined,
        notes: payNotes,
      });
      showToast('success', 'Payment recorded and receipt issued');
      setPayOpen(false);
      setPayAmount('');
      setPayRef('');
      setPayCardLast4('');
      setPayUpi('');
      setPayNotes('');
      loadData();
    } catch (err) {
      showToast('error', 'Payment failed', getApiErrorMessage(err));
    }
  };

  const handleRefund = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/payments/refund', {
        bookingId: refundBookingId,
        amount: Number(refundAmount),
        notes: refundNotes,
      });
      showToast('success', 'Refund issued and balance recalculated');
      setRefundOpen(false);
      setRefundAmount('');
      setRefundNotes('');
      loadData();
    } catch (err) {
      showToast('error', 'Refund failed', getApiErrorMessage(err));
    }
  };

  const createRazorpayOrder = async () => {
    if (!rzpBookingId || Number(rzpAmount) <= 0) {
      showToast('error', 'Select a booking and enter a valid amount');
      return;
    }
    setRzpBusy(true);
    try {
      const res = await api.post('/payments/razorpay/order', {
        bookingId: rzpBookingId,
        amount: Number(rzpAmount),
      });
      setRzpOrder(res.data.order);
    } catch (err) {
      showToast('error', 'Could not create Razorpay order', getApiErrorMessage(err));
    } finally {
      setRzpBusy(false);
    }
  };

  const completeRazorpayTestPayment = async () => {
    if (!rzpOrder) return;
    setRzpBusy(true);
    try {
      const res = await api.post('/payments/razorpay/verify', {
        bookingId: rzpBookingId,
        amount: rzpOrder.amount,
        razorpay_order_id: rzpOrder.orderId,
        razorpay_payment_id: rzpOrder.sandboxPaymentId || `pay_test_${Date.now()}`,
        razorpay_signature: rzpOrder.sandboxSignature || 'invalid',
      });
      if (res.data.verified) {
        showToast('success', 'Payment verified via server HMAC-SHA256', `Receipt ${res.data.payment.receiptNumber}`);
        setRzpOpen(false);
        setRzpOrder(null);
        setRzpAmount('');
        loadData();
      }
    } catch (err) {
      showToast('error', 'Verification failed', getApiErrorMessage(err));
    } finally {
      setRzpBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-3xl sm:text-4xl font-semibold">Payments & Billing</h2>
          <p className="text-sm text-[#5B6472] dark:text-[#9CA8B8] mt-1">
            Track cash, UPI, card records, refunds, tax totals, and server-verified Razorpay test payments.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {unpaidBookings.length > 0 && (
            <button
              type="button"
              onClick={() => {
                const first = unpaidBookings[0];
                setRzpBookingId(first.id);
                setRzpAmount(String(Math.round((first.totalAmount - first.paidAmount) * 100) / 100));
                setRzpOrder(null);
                setRzpOpen(true);
              }}
              className={BTN_GOLD}
            >
              <CreditCard className="w-4 h-4" />
              <span>Razorpay test pay</span>
            </button>
          )}
          {isFrontDesk && (
            <button
              type="button"
              onClick={() => {
                if (unpaidBookings[0]) {
                  setPayBookingId(unpaidBookings[0].id);
                  setPayAmount(
                    String(
                      Math.round(
                        (unpaidBookings[0].totalAmount - unpaidBookings[0].paidAmount) * 100
                      ) / 100
                    )
                  );
                }
                setPayOpen(true);
              }}
              className={BTN_PRIMARY}
            >
              <Plus className="w-4 h-4" />
              <span>Record payment</span>
            </button>
          )}
          {isManager && (
            <button type="button" onClick={() => setRefundOpen(true)} className={BTN_SECONDARY}>
              <RotateCcw className="w-4 h-4" />
              <span>Issue refund</span>
            </button>
          )}
        </div>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className={`${CARD_CLS} p-5`}>
          <p className="text-xs text-[#647082] dark:text-[#8E9EB3]">Total Collected</p>
          <p className="text-2xl font-semibold tabular-nums mt-2 text-[#1B5E4A] dark:text-emerald-400">
            {formatCurrency(totals.collected)}
          </p>
        </div>
        <div className={`${CARD_CLS} p-5`}>
          <p className="text-xs text-[#647082] dark:text-[#8E9EB3]">Pending Balances</p>
          <p className="text-2xl font-semibold tabular-nums mt-2 text-[#96712D] dark:text-[#DFC48C]">
            {formatCurrency(totals.pending)}
          </p>
        </div>
        <div className={`${CARD_CLS} p-5`}>
          <p className="text-xs text-[#647082] dark:text-[#8E9EB3]">Total Refunded</p>
          <p className="text-2xl font-semibold tabular-nums mt-2 text-[#9E3E3E] dark:text-rose-400">
            {formatCurrency(totals.refunded)}
          </p>
        </div>
      </div>

      {/* Method Filter */}
      <div className="flex items-center gap-1 overflow-x-auto">
        {['ALL', ...Object.values(PaymentMethod)].map((m) => (
          <button
            key={m}
            type="button"
            onClick={() => setMethodFilter(m)}
            className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
              methodFilter === m
                ? 'bg-[#0B192C] text-white dark:bg-[#C9A45C] dark:text-[#08111D]'
                : 'text-[#5B6472] dark:text-[#9CA8B8] hover:bg-[#EFE9DF] dark:hover:bg-[#1B314E]'
            }`}
          >
            {m === 'ALL' ? 'All methods' : m}
          </button>
        ))}
      </div>

      {/* Ledger */}
      <div className={`${CARD_CLS} overflow-hidden`}>
        {loading ? (
          <div className="p-6 space-y-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <SkeletonBlock key={i} className="h-11 w-full" />
            ))}
          </div>
        ) : payments.length === 0 ? (
          <EmptyState
            title="No payment transactions"
            description="Recorded cash, UPI, card, or Razorpay payments will appear here."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-[#647082] dark:text-[#8E9EB3] border-b border-[#EFE9DF] dark:border-[#1B314E]">
                  <th className="py-3.5 px-5 font-medium">Receipt</th>
                  <th className="py-3.5 px-4 font-medium">Booking & Guest</th>
                  <th className="py-3.5 px-4 font-medium">Method & Reference</th>
                  <th className="py-3.5 px-4 font-medium">Date</th>
                  <th className="py-3.5 px-4 font-medium text-right">Amount</th>
                  <th className="py-3.5 px-4 font-medium">Status</th>
                  <th className="py-3.5 px-5 font-medium text-right">Receipt</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFE9DF] dark:divide-[#1B314E]">
                {payments.map((p) => (
                  <tr key={p.id} className="hover:bg-[#FAF7F2] dark:hover:bg-[#132640]">
                    <td className="py-3.5 px-5 font-mono text-xs font-medium whitespace-nowrap">
                      {p.receiptNumber}
                    </td>
                    <td className="py-3.5 px-4">
                      <p className="font-medium">{p.guest?.fullName || 'Guest'}</p>
                      <p className="text-xs font-mono text-[#647082] dark:text-[#8E9EB3]">
                        {p.booking?.referenceNumber || '—'} · {p.type}
                      </p>
                    </td>
                    <td className="py-3.5 px-4 text-xs">
                      <p className="font-medium">{p.method}</p>
                      <p className="text-[#647082] dark:text-[#8E9EB3] font-mono">
                        {p.cardLast4
                          ? `${p.cardBrand || 'Card'} •••• ${p.cardLast4}`
                          : p.upiHandle || p.referenceCode}
                      </p>
                    </td>
                    <td className="py-3.5 px-4 text-xs tabular-nums whitespace-nowrap">
                      {formatDate(p.createdAt)}
                    </td>
                    <td
                      className={`py-3.5 px-4 text-right font-semibold tabular-nums whitespace-nowrap ${
                        p.type === PaymentType.REFUND ? 'text-[#9E3E3E] dark:text-rose-400' : ''
                      }`}
                    >
                      {p.type === PaymentType.REFUND ? '−' : ''}
                      {formatCurrency(p.amount)}
                    </td>
                    <td className="py-3.5 px-4">
                      <StatusText status={p.status} />
                    </td>
                    <td className="py-3.5 px-5 text-right">
                      <button
                        type="button"
                        onClick={() => setReceipt(p)}
                        className="text-xs font-medium text-[#96712D] dark:text-[#DFC48C] hover:underline cursor-pointer"
                      >
                        View
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Record Manual Payment Modal */}
      {isFrontDesk && (
        <Modal
          open={payOpen}
          onClose={() => setPayOpen(false)}
          title="Record Payment"
          subtitle="Card numbers and CVV are never collected or stored."
          maxWidth="max-w-lg"
        >
          <form onSubmit={handleRecordPayment} className="space-y-4">
            <div>
              <label className={LABEL_CLS}>Reservation</label>
              <select
                required
                value={payBookingId}
                onChange={(e) => {
                  setPayBookingId(e.target.value);
                  const b = bookings.find((x) => x.id === e.target.value);
                  if (b) setPayAmount(String(Math.max(0, b.totalAmount - b.paidAmount)));
                }}
                className={INPUT_CLS}
              >
                <option value="">Select reservation...</option>
                {bookings
                  .filter((b) => b.status !== 'CANCELLED')
                  .map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.referenceNumber} — {b.guest?.fullName} (Due {formatCurrency(Math.max(0, b.totalAmount - b.paidAmount))})
                    </option>
                  ))}
              </select>
            </div>

            <div className="grid sm:grid-cols-3 gap-3">
              <div>
                <label className={LABEL_CLS}>Amount ($)</label>
                <input
                  type="number"
                  step="0.01"
                  min={1}
                  required
                  value={payAmount}
                  onChange={(e) => setPayAmount(e.target.value)}
                  className={INPUT_CLS}
                />
              </div>
              <div>
                <label className={LABEL_CLS}>Method</label>
                <select
                  value={payMethod}
                  onChange={(e) => setPayMethod(e.target.value as PaymentMethod)}
                  className={INPUT_CLS}
                >
                  <option value={PaymentMethod.CASH}>Cash</option>
                  <option value={PaymentMethod.UPI}>UPI</option>
                  <option value={PaymentMethod.CARD}>Card record</option>
                </select>
              </div>
              <div>
                <label className={LABEL_CLS}>Type</label>
                <select
                  value={payType}
                  onChange={(e) => setPayType(e.target.value as PaymentType)}
                  className={INPUT_CLS}
                >
                  <option value={PaymentType.PAYMENT}>Settlement</option>
                  <option value={PaymentType.ADVANCE}>Advance</option>
                </select>
              </div>
            </div>

            {payMethod === PaymentMethod.UPI && (
              <div>
                <label className={LABEL_CLS}>UPI handle (optional)</label>
                <input
                  className={INPUT_CLS}
                  placeholder="guest@okbank"
                  value={payUpi}
                  onChange={(e) => setPayUpi(e.target.value)}
                />
              </div>
            )}

            {payMethod === PaymentMethod.CARD && (
              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className={LABEL_CLS}>Card network</label>
                  <select
                    className={INPUT_CLS}
                    value={payCardBrand}
                    onChange={(e) => setPayCardBrand(e.target.value)}
                  >
                    <option value="Visa">Visa</option>
                    <option value="Mastercard">Mastercard</option>
                    <option value="Amex">Amex</option>
                  </select>
                </div>
                <div>
                  <label className={LABEL_CLS}>Last 4 digits only</label>
                  <input
                    maxLength={4}
                    pattern="\d{4}"
                    className={`${INPUT_CLS} font-mono`}
                    placeholder="4242"
                    value={payCardLast4}
                    onChange={(e) => setPayCardLast4(e.target.value.replace(/\D/g, '').slice(0, 4))}
                  />
                </div>
              </div>
            )}

            <div>
              <label className={LABEL_CLS}>Transaction reference</label>
              <input
                className={INPUT_CLS}
                placeholder="Auto-generated if blank"
                value={payRef}
                onChange={(e) => setPayRef(e.target.value)}
              />
            </div>

            <div>
              <label className={LABEL_CLS}>Notes</label>
              <input
                className={INPUT_CLS}
                placeholder="Front desk receipt note"
                value={payNotes}
                onChange={(e) => setPayNotes(e.target.value)}
              />
            </div>

            <div className="flex justify-end gap-2.5 pt-2">
              <button type="button" onClick={() => setPayOpen(false)} className={BTN_SECONDARY}>
                Cancel
              </button>
              <button type="submit" className={BTN_PRIMARY}>
                Record payment
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* Refund Modal */}
      {isManager && (
        <Modal
          open={refundOpen}
          onClose={() => setRefundOpen(false)}
          title="Issue Refund"
          subtitle="Refunds are capped at the reservation's net paid total."
          maxWidth="max-w-md"
        >
          <form onSubmit={handleRefund} className="space-y-4">
            <div>
              <label className={LABEL_CLS}>Reservation</label>
              <select
                required
                value={refundBookingId}
                onChange={(e) => setRefundBookingId(e.target.value)}
                className={INPUT_CLS}
              >
                <option value="">Select booking...</option>
                {bookings
                  .filter((b) => b.paidAmount > 0)
                  .map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.referenceNumber} — {b.guest?.fullName} (Paid {formatCurrency(b.paidAmount)})
                    </option>
                  ))}
              </select>
            </div>
            <div>
              <label className={LABEL_CLS}>Refund amount ($)</label>
              <input
                type="number"
                step="0.01"
                min={1}
                required
                value={refundAmount}
                onChange={(e) => setRefundAmount(e.target.value)}
                className={INPUT_CLS}
              />
            </div>
            <div>
              <label className={LABEL_CLS}>Reason</label>
              <textarea
                rows={2}
                required
                placeholder="Cancellation refund, rate adjustment..."
                value={refundNotes}
                onChange={(e) => setRefundNotes(e.target.value)}
                className={INPUT_CLS}
              />
            </div>
            <div className="flex justify-end gap-2.5 pt-2">
              <button type="button" onClick={() => setRefundOpen(false)} className={BTN_SECONDARY}>
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-sm font-medium rounded-lg bg-[#9E3E3E] text-white hover:bg-[#823030] cursor-pointer"
              >
                Issue refund
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* Razorpay Test Mode Checkout Modal */}
      <Modal
        open={rzpOpen}
        onClose={() => {
          setRzpOpen(false);
          setRzpOrder(null);
        }}
        title="Razorpay Test Checkout"
        subtitle="Creates a server-side order and verifies the HMAC-SHA256 payment signature."
        maxWidth="max-w-md"
      >
        {!rzpOrder ? (
          <div className="space-y-4">
            <div>
              <label className={LABEL_CLS}>Reservation with balance due</label>
              <select
                value={rzpBookingId}
                onChange={(e) => {
                  setRzpBookingId(e.target.value);
                  const b = unpaidBookings.find((x) => x.id === e.target.value);
                  if (b) setRzpAmount(String(Math.round((b.totalAmount - b.paidAmount) * 100) / 100));
                }}
                className={INPUT_CLS}
              >
                {unpaidBookings.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.referenceNumber} — Due {formatCurrency(b.totalAmount - b.paidAmount)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={LABEL_CLS}>Amount to charge ($)</label>
              <input
                type="number"
                step="0.01"
                min={1}
                value={rzpAmount}
                onChange={(e) => setRzpAmount(e.target.value)}
                className={INPUT_CLS}
              />
            </div>
            <button
              type="button"
              disabled={rzpBusy}
              onClick={createRazorpayOrder}
              className={`${BTN_GOLD} w-full py-2.5`}
            >
              {rzpBusy ? 'Creating order...' : 'Create test order'}
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="p-4 rounded-lg bg-[#FAF7F2] dark:bg-[#0B192C] border border-[#E6DED0] dark:border-[#1B314E] space-y-2 text-xs">
              <div className="flex items-center gap-2 text-[#1B5E4A] dark:text-emerald-400 font-medium">
                <ShieldCheck className="w-4 h-4" />
                <span>Order ready for test settlement</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#647082] dark:text-[#8E9EB3]">Order ID</span>
                <span className="font-mono">{rzpOrder.orderId}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#647082] dark:text-[#8E9EB3]">Booking</span>
                <span className="font-mono">{rzpOrder.bookingRef}</span>
              </div>
              <div className="flex justify-between text-sm font-semibold pt-2 border-t border-[#E6DED0] dark:border-[#1B314E]">
                <span>Amount</span>
                <span className="tabular-nums">{formatCurrency(rzpOrder.amount)}</span>
              </div>
            </div>
            <p className="text-[11px] text-[#647082] dark:text-[#8E9EB3] leading-relaxed">
              Test mode simulates the Razorpay authorization response and verifies the HMAC-SHA256 signature on the server before marking the invoice paid.
            </p>
            <div className="flex gap-2.5">
              <button
                type="button"
                onClick={() => setRzpOrder(null)}
                className={`${BTN_SECONDARY} flex-1`}
              >
                Back
              </button>
              <button
                type="button"
                disabled={rzpBusy}
                onClick={completeRazorpayTestPayment}
                className={`${BTN_PRIMARY} flex-1`}
              >
                {rzpBusy ? 'Verifying...' : 'Authorize & verify'}
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Printable Payment Receipt Modal */}
      <Modal
        open={Boolean(receipt)}
        onClose={() => setReceipt(null)}
        title="Payment Receipt"
        subtitle={receipt?.receiptNumber}
        maxWidth="max-w-md"
      >
        {receipt && (
          <div className="space-y-5">
            <div
              id="printable-invoice"
              className="p-5 rounded-lg border border-[#E6DED0] dark:border-[#1B314E] bg-[#FDFCFA] dark:bg-[#0B192C] space-y-4 text-xs"
            >
              <div className="flex items-center justify-between pb-3 border-b border-[#E6DED0] dark:border-[#1B314E]">
                <span className="font-display text-2xl font-semibold">
                  Stay<span className="text-[#B68D40]">Scape</span>
                </span>
                <StatusText status={receipt.status} />
              </div>
              <div className="space-y-2">
                <div className="flex justify-between">
                  <span className="text-[#647082] dark:text-[#8E9EB3]">Receipt #</span>
                  <span className="font-mono font-medium">{receipt.receiptNumber}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#647082] dark:text-[#8E9EB3]">Date</span>
                  <span className="tabular-nums">{formatDate(receipt.createdAt)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#647082] dark:text-[#8E9EB3]">Guest</span>
                  <span className="font-medium">{receipt.guest?.fullName || 'Guest'}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#647082] dark:text-[#8E9EB3]">Booking Ref</span>
                  <span className="font-mono">{receipt.booking?.referenceNumber || '—'}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#647082] dark:text-[#8E9EB3]">Method</span>
                  <span>
                    {receipt.method}
                    {receipt.cardLast4 ? ` (•••• ${receipt.cardLast4})` : ''}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#647082] dark:text-[#8E9EB3]">Reference</span>
                  <span className="font-mono">{receipt.referenceCode}</span>
                </div>
              </div>
              <div className="flex justify-between pt-3 border-t border-[#E6DED0] dark:border-[#1B314E] text-base font-semibold">
                <span>{receipt.type === PaymentType.REFUND ? 'Refunded' : 'Amount Paid'}</span>
                <span className="tabular-nums">{formatCurrency(receipt.amount)}</span>
              </div>
              {receipt.razorpaySignatureVerified && (
                <p className="text-[11px] text-[#1B5E4A] dark:text-emerald-400">
                  Server HMAC-SHA256 signature verified.
                </p>
              )}
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setReceipt(null)} className={BTN_SECONDARY}>
                Close
              </button>
              <button type="button" onClick={() => window.print()} className={BTN_GOLD}>
                <Printer className="w-4 h-4" />
                <span>Print</span>
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
