import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  FileText,
  LogIn,
  LogOut,
  Pencil,
  Plus,
  Printer,
  Search,
  XCircle,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { api, getApiErrorMessage } from '../lib/api';
import {
  type Booking,
  BookingStatus,
  type Guest,
  PaymentMethod,
  type Room,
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

function todayPlus(days: number): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function BookingsPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [params, setParams] = useSearchParams();

  const isGuest = user?.role === UserRole.GUEST;
  const isFrontDesk =
    user?.role === UserRole.SUPER_ADMIN ||
    user?.role === UserRole.HOTEL_MANAGER ||
    user?.role === UserRole.RECEPTIONIST;

  const [bookings, setBookings] = useState<Booking[]>([]);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [guests, setGuests] = useState<Guest[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [search, setSearch] = useState('');

  // Create Reservation Modal state
  const [createOpen, setCreateOpen] = useState(false);
  const [formGuestId, setFormGuestId] = useState('');
  const [formRoomId, setFormRoomId] = useState('');
  const [formCheckIn, setFormCheckIn] = useState(todayPlus(1));
  const [formCheckOut, setFormCheckOut] = useState(todayPlus(3));
  const [formGuestsCount, setFormGuestsCount] = useState(2);
  const [formDiscount, setFormDiscount] = useState(0);
  const [formSource, setFormSource] = useState<'DIRECT' | 'WALK_IN' | 'CORPORATE' | 'CONCIERGE'>('DIRECT');
  const [formAdvance, setFormAdvance] = useState(0);
  const [formAdvanceMethod, setFormAdvanceMethod] = useState<PaymentMethod>(PaymentMethod.CASH);
  const [formRequests, setFormRequests] = useState('');
  const [availableRooms, setAvailableRooms] = useState<Room[] | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Edit Modal state
  const [editTarget, setEditTarget] = useState<Booking | null>(null);
  const [editCheckIn, setEditCheckIn] = useState('');
  const [editCheckOut, setEditCheckOut] = useState('');
  const [editGuestsCount, setEditGuestsCount] = useState(1);
  const [editDiscount, setEditDiscount] = useState(0);
  const [editRequests, setEditRequests] = useState('');

  // Invoice Modal
  const [invoiceData, setInvoiceData] = useState<any>(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [bRes, rRes] = await Promise.all([
        api.get('/bookings', {
          params: statusFilter !== 'ALL' ? { status: statusFilter } : undefined,
        }),
        api.get('/rooms'),
      ]);
      setBookings(bRes.data.bookings || []);
      setRooms(rRes.data.rooms || []);
      if (isFrontDesk) {
        const gRes = await api.get('/guests');
        setGuests(gRes.data.guests || []);
      }
    } catch (err) {
      showToast('error', 'Failed to load reservations', getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [statusFilter, isFrontDesk, showToast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  // Honor deep link from Dashboard / Rooms page
  useEffect(() => {
    const roomIdParam = params.get('roomId');
    const newParam = params.get('new');
    if (roomIdParam || newParam) {
      if (roomIdParam) setFormRoomId(roomIdParam);
      if (params.get('checkIn')) setFormCheckIn(params.get('checkIn')!);
      if (params.get('checkOut')) setFormCheckOut(params.get('checkOut')!);
      setCreateOpen(true);
      setParams({}, { replace: true });
    }
  }, [params, setParams]);

  // Check real availability when dates change inside create modal
  useEffect(() => {
    if (!createOpen || !formCheckIn || !formCheckOut || formCheckOut <= formCheckIn) return;
    let active = true;
    api
      .get('/rooms/availability', {
        params: { checkIn: formCheckIn, checkOut: formCheckOut, guests: formGuestsCount },
      })
      .then((res) => {
        if (active) setAvailableRooms(res.data.rooms || []);
      })
      .catch(() => {
        if (active) setAvailableRooms(null);
      });
    return () => {
      active = false;
    };
  }, [createOpen, formCheckIn, formCheckOut, formGuestsCount]);

  const filtered = useMemo(() => {
    if (!search.trim()) return bookings;
    const q = search.trim().toLowerCase();
    return bookings.filter(
      (b) =>
        b.referenceNumber.toLowerCase().includes(q) ||
        (b.guest?.fullName || '').toLowerCase().includes(q) ||
        (b.room?.roomNumber || '').toLowerCase().includes(q) ||
        (b.room?.title || '').toLowerCase().includes(q)
    );
  }, [bookings, search]);

  const selectedRoom = (availableRooms || rooms).find((r) => r.id === formRoomId) || rooms.find((r) => r.id === formRoomId);
  const nights = useMemo(() => {
    const s = new Date(`${formCheckIn}T00:00:00Z`).getTime();
    const e = new Date(`${formCheckOut}T00:00:00Z`).getTime();
    return Number.isFinite(s) && Number.isFinite(e) && e > s
      ? Math.round((e - s) / 86400000)
      : 0;
  }, [formCheckIn, formCheckOut]);

  const pricingPreview = useMemo(() => {
    if (!selectedRoom || nights < 1) return null;
    const base = selectedRoom.pricePerNight * nights;
    const discountPct = isGuest ? 0 : Math.min(50, Math.max(0, Number(formDiscount) || 0));
    const discountAmt = Math.round((base * discountPct) / 100);
    const taxable = base - discountAmt;
    const taxAmt = Math.round((taxable * 12) / 100);
    return { base, discountAmt, taxAmt, total: taxable + taxAmt };
  }, [selectedRoom, nights, formDiscount, isGuest]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formRoomId) {
      showToast('error', 'Select a room first');
      return;
    }
    if (isFrontDesk && !formGuestId) {
      showToast('error', 'Select a guest profile');
      return;
    }
    setSubmitting(true);
    try {
      const res = await api.post('/bookings', {
        guestId: isFrontDesk ? formGuestId : undefined,
        roomId: formRoomId,
        checkInDate: formCheckIn,
        checkOutDate: formCheckOut,
        guestsCount: Number(formGuestsCount),
        discountPercent: isGuest ? 0 : Number(formDiscount) || 0,
        source: formSource,
        specialRequests: formRequests,
        advanceAmount: isFrontDesk ? Number(formAdvance) || 0 : 0,
        advanceMethod: formAdvanceMethod,
      });
      showToast(
        'success',
        'Reservation confirmed',
        `Reference ${res.data.booking.referenceNumber}`
      );
      setCreateOpen(false);
      setFormAdvance(0);
      setFormDiscount(0);
      setFormRequests('');
      await loadAll();
      // Immediately open printable confirmation invoice
      const invRes = await api.get(`/bookings/${res.data.booking.id}/invoice`);
      setInvoiceData(invRes.data.invoice);
    } catch (err) {
      showToast('error', 'Booking could not be confirmed', getApiErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const openEdit = (b: Booking) => {
    setEditTarget(b);
    setEditCheckIn(b.checkInDate);
    setEditCheckOut(b.checkOutDate);
    setEditGuestsCount(b.guestsCount);
    setEditDiscount(b.discountPercent);
    setEditRequests(b.specialRequests || '');
  };

  const handleEditSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editTarget) return;
    try {
      await api.patch(`/bookings/${editTarget.id}`, {
        checkInDate: editCheckIn,
        checkOutDate: editCheckOut,
        guestsCount: Number(editGuestsCount),
        discountPercent: Number(editDiscount) || 0,
        specialRequests: editRequests,
      });
      showToast('success', `Updated reservation ${editTarget.referenceNumber}`);
      setEditTarget(null);
      loadAll();
    } catch (err) {
      showToast('error', 'Update blocked', getApiErrorMessage(err));
    }
  };

  const performAction = async (id: string, action: 'check-in' | 'check-out' | 'cancel', ref: string) => {
    try {
      await api.post(`/bookings/${id}/${action}`);
      const verb =
        action === 'check-in'
          ? 'checked in'
          : action === 'check-out'
            ? 'checked out — room queued for housekeeping'
            : 'cancelled';
      showToast('success', `${ref} ${verb}`);
      loadAll();
    } catch (err) {
      showToast('error', 'Action failed', getApiErrorMessage(err));
    }
  };

  const openInvoice = async (id: string) => {
    try {
      const res = await api.get(`/bookings/${id}/invoice`);
      setInvoiceData(res.data.invoice);
    } catch (err) {
      showToast('error', 'Could not load invoice', getApiErrorMessage(err));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-3xl sm:text-4xl font-semibold">Reservations</h2>
          <p className="text-sm text-[#5B6472] dark:text-[#9CA8B8] mt-1">
            {isGuest
              ? 'Manage your stays, view confirmations, and download invoices.'
              : 'Concurrency-safe booking ledger with automated overlap validation and check-in workflow.'}
          </p>
        </div>
        {(isFrontDesk || isGuest) && (
          <button
            type="button"
            onClick={() => {
              if (isFrontDesk && !formGuestId && guests[0]) setFormGuestId(guests[0].id);
              setCreateOpen(true);
            }}
            className={BTN_PRIMARY}
          >
            <Plus className="w-4 h-4" />
            <span>New reservation</span>
          </button>
        )}
      </div>

      {/* Filters */}
      <div className={`${CARD_CLS} p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3`}>
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-[#7E8794] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search reference, guest, or room..."
            className={`${INPUT_CLS} pl-10`}
          />
        </div>
        <div className="flex items-center gap-1 overflow-x-auto">
          {['ALL', ...Object.values(BookingStatus)].map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                statusFilter === st
                  ? 'bg-[#0B192C] text-white dark:bg-[#C9A45C] dark:text-[#08111D]'
                  : 'text-[#5B6472] dark:text-[#9CA8B8] hover:bg-[#EFE9DF] dark:hover:bg-[#1B314E]'
              }`}
            >
              {st === 'ALL' ? 'All' : st.replace('_', ' ').toLowerCase().replace(/\b\w/g, (l) => l.toUpperCase())}
            </button>
          ))}
        </div>
      </div>

      {/* Table */}
      <div className={`${CARD_CLS} overflow-hidden`}>
        {loading ? (
          <div className="p-6 space-y-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <SkeletonBlock key={i} className="h-11 w-full" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <EmptyState
            title="No reservations found"
            description="Create a reservation or broaden your status filter."
            actionLabel={isFrontDesk || isGuest ? 'Create reservation' : undefined}
            onAction={() => setCreateOpen(true)}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-[#647082] dark:text-[#8E9EB3] border-b border-[#EFE9DF] dark:border-[#1B314E]">
                  <th className="py-3.5 px-5 font-medium">Reference</th>
                  <th className="py-3.5 px-4 font-medium">Guest</th>
                  <th className="py-3.5 px-4 font-medium">Room</th>
                  <th className="py-3.5 px-4 font-medium">Stay Dates</th>
                  <th className="py-3.5 px-4 font-medium text-right">Total</th>
                  <th className="py-3.5 px-4 font-medium">Payment</th>
                  <th className="py-3.5 px-4 font-medium">Status</th>
                  <th className="py-3.5 px-5 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFE9DF] dark:divide-[#1B314E]">
                {filtered.map((b) => (
                  <tr key={b.id} className="hover:bg-[#FAF7F2] dark:hover:bg-[#132640] transition-colors">
                    <td className="py-3.5 px-5 font-mono text-xs font-medium whitespace-nowrap">
                      {b.referenceNumber}
                    </td>
                    <td className="py-3.5 px-4">
                      <p className="font-medium whitespace-nowrap">{b.guest?.fullName || 'Guest'}</p>
                      <p className="text-xs text-[#647082] dark:text-[#8E9EB3]">
                        {b.guestsCount} {b.guestsCount === 1 ? 'guest' : 'guests'} · {b.source.replace('_', ' ')}
                      </p>
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <p className="font-mono text-xs font-medium">Room {b.room?.roomNumber || '—'}</p>
                      <p className="text-xs text-[#647082] dark:text-[#8E9EB3] truncate max-w-[160px]">
                        {b.room?.category}
                      </p>
                    </td>
                    <td className="py-3.5 px-4 text-xs tabular-nums whitespace-nowrap">
                      <p>{formatDate(b.checkInDate)}</p>
                      <p className="text-[#647082] dark:text-[#8E9EB3]">
                        to {formatDate(b.checkOutDate)} ({b.nights}n)
                      </p>
                    </td>
                    <td className="py-3.5 px-4 text-right tabular-nums whitespace-nowrap">
                      <p className="font-semibold">{formatCurrency(b.totalAmount)}</p>
                      <p className="text-xs text-[#647082] dark:text-[#8E9EB3]">
                        Paid {formatCurrency(b.paidAmount)}
                      </p>
                    </td>
                    <td className="py-3.5 px-4">
                      <StatusText status={b.paymentStatus} />
                    </td>
                    <td className="py-3.5 px-4">
                      <StatusText status={b.status} />
                    </td>
                    <td className="py-3.5 px-5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        {isFrontDesk && b.status === BookingStatus.CONFIRMED && (
                          <button
                            type="button"
                            onClick={() => performAction(b.id, 'check-in', b.referenceNumber)}
                            title="Check in guest"
                            className="p-1.5 rounded-md border border-[#E3DACB] dark:border-[#243B5A] text-[#1B5E4A] dark:text-emerald-400 hover:bg-[#1B5E4A]/10 cursor-pointer"
                          >
                            <LogIn className="w-3.5 h-3.5" />
                          </button>
                        )}
                        {isFrontDesk && b.status === BookingStatus.CHECKED_IN && (
                          <button
                            type="button"
                            onClick={() => performAction(b.id, 'check-out', b.referenceNumber)}
                            title="Check out guest"
                            className="p-1.5 rounded-md border border-[#E3DACB] dark:border-[#243B5A] text-[#96712D] dark:text-[#DFC48C] hover:bg-[#B68D40]/12 cursor-pointer"
                          >
                            <LogOut className="w-3.5 h-3.5" />
                          </button>
                        )}
                        {isFrontDesk &&
                          (b.status === BookingStatus.CONFIRMED ||
                            b.status === BookingStatus.CHECKED_IN) && (
                            <button
                              type="button"
                              onClick={() => openEdit(b)}
                              title="Edit reservation"
                              className="p-1.5 rounded-md border border-[#E3DACB] dark:border-[#243B5A] text-[#4A5463] dark:text-[#C5D0DF] hover:bg-[#F5F0E8] dark:hover:bg-[#1B314E] cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                          )}
                        <button
                          type="button"
                          onClick={() => openInvoice(b.id)}
                          title="View confirmation & invoice"
                          className="p-1.5 rounded-md border border-[#E3DACB] dark:border-[#243B5A] text-[#0B192C] dark:text-[#F1ECE4] hover:bg-[#F5F0E8] dark:hover:bg-[#1B314E] cursor-pointer"
                        >
                          <FileText className="w-3.5 h-3.5" />
                        </button>
                        {(isFrontDesk || isGuest) &&
                          (b.status === BookingStatus.CONFIRMED ||
                            b.status === BookingStatus.CHECKED_IN) && (
                            <button
                              type="button"
                              onClick={() => performAction(b.id, 'cancel', b.referenceNumber)}
                              title="Cancel booking"
                              className="p-1.5 rounded-md border border-[#E3DACB] dark:border-[#243B5A] text-[#9E3E3E] dark:text-rose-400 hover:bg-[#9E3E3E]/10 cursor-pointer"
                            >
                              <XCircle className="w-3.5 h-3.5" />
                            </button>
                          )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Create Reservation Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="New Reservation"
        subtitle="Dates are validated on the server to prevent double booking."
      >
        <form onSubmit={handleCreate} className="space-y-4">
          {isFrontDesk && (
            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className={LABEL_CLS}>Guest</label>
                <select
                  required
                  value={formGuestId}
                  onChange={(e) => setFormGuestId(e.target.value)}
                  className={INPUT_CLS}
                >
                  <option value="">Select guest...</option>
                  {guests.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.fullName} ({g.vipTier})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className={LABEL_CLS}>Booking source</label>
                <select
                  value={formSource}
                  onChange={(e) => setFormSource(e.target.value as any)}
                  className={INPUT_CLS}
                >
                  <option value="DIRECT">Direct</option>
                  <option value="WALK_IN">Walk-in</option>
                  <option value="CORPORATE">Corporate</option>
                  <option value="CONCIERGE">Concierge</option>
                </select>
              </div>
            </div>
          )}

          <div className="grid sm:grid-cols-3 gap-3">
            <div>
              <label className={LABEL_CLS}>Check-in date</label>
              <input
                type="date"
                required
                value={formCheckIn}
                onChange={(e) => setFormCheckIn(e.target.value)}
                className={INPUT_CLS}
              />
            </div>
            <div>
              <label className={LABEL_CLS}>Check-out date</label>
              <input
                type="date"
                required
                value={formCheckOut}
                onChange={(e) => setFormCheckOut(e.target.value)}
                className={INPUT_CLS}
              />
            </div>
            <div>
              <label className={LABEL_CLS}>Guests</label>
              <input
                type="number"
                min={1}
                max={8}
                required
                value={formGuestsCount}
                onChange={(e) => setFormGuestsCount(Number(e.target.value))}
                className={INPUT_CLS}
              />
            </div>
          </div>

          <div>
            <label className={LABEL_CLS}>
              Available room {availableRooms ? `(${availableRooms.length} open for selected dates)` : ''}
            </label>
            <select
              required
              value={formRoomId}
              onChange={(e) => setFormRoomId(e.target.value)}
              className={INPUT_CLS}
            >
              <option value="">Choose suite...</option>
              {(availableRooms || rooms).map((r) => (
                <option key={r.id} value={r.id}>
                  Room {r.roomNumber} — {r.title} ({formatCurrency(r.pricePerNight)}/night · up to {r.capacity})
                </option>
              ))}
            </select>
          </div>

          {isFrontDesk && (
            <div className="grid sm:grid-cols-3 gap-3">
              <div>
                <label className={LABEL_CLS}>Discount (%)</label>
                <input
                  type="number"
                  min={0}
                  max={50}
                  value={formDiscount}
                  onChange={(e) => setFormDiscount(Number(e.target.value))}
                  className={INPUT_CLS}
                />
              </div>
              <div>
                <label className={LABEL_CLS}>Advance deposit ($)</label>
                <input
                  type="number"
                  min={0}
                  value={formAdvance}
                  onChange={(e) => setFormAdvance(Number(e.target.value))}
                  className={INPUT_CLS}
                />
              </div>
              <div>
                <label className={LABEL_CLS}>Deposit method</label>
                <select
                  value={formAdvanceMethod}
                  onChange={(e) => setFormAdvanceMethod(e.target.value as PaymentMethod)}
                  className={INPUT_CLS}
                >
                  <option value={PaymentMethod.CASH}>Cash</option>
                  <option value={PaymentMethod.UPI}>UPI</option>
                  <option value={PaymentMethod.CARD}>Card record</option>
                </select>
              </div>
            </div>
          )}

          <div>
            <label className={LABEL_CLS}>Special requests</label>
            <textarea
              rows={2}
              value={formRequests}
              onChange={(e) => setFormRequests(e.target.value)}
              placeholder="Pillow preference, early arrival, airport transfer..."
              className={INPUT_CLS}
            />
          </div>

          {pricingPreview && (
            <div className="p-4 rounded-lg bg-[#FAF7F2] dark:bg-[#0B192C] border border-[#E6DED0] dark:border-[#1B314E] space-y-1.5 text-xs">
              <div className="flex justify-between">
                <span className="text-[#5B6472] dark:text-[#9CA8B8]">
                  {formatCurrency(selectedRoom!.pricePerNight)} × {nights} night(s)
                </span>
                <span className="tabular-nums">{formatCurrency(pricingPreview.base)}</span>
              </div>
              {pricingPreview.discountAmt > 0 && (
                <div className="flex justify-between text-[#1B5E4A] dark:text-emerald-400">
                  <span>Discount ({formDiscount}%)</span>
                  <span className="tabular-nums">−{formatCurrency(pricingPreview.discountAmt)}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-[#5B6472] dark:text-[#9CA8B8]">Hospitality tax (12%)</span>
                <span className="tabular-nums">{formatCurrency(pricingPreview.taxAmt)}</span>
              </div>
              <div className="flex justify-between pt-2 border-t border-[#E6DED0] dark:border-[#1B314E] text-sm font-semibold">
                <span>Estimated total</span>
                <span className="tabular-nums">{formatCurrency(pricingPreview.total)}</span>
              </div>
            </div>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button type="button" onClick={() => setCreateOpen(false)} className={BTN_SECONDARY}>
              Cancel
            </button>
            <button type="submit" disabled={submitting} className={BTN_PRIMARY}>
              {submitting ? 'Confirming...' : 'Confirm reservation'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Edit Reservation Modal */}
      <Modal
        open={Boolean(editTarget)}
        onClose={() => setEditTarget(null)}
        title={`Edit ${editTarget?.referenceNumber || ''}`}
        subtitle="Changes are re-validated for date conflicts and tax totals."
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleEditSave} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className={LABEL_CLS}>Check-in date</label>
              <input
                type="date"
                required
                value={editCheckIn}
                onChange={(e) => setEditCheckIn(e.target.value)}
                className={INPUT_CLS}
              />
            </div>
            <div>
              <label className={LABEL_CLS}>Check-out date</label>
              <input
                type="date"
                required
                value={editCheckOut}
                onChange={(e) => setEditCheckOut(e.target.value)}
                className={INPUT_CLS}
              />
            </div>
          </div>
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className={LABEL_CLS}>Guests</label>
              <input
                type="number"
                min={1}
                max={8}
                value={editGuestsCount}
                onChange={(e) => setEditGuestsCount(Number(e.target.value))}
                className={INPUT_CLS}
              />
            </div>
            <div>
              <label className={LABEL_CLS}>Discount (%)</label>
              <input
                type="number"
                min={0}
                max={50}
                value={editDiscount}
                onChange={(e) => setEditDiscount(Number(e.target.value))}
                className={INPUT_CLS}
              />
            </div>
          </div>
          <div>
            <label className={LABEL_CLS}>Special requests</label>
            <textarea
              rows={2}
              value={editRequests}
              onChange={(e) => setEditRequests(e.target.value)}
              className={INPUT_CLS}
            />
          </div>
          <div className="flex justify-end gap-2.5 pt-2">
            <button type="button" onClick={() => setEditTarget(null)} className={BTN_SECONDARY}>
              Cancel
            </button>
            <button type="submit" className={BTN_PRIMARY}>
              Save changes
            </button>
          </div>
        </form>
      </Modal>

      {/* Printable Booking Confirmation & Invoice Modal */}
      <Modal
        open={Boolean(invoiceData)}
        onClose={() => setInvoiceData(null)}
        title="Booking Confirmation & Invoice"
        subtitle={invoiceData?.invoiceNumber}
        maxWidth="max-w-2xl"
      >
        {invoiceData && (
          <div className="space-y-5">
            <div
              id="printable-invoice"
              className="p-6 rounded-lg border border-[#E6DED0] dark:border-[#1B314E] bg-[#FDFCFA] dark:bg-[#0B192C] space-y-6"
            >
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-5 border-b border-[#E6DED0] dark:border-[#1B314E]">
                <div>
                  <p className="font-display text-3xl font-semibold">
                    Stay<span className="text-[#B68D40]">Scape</span>
                  </p>
                  <p className="text-xs text-[#647082] dark:text-[#8E9EB3] mt-1">
                    {invoiceData.hotel.address}
                  </p>
                  <p className="text-xs text-[#647082] dark:text-[#8E9EB3]">
                    {invoiceData.hotel.email} · Tax ID {invoiceData.hotel.taxId}
                  </p>
                </div>
                <div className="sm:text-right text-xs">
                  <p className="font-mono font-semibold text-sm">{invoiceData.invoiceNumber}</p>
                  <p className="text-[#647082] dark:text-[#8E9EB3] mt-1">
                    Issued {formatDate(invoiceData.issuedAt)}
                  </p>
                  <div className="mt-1.5">
                    <StatusText status={invoiceData.booking.status} />
                  </div>
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-4 text-xs">
                <div>
                  <p className="text-[#647082] dark:text-[#8E9EB3] mb-1">Billed to</p>
                  <p className="font-semibold text-sm">{invoiceData.guest?.fullName}</p>
                  <p className="text-[#5B6472] dark:text-[#9CA8B8]">{invoiceData.guest?.email}</p>
                  <p className="text-[#5B6472] dark:text-[#9CA8B8]">{invoiceData.guest?.phone}</p>
                </div>
                <div className="sm:text-right">
                  <p className="text-[#647082] dark:text-[#8E9EB3] mb-1">Stay details</p>
                  <p className="font-semibold text-sm">
                    Room {invoiceData.room?.roomNumber} — {invoiceData.room?.title}
                  </p>
                  <p className="text-[#5B6472] dark:text-[#9CA8B8] tabular-nums">
                    {formatDate(invoiceData.booking.checkInDate)} to{' '}
                    {formatDate(invoiceData.booking.checkOutDate)} ({invoiceData.booking.nights} nights)
                  </p>
                  <p className="font-mono text-[#96712D] dark:text-[#DFC48C]">
                    Ref: {invoiceData.booking.referenceNumber}
                  </p>
                </div>
              </div>

              <table className="w-full text-xs">
                <thead>
                  <tr className="text-left border-b border-[#E6DED0] dark:border-[#1B314E] text-[#647082] dark:text-[#8E9EB3]">
                    <th className="py-2 font-medium">Description</th>
                    <th className="py-2 text-right font-medium">Rate</th>
                    <th className="py-2 text-right font-medium">Nights</th>
                    <th className="py-2 text-right font-medium">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFE9DF] dark:divide-[#1B314E]">
                  <tr>
                    <td className="py-3">{invoiceData.room?.category} accommodation</td>
                    <td className="py-3 text-right tabular-nums">
                      {formatCurrency(invoiceData.booking.pricePerNight)}
                    </td>
                    <td className="py-3 text-right tabular-nums">{invoiceData.booking.nights}</td>
                    <td className="py-3 text-right tabular-nums font-medium">
                      {formatCurrency(invoiceData.booking.baseAmount)}
                    </td>
                  </tr>
                </tbody>
              </table>

              <div className="sm:w-64 sm:ml-auto space-y-1.5 text-xs pt-2 border-t border-[#E6DED0] dark:border-[#1B314E]">
                {invoiceData.booking.discountAmount > 0 && (
                  <div className="flex justify-between text-[#1B5E4A] dark:text-emerald-400">
                    <span>Discount ({invoiceData.booking.discountPercent}%)</span>
                    <span className="tabular-nums">−{formatCurrency(invoiceData.booking.discountAmount)}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span className="text-[#647082] dark:text-[#8E9EB3]">
                    Tax ({invoiceData.booking.taxRate}%)
                  </span>
                  <span className="tabular-nums">{formatCurrency(invoiceData.booking.taxAmount)}</span>
                </div>
                <div className="flex justify-between font-semibold text-sm pt-1.5 border-t border-[#EFE9DF] dark:border-[#1B314E]">
                  <span>Total</span>
                  <span className="tabular-nums">{formatCurrency(invoiceData.booking.totalAmount)}</span>
                </div>
                <div className="flex justify-between text-[#1B5E4A] dark:text-emerald-400">
                  <span>Paid</span>
                  <span className="tabular-nums">{formatCurrency(invoiceData.booking.paidAmount)}</span>
                </div>
                <div className="flex justify-between font-semibold">
                  <span>Balance Due</span>
                  <span className="tabular-nums">{formatCurrency(invoiceData.balanceDue)}</span>
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2.5">
              <button type="button" onClick={() => setInvoiceData(null)} className={BTN_SECONDARY}>
                Close
              </button>
              <button type="button" onClick={() => window.print()} className={BTN_GOLD}>
                <Printer className="w-4 h-4" />
                <span>Print invoice</span>
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
