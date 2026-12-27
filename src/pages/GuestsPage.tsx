import React, { useCallback, useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Pencil, Plus, Search, X } from 'lucide-react';
import { useToast } from '../context/ToastContext';
import { api, getApiErrorMessage } from '../lib/api';
import type { Booking, Guest, Payment } from '../types';
import {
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

export function GuestsPage() {
  const { showToast } = useToast();
  const [guests, setGuests] = useState<Guest[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [vipFilter, setVipFilter] = useState('ALL');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Guest | null>(null);

  const [drawerGuest, setDrawerGuest] = useState<{
    guest: Guest;
    bookings: Booking[];
    payments: Payment[];
  } | null>(null);

  const { register, handleSubmit, reset } = useForm<any>();

  const loadGuests = useCallback(async () => {
    setLoading(true);
    try {
      const params: Record<string, string> = {};
      if (search.trim()) params.search = search.trim();
      if (vipFilter !== 'ALL') params.vipTier = vipFilter;
      const res = await api.get('/guests', { params });
      setGuests(res.data.guests || []);
    } catch (err) {
      showToast('error', 'Failed to load guests', getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [search, vipFilter, showToast]);

  useEffect(() => {
    loadGuests();
  }, [loadGuests]);

  const openCreate = () => {
    setEditing(null);
    reset({
      fullName: '',
      email: '',
      phone: '',
      nationality: 'United States',
      idType: 'PASSPORT',
      idNumber: '',
      address: '',
      vipTier: 'STANDARD',
      preferencesText: '',
      notes: '',
    });
    setModalOpen(true);
  };

  const openEdit = (g: Guest) => {
    setEditing(g);
    reset({
      fullName: g.fullName,
      email: g.email,
      phone: g.phone,
      nationality: g.nationality,
      idType: g.idType,
      idNumber: g.idNumber,
      address: g.address,
      vipTier: g.vipTier,
      preferencesText: g.preferences.join(', '),
      notes: g.notes,
    });
    setModalOpen(true);
  };

  const openHistory = async (id: string) => {
    try {
      const res = await api.get(`/guests/${id}`);
      setDrawerGuest(res.data);
    } catch (err) {
      showToast('error', 'Could not load guest profile', getApiErrorMessage(err));
    }
  };

  const onSave = async (values: any) => {
    const payload = {
      fullName: values.fullName,
      email: values.email,
      phone: values.phone,
      nationality: values.nationality,
      idType: values.idType,
      idNumber: values.idNumber,
      address: values.address,
      vipTier: values.vipTier,
      preferences: String(values.preferencesText || '')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      notes: values.notes,
    };
    try {
      if (editing) {
        await api.patch(`/guests/${editing.id}`, payload);
        showToast('success', 'Guest profile updated');
      } else {
        await api.post('/guests', payload);
        showToast('success', 'Guest profile created');
      }
      setModalOpen(false);
      loadGuests();
    } catch (err) {
      showToast('error', 'Could not save guest', getApiErrorMessage(err));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-3xl sm:text-4xl font-semibold">Guest Directory</h2>
          <p className="text-sm text-[#5B6472] dark:text-[#9CA8B8] mt-1">
            Maintain guest profiles, stay preferences, VIP tiers, and complete booking history.
          </p>
        </div>
        <button type="button" onClick={openCreate} className={BTN_PRIMARY}>
          <Plus className="w-4 h-4" />
          <span>Add guest</span>
        </button>
      </div>

      <div className={`${CARD_CLS} p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3`}>
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-[#7E8794] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, email, phone, or nationality..."
            className={`${INPUT_CLS} pl-10`}
          />
        </div>
        <div className="flex items-center gap-1 overflow-x-auto">
          {['ALL', 'STANDARD', 'SILVER', 'GOLD', 'PRIVATE_CIRCLE'].map((tier) => (
            <button
              key={tier}
              type="button"
              onClick={() => setVipFilter(tier)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                vipFilter === tier
                  ? 'bg-[#0B192C] text-white dark:bg-[#C9A45C] dark:text-[#08111D]'
                  : 'text-[#5B6472] dark:text-[#9CA8B8] hover:bg-[#EFE9DF] dark:hover:bg-[#1B314E]'
              }`}
            >
              {tier === 'ALL' ? 'All tiers' : tier.replace('_', ' ').toLowerCase().replace(/\b\w/g, (l) => l.toUpperCase())}
            </button>
          ))}
        </div>
      </div>

      <div className={`${CARD_CLS} overflow-hidden`}>
        {loading ? (
          <div className="p-6 space-y-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <SkeletonBlock key={i} className="h-11 w-full" />
            ))}
          </div>
        ) : guests.length === 0 ? (
          <EmptyState
            title="No matching guests"
            description="Add a new guest profile or clear the active filter."
            actionLabel="Add guest"
            onAction={openCreate}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-[#647082] dark:text-[#8E9EB3] border-b border-[#EFE9DF] dark:border-[#1B314E]">
                  <th className="py-3.5 px-5 font-medium">Guest</th>
                  <th className="py-3.5 px-4 font-medium">Contact</th>
                  <th className="py-3.5 px-4 font-medium">Tier</th>
                  <th className="py-3.5 px-4 font-medium">Preferences</th>
                  <th className="py-3.5 px-4 font-medium text-right">Stays</th>
                  <th className="py-3.5 px-4 font-medium text-right">Lifetime Spend</th>
                  <th className="py-3.5 px-5 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFE9DF] dark:divide-[#1B314E]">
                {guests.map((g) => (
                  <tr
                    key={g.id}
                    className="hover:bg-[#FAF7F2] dark:hover:bg-[#132640] transition-colors"
                  >
                    <td className="py-3.5 px-5">
                      <button
                        type="button"
                        onClick={() => openHistory(g.id)}
                        className="font-medium text-left hover:text-[#96712D] dark:hover:text-[#DFC48C] cursor-pointer"
                      >
                        {g.fullName}
                      </button>
                      <p className="text-xs text-[#647082] dark:text-[#8E9EB3]">{g.nationality}</p>
                    </td>
                    <td className="py-3.5 px-4 text-xs">
                      <p>{g.email}</p>
                      <p className="text-[#647082] dark:text-[#8E9EB3] tabular-nums">{g.phone}</p>
                    </td>
                    <td className="py-3.5 px-4 text-xs font-medium text-[#96712D] dark:text-[#DFC48C]">
                      {g.vipTier.replace('_', ' ')}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-[#5B6472] dark:text-[#9CA8B8] max-w-[220px] truncate">
                      {g.preferences.length ? g.preferences.join(' · ') : 'None noted'}
                    </td>
                    <td className="py-3.5 px-4 text-right tabular-nums text-xs">
                      {g.bookingsCount ?? 0}
                    </td>
                    <td className="py-3.5 px-4 text-right tabular-nums font-medium">
                      {formatCurrency(g.lifetimeSpend ?? 0)}
                    </td>
                    <td className="py-3.5 px-5 text-right whitespace-nowrap space-x-2">
                      <button
                        type="button"
                        onClick={() => openHistory(g.id)}
                        className="text-xs font-medium text-[#96712D] dark:text-[#DFC48C] hover:underline cursor-pointer"
                      >
                        History
                      </button>
                      <button
                        type="button"
                        onClick={() => openEdit(g)}
                        aria-label={`Edit ${g.fullName}`}
                        className="inline-flex p-1.5 rounded border border-[#E3DACB] dark:border-[#243B5A] text-[#4A5463] dark:text-[#C5D0DF] hover:bg-[#F5F0E8] dark:hover:bg-[#1B314E] align-middle cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add / Edit Guest Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit ${editing.fullName}` : 'Add Guest Profile'}
        subtitle="Store contact details, identification, VIP tier, and hospitality preferences."
      >
        <form onSubmit={handleSubmit(onSave)} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className={LABEL_CLS}>Full name</label>
              <input required className={INPUT_CLS} {...register('fullName', { required: true })} />
            </div>
            <div>
              <label className={LABEL_CLS}>VIP tier</label>
              <select className={INPUT_CLS} {...register('vipTier')}>
                <option value="STANDARD">Standard</option>
                <option value="SILVER">Silver</option>
                <option value="GOLD">Gold</option>
                <option value="PRIVATE_CIRCLE">Private Circle</option>
              </select>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className={LABEL_CLS}>Email</label>
              <input type="email" required className={INPUT_CLS} {...register('email', { required: true })} />
            </div>
            <div>
              <label className={LABEL_CLS}>Phone</label>
              <input required className={INPUT_CLS} {...register('phone', { required: true })} />
            </div>
          </div>

          <div className="grid sm:grid-cols-3 gap-3">
            <div>
              <label className={LABEL_CLS}>Nationality</label>
              <input className={INPUT_CLS} {...register('nationality')} />
            </div>
            <div>
              <label className={LABEL_CLS}>ID type</label>
              <select className={INPUT_CLS} {...register('idType')}>
                <option value="PASSPORT">Passport</option>
                <option value="NATIONAL_ID">National ID</option>
                <option value="DRIVERS_LICENSE">Driver&apos;s License</option>
              </select>
            </div>
            <div>
              <label className={LABEL_CLS}>ID number</label>
              <input required className={INPUT_CLS} {...register('idNumber', { required: true })} />
            </div>
          </div>

          <div>
            <label className={LABEL_CLS}>Address</label>
            <input className={INPUT_CLS} {...register('address')} />
          </div>

          <div>
            <label className={LABEL_CLS}>Stay preferences (comma-separated)</label>
            <input className={INPUT_CLS} placeholder="High floor, Feather-free pillows, Sparkling water" {...register('preferencesText')} />
          </div>

          <div>
            <label className={LABEL_CLS}>Concierge notes</label>
            <textarea rows={2} className={INPUT_CLS} {...register('notes')} />
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className={BTN_SECONDARY}>
              Cancel
            </button>
            <button type="submit" className={BTN_PRIMARY}>
              {editing ? 'Save profile' : 'Create guest'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Guest Profile & Booking History Drawer */}
      {drawerGuest && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div className="fixed inset-0 bg-[#08111D]/55" onClick={() => setDrawerGuest(null)} />
          <div className="relative w-full max-w-lg bg-white dark:bg-[#0F1F35] border-l border-[#E6DED0] dark:border-[#1B314E] h-full flex flex-col shadow-2xl z-10 page-enter">
            <div className="h-16 px-6 flex items-center justify-between border-b border-[#EFE9DF] dark:border-[#1B314E]">
              <div>
                <h2 className="font-display text-2xl font-semibold leading-none">
                  {drawerGuest.guest.fullName}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setDrawerGuest(null)}
                className="p-1.5 rounded-lg text-[#647082] hover:bg-[#F5F0E8] dark:hover:bg-[#1B314E]"
                aria-label="Close guest profile"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              <div className="space-y-2 text-xs">
                <p className="text-[#96712D] dark:text-[#DFC48C] font-medium">
                  {drawerGuest.guest.vipTier.replace('_', ' ')} · {drawerGuest.guest.nationality}
                </p>
                <p>{drawerGuest.guest.email} · {drawerGuest.guest.phone}</p>
                <p className="text-[#647082] dark:text-[#8E9EB3]">
                  {drawerGuest.guest.idType}: <span className="font-mono">{drawerGuest.guest.idNumber}</span>
                </p>
                {drawerGuest.guest.preferences.length > 0 && (
                  <p className="pt-2 text-[#4A5463] dark:text-[#C5D0DF]">
                    Preferences: {drawerGuest.guest.preferences.join(' · ')}
                  </p>
                )}
                {drawerGuest.guest.notes && (
                  <p className="text-[#647082] dark:text-[#8E9EB3] italic">
                    &ldquo;{drawerGuest.guest.notes}&rdquo;
                  </p>
                )}
              </div>

              <div className="border-t border-[#EFE9DF] dark:border-[#1B314E] pt-5">
                <h3 className="font-display text-lg font-semibold mb-3">
                  Booking History ({drawerGuest.bookings.length})
                </h3>
                {drawerGuest.bookings.length === 0 ? (
                  <p className="text-xs text-[#647082] dark:text-[#8E9EB3]">No stays recorded yet.</p>
                ) : (
                  <div className="divide-y divide-[#EFE9DF] dark:divide-[#1B314E]">
                    {drawerGuest.bookings.map((b) => (
                      <div key={b.id} className="py-3 flex items-center justify-between gap-3 text-xs">
                        <div>
                          <p className="font-medium">
                            Room {b.room?.roomNumber} · {b.referenceNumber}
                          </p>
                          <p className="text-[#647082] dark:text-[#8E9EB3] tabular-nums mt-0.5">
                            {formatDate(b.checkInDate)} – {formatDate(b.checkOutDate)}
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="font-semibold tabular-nums">{formatCurrency(b.totalAmount)}</p>
                          <StatusText status={b.status} />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="border-t border-[#EFE9DF] dark:border-[#1B314E] pt-5">
                <h3 className="font-display text-lg font-semibold mb-3">
                  Payments ({drawerGuest.payments.length})
                </h3>
                {drawerGuest.payments.length === 0 ? (
                  <p className="text-xs text-[#647082] dark:text-[#8E9EB3]">No payments on file.</p>
                ) : (
                  <div className="divide-y divide-[#EFE9DF] dark:divide-[#1B314E]">
                    {drawerGuest.payments.map((p) => (
                      <div key={p.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                        <div>
                          <p className="font-mono font-medium">{p.receiptNumber}</p>
                          <p className="text-[#647082] dark:text-[#8E9EB3]">
                            {p.method} · {formatDate(p.createdAt)}
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="font-semibold tabular-nums">{formatCurrency(p.amount)}</p>
                          <StatusText status={p.status} />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
