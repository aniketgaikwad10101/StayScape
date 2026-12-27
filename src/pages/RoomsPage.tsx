import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { CalendarSearch, Grid, List, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { api, getApiErrorMessage } from '../lib/api';
import { type Room, RoomCategory, RoomStatus, UserRole } from '../types';
import {
  BTN_PRIMARY,
  BTN_SECONDARY,
  CARD_CLS,
  EmptyState,
  formatCurrency,
  INPUT_CLS,
  LABEL_CLS,
  Modal,
  RoomImage,
  SkeletonBlock,
  StatusText,
} from '../components/ui';

const ROOM_IMAGE_PRESETS = [
  { label: 'Presidential Suite', url: '/src/assets/images/room_presidential_suite_1798373619977.jpg' },
  { label: 'Executive King', url: '/src/assets/images/room_executive_king_1798373618516.jpg' },
  { label: 'Deluxe Twin', url: '/src/assets/images/room_deluxe_twin_1798373619882.jpg' },
  { label: 'Garden Terrace Suite', url: '/src/assets/images/room_garden_suite_1798373621032.jpg' },
  { label: 'Penthouse Sky Loft', url: '/src/assets/images/room_penthouse_loft_1798373620203.jpg' },
];

export function RoomsPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const canManageRooms =
    user?.role === UserRole.SUPER_ADMIN || user?.role === UserRole.HOTEL_MANAGER;
  const canUpdateStatus = user?.role !== UserRole.GUEST;
  const canBook =
    user?.role === UserRole.SUPER_ADMIN ||
    user?.role === UserRole.HOTEL_MANAGER ||
    user?.role === UserRole.RECEPTIONIST ||
    user?.role === UserRole.GUEST;

  const [rooms, setRooms] = useState<Room[]>([]);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState<'grid' | 'table'>('grid');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [search, setSearch] = useState('');
  const [checkIn, setCheckIn] = useState('');
  const [checkOut, setCheckOut] = useState('');
  const [availabilityMode, setAvailabilityMode] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingRoom, setEditingRoom] = useState<Room | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Room | null>(null);

  const { register, handleSubmit, reset, setValue, watch } = useForm<any>({
    defaultValues: {
      roomNumber: '',
      title: '',
      category: RoomCategory.EXECUTIVE_KING,
      floor: 2,
      pricePerNight: 350,
      capacity: 2,
      sizeSqFt: 480,
      bedType: 'King Bed',
      status: RoomStatus.AVAILABLE,
      amenitiesText: 'High-speed Wi-Fi, Rainfall Shower, Espresso Bar, Smart Lighting',
      description: '',
      imageUrl: ROOM_IMAGE_PRESETS[1].url,
      maintenanceNote: '',
    },
  });

  const loadRooms = useCallback(async () => {
    setLoading(true);
    try {
      const params: Record<string, string> = {};
      if (statusFilter !== 'ALL') params.status = statusFilter;
      if (search.trim()) params.search = search.trim();
      const res = await api.get('/rooms', { params });
      setRooms(res.data.rooms || []);
      setAvailabilityMode(false);
    } catch (err) {
      showToast('error', 'Could not load rooms', getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [statusFilter, search, showToast]);

  useEffect(() => {
    loadRooms();
  }, [loadRooms]);

  const checkAvailability = async () => {
    if (!checkIn || !checkOut) {
      showToast('info', 'Select check-in and check-out dates first');
      return;
    }
    setLoading(true);
    try {
      const res = await api.get('/rooms/availability', { params: { checkIn, checkOut } });
      setRooms(res.data.rooms || []);
      setAvailabilityMode(true);
      showToast(
        'success',
        `${res.data.rooms.length} suites available`,
        `${res.data.nights} night(s) checked against confirmed bookings.`
      );
    } catch (err) {
      showToast('error', 'Availability check failed', getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const openCreateModal = () => {
    setEditingRoom(null);
    reset({
      roomNumber: '',
      title: '',
      category: RoomCategory.EXECUTIVE_KING,
      floor: 2,
      pricePerNight: 350,
      capacity: 2,
      sizeSqFt: 480,
      bedType: 'King Bed',
      status: RoomStatus.AVAILABLE,
      amenitiesText: 'High-speed Wi-Fi, Rainfall Shower, Espresso Bar, Smart Lighting',
      description: '',
      imageUrl: ROOM_IMAGE_PRESETS[1].url,
      maintenanceNote: '',
    });
    setModalOpen(true);
  };

  const openEditModal = (room: Room) => {
    setEditingRoom(room);
    reset({
      roomNumber: room.roomNumber,
      title: room.title,
      category: room.category,
      floor: room.floor,
      pricePerNight: room.pricePerNight,
      capacity: room.capacity,
      sizeSqFt: room.sizeSqFt,
      bedType: room.bedType,
      status: room.status,
      amenitiesText: room.amenities.join(', '),
      description: room.description,
      imageUrl: room.imageUrl,
      maintenanceNote: room.maintenanceNote || '',
    });
    setModalOpen(true);
  };

  const onSaveRoom = async (values: any) => {
    const payload = {
      roomNumber: values.roomNumber,
      title: values.title,
      category: values.category,
      floor: Number(values.floor),
      pricePerNight: Number(values.pricePerNight),
      capacity: Number(values.capacity),
      sizeSqFt: Number(values.sizeSqFt),
      bedType: values.bedType,
      status: values.status,
      amenities: String(values.amenitiesText || '')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      description: values.description,
      imageUrl: values.imageUrl,
      maintenanceNote: values.maintenanceNote,
    };

    try {
      if (editingRoom) {
        await api.patch(`/rooms/${editingRoom.id}`, payload);
        showToast('success', `Room ${payload.roomNumber} updated`);
      } else {
        await api.post('/rooms', payload);
        showToast('success', `Room ${payload.roomNumber} added to inventory`);
      }
      setModalOpen(false);
      loadRooms();
    } catch (err) {
      showToast('error', 'Failed to save room', getApiErrorMessage(err));
    }
  };

  const handleStatusChange = async (room: Room, status: RoomStatus) => {
    try {
      await api.patch(`/rooms/${room.id}`, { status });
      showToast('success', `Room ${room.roomNumber} marked ${status.toLowerCase()}`);
      loadRooms();
    } catch (err) {
      showToast('error', 'Could not update status', getApiErrorMessage(err));
    }
  };

  const handleDeleteRoom = async () => {
    if (!deleteTarget) return;
    try {
      await api.delete(`/rooms/${deleteTarget.id}`);
      showToast('success', `Room ${deleteTarget.roomNumber} removed`);
      setDeleteTarget(null);
      loadRooms();
    } catch (err) {
      showToast('error', 'Delete blocked', getApiErrorMessage(err));
    }
  };

  const statuses = ['ALL', ...Object.values(RoomStatus)];
  const selectableStatuses =
    user?.role === UserRole.HOUSEKEEPING || user?.role === UserRole.STAFF
      ? [RoomStatus.AVAILABLE, RoomStatus.CLEANING, RoomStatus.MAINTENANCE]
      : Object.values(RoomStatus);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-3xl sm:text-4xl font-semibold">Rooms & Suites</h2>
          <p className="text-sm text-[#5B6472] dark:text-[#9CA8B8] mt-1">
            Browse suite inventory, check live date availability, and update room readiness.
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <div className="flex items-center p-1 rounded-lg border border-[#E3DACB] dark:border-[#1E3554] bg-white dark:bg-[#0F1F35]">
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              aria-label="Grid view"
              className={`p-1.5 rounded-md transition-colors cursor-pointer ${
                viewMode === 'grid'
                  ? 'bg-[#0B192C] text-white dark:bg-[#C9A45C] dark:text-[#08111D]'
                  : 'text-[#647082] hover:text-[#0B192C] dark:hover:text-white'
              }`}
            >
              <Grid className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('table')}
              aria-label="Table view"
              className={`p-1.5 rounded-md transition-colors cursor-pointer ${
                viewMode === 'table'
                  ? 'bg-[#0B192C] text-white dark:bg-[#C9A45C] dark:text-[#08111D]'
                  : 'text-[#647082] hover:text-[#0B192C] dark:hover:text-white'
              }`}
            >
              <List className="w-4 h-4" />
            </button>
          </div>
          {canManageRooms && (
            <button type="button" onClick={openCreateModal} className={BTN_PRIMARY}>
              <Plus className="w-4 h-4" />
              <span>Add room</span>
            </button>
          )}
        </div>
      </div>

      {/* Filters & Availability Bar */}
      <div className={`${CARD_CLS} p-4 space-y-4`}>
        <div className="flex flex-col lg:flex-row lg:items-center gap-3">
          <div className="relative flex-1 min-w-0">
            <Search className="w-4 h-4 text-[#7E8794] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search room number, title, or category..."
              className={`${INPUT_CLS} pl-10`}
            />
          </div>
          <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
            <input
              type="date"
              value={checkIn}
              onChange={(e) => setCheckIn(e.target.value)}
              className={`${INPUT_CLS} sm:w-40`}
              aria-label="Check-in date"
            />
            <input
              type="date"
              value={checkOut}
              onChange={(e) => setCheckOut(e.target.value)}
              className={`${INPUT_CLS} sm:w-40`}
              aria-label="Check-out date"
            />
            <button type="button" onClick={checkAvailability} className={BTN_SECONDARY}>
              <CalendarSearch className="w-4 h-4" />
              <span>Check dates</span>
            </button>
            {availabilityMode && (
              <button type="button" onClick={loadRooms} className="text-xs text-[#96712D] dark:text-[#DFC48C] hover:underline px-2 cursor-pointer whitespace-nowrap">
                Reset
              </button>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {statuses.map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                statusFilter === st
                  ? 'bg-[#0B192C] text-white dark:bg-[#C9A45C] dark:text-[#08111D]'
                  : 'text-[#5B6472] dark:text-[#9CA8B8] hover:bg-[#EFE9DF] dark:hover:bg-[#1B314E]'
              }`}
            >
              {st === 'ALL' ? 'All statuses' : st.charAt(0) + st.slice(1).toLowerCase()}
            </button>
          ))}
        </div>
      </div>

      {/* Loading */}
      {loading ? (
        <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-5">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className={`${CARD_CLS} overflow-hidden`}>
              <SkeletonBlock className="aspect-[4/3] w-full rounded-none" />
              <div className="p-5 space-y-2.5">
                <SkeletonBlock className="h-3 w-28" />
                <SkeletonBlock className="h-5 w-48" />
                <SkeletonBlock className="h-4 w-32" />
              </div>
            </div>
          ))}
        </div>
      ) : rooms.length === 0 ? (
        <div className={CARD_CLS}>
          <EmptyState
            title="No matching rooms"
            description="Adjust your status filter, search term, or date window to see available suites."
            actionLabel="Reset filters"
            onAction={() => {
              setSearch('');
              setStatusFilter('ALL');
              setCheckIn('');
              setCheckOut('');
              loadRooms();
            }}
          />
        </div>
      ) : viewMode === 'grid' ? (
        <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-5">
          {rooms.map((room) => (
            <article key={room.id} className={`${CARD_CLS} overflow-hidden flex flex-col`}>
              <div className="aspect-[4/3] overflow-hidden relative bg-[#0B192C]">
                <RoomImage src={room.imageUrl} alt={room.title} />
              </div>
              <div className="p-5 flex-1 flex flex-col">
                <div className="flex items-center justify-between gap-2 text-xs text-[#647082] dark:text-[#8E9EB3]">
                  <span className="font-mono font-medium text-[#0B192C] dark:text-[#DFC48C]">
                    Room {room.roomNumber}
                  </span>
                  <StatusText status={room.status} />
                </div>

                <h3 className="font-display text-2xl font-semibold mt-1.5 leading-snug">
                  {room.title}
                </h3>
                <p className="text-xs text-[#647082] dark:text-[#8E9EB3] mt-1">
                  {room.category} · Floor {room.floor} · {room.capacity} guests · {room.sizeSqFt} sq ft
                </p>

                <p className="text-xs text-[#4A5463] dark:text-[#B4C0CF] mt-3 leading-relaxed line-clamp-2">
                  {room.description}
                </p>

                <p className="text-[11px] text-[#7E8794] dark:text-[#7E90A8] mt-3 truncate">
                  {room.amenities.join(' · ')}
                </p>

                {room.maintenanceNote && room.status === RoomStatus.MAINTENANCE && (
                  <p className="text-xs text-[#9E3E3E] dark:text-rose-300 mt-2.5">
                    Maintenance: {room.maintenanceNote}
                  </p>
                )}

                <div className="mt-auto pt-4 border-t border-[#EFE9DF] dark:border-[#1B314E] flex items-center justify-between gap-3">
                  <div>
                    <span className="text-lg font-semibold tabular-nums">
                      {formatCurrency(room.pricePerNight)}
                    </span>
                    <span className="text-xs text-[#647082] dark:text-[#8E9EB3]"> / night</span>
                  </div>

                  <div className="flex items-center gap-1.5">
                    {canBook && room.status !== RoomStatus.MAINTENANCE && (
                      <button
                        type="button"
                        onClick={() =>
                          navigate(
                            `/bookings?roomId=${room.id}${checkIn ? `&checkIn=${checkIn}` : ''}${
                              checkOut ? `&checkOut=${checkOut}` : ''
                            }`
                          )
                        }
                        className="px-3 py-1.5 text-xs font-medium rounded-lg bg-[#0B192C] text-white dark:bg-[#C9A45C] dark:text-[#08111D] hover:opacity-90 transition-opacity cursor-pointer"
                      >
                        Reserve
                      </button>
                    )}
                    {canManageRooms && (
                      <>
                        <button
                          type="button"
                          onClick={() => openEditModal(room)}
                          aria-label={`Edit room ${room.roomNumber}`}
                          className="p-1.5 rounded-lg border border-[#E3DACB] dark:border-[#1E3554] text-[#4A5463] dark:text-[#C5D0DF] hover:bg-[#F5F0E8] dark:hover:bg-[#1B314E] cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(room)}
                          aria-label={`Delete room ${room.roomNumber}`}
                          className="p-1.5 rounded-lg border border-[#E3DACB] dark:border-[#1E3554] text-[#9E3E3E] dark:text-rose-400 hover:bg-[#9E3E3E]/8 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {canUpdateStatus && (
                  <div className="mt-3 pt-2 flex items-center justify-between gap-2 text-xs">
                    <span className="text-[#647082] dark:text-[#8E9EB3]">Set status</span>
                    <select
                      aria-label={`Change status for room ${room.roomNumber}`}
                      value={room.status}
                      onChange={(e) => handleStatusChange(room, e.target.value as RoomStatus)}
                      className="text-xs px-2 py-1 rounded border border-[#DDD3C3] dark:border-[#243B5A] bg-[#FAF7F2] dark:bg-[#0B192C] text-[#0B192C] dark:text-[#F1ECE4]"
                    >
                      {selectableStatuses.map((s) => (
                        <option key={s} value={s}>
                          {s.charAt(0) + s.slice(1).toLowerCase()}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className={`${CARD_CLS} overflow-hidden`}>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-[#647082] dark:text-[#8E9EB3] border-b border-[#EFE9DF] dark:border-[#1B314E]">
                  <th className="py-3.5 px-5 font-medium">Room</th>
                  <th className="py-3.5 px-4 font-medium">Suite & Category</th>
                  <th className="py-3.5 px-4 font-medium">Floor</th>
                  <th className="py-3.5 px-4 font-medium">Capacity</th>
                  <th className="py-3.5 px-4 font-medium text-right">Rate</th>
                  <th className="py-3.5 px-4 font-medium">Status</th>
                  <th className="py-3.5 px-5 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFE9DF] dark:divide-[#1B314E]">
                {rooms.map((room) => (
                  <tr key={room.id} className="hover:bg-[#FAF7F2] dark:hover:bg-[#132640]">
                    <td className="py-3.5 px-5 font-mono text-xs font-medium">{room.roomNumber}</td>
                    <td className="py-3.5 px-4">
                      <p className="font-medium">{room.title}</p>
                      <p className="text-xs text-[#647082] dark:text-[#8E9EB3]">{room.category}</p>
                    </td>
                    <td className="py-3.5 px-4 tabular-nums text-xs">{room.floor}</td>
                    <td className="py-3.5 px-4 tabular-nums text-xs">{room.capacity} guests</td>
                    <td className="py-3.5 px-4 tabular-nums text-right font-medium">
                      {formatCurrency(room.pricePerNight)}
                    </td>
                    <td className="py-3.5 px-4">
                      {canUpdateStatus ? (
                        <select
                          value={room.status}
                          onChange={(e) => handleStatusChange(room, e.target.value as RoomStatus)}
                          className="text-xs px-2 py-1 rounded border border-[#DDD3C3] dark:border-[#243B5A] bg-white dark:bg-[#0B192C]"
                        >
                          {selectableStatuses.map((s) => (
                            <option key={s} value={s}>
                              {s.charAt(0) + s.slice(1).toLowerCase()}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <StatusText status={room.status} />
                      )}
                    </td>
                    <td className="py-3.5 px-5 text-right whitespace-nowrap space-x-2">
                      {canBook && room.status !== RoomStatus.MAINTENANCE && (
                        <button
                          type="button"
                          onClick={() => navigate(`/bookings?roomId=${room.id}`)}
                          className="text-xs font-medium text-[#96712D] dark:text-[#DFC48C] hover:underline cursor-pointer"
                        >
                          Reserve
                        </button>
                      )}
                      {canManageRooms && (
                        <button
                          type="button"
                          onClick={() => openEditModal(room)}
                          className="text-xs text-[#4A5463] dark:text-[#B4C0CF] hover:underline cursor-pointer"
                        >
                          Edit
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Add / Edit Room Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingRoom ? `Edit Room ${editingRoom.roomNumber}` : 'Add New Room'}
        subtitle="Configure suite pricing, capacity, amenities, and imagery."
      >
        <form onSubmit={handleSubmit(onSaveRoom)} className="space-y-4">
          <div className="grid sm:grid-cols-3 gap-3">
            <div>
              <label className={LABEL_CLS}>Room number</label>
              <input required className={INPUT_CLS} placeholder="302" {...register('roomNumber', { required: true })} />
            </div>
            <div className="sm:col-span-2">
              <label className={LABEL_CLS}>Suite title</label>
              <input required className={INPUT_CLS} placeholder="Belvedere Corner Suite" {...register('title', { required: true })} />
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className={LABEL_CLS}>Category</label>
              <select className={INPUT_CLS} {...register('category')}>
                {Object.values(RoomCategory).map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={LABEL_CLS}>Status</label>
              <select className={INPUT_CLS} {...register('status')}>
                {Object.values(RoomStatus).map((s) => (
                  <option key={s} value={s}>
                    {s.charAt(0) + s.slice(1).toLowerCase()}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className={LABEL_CLS}>Floor</label>
              <input type="number" min={1} className={INPUT_CLS} {...register('floor')} />
            </div>
            <div>
              <label className={LABEL_CLS}>Price / night ($)</label>
              <input type="number" min={20} className={INPUT_CLS} {...register('pricePerNight')} />
            </div>
            <div>
              <label className={LABEL_CLS}>Capacity</label>
              <input type="number" min={1} max={12} className={INPUT_CLS} {...register('capacity')} />
            </div>
            <div>
              <label className={LABEL_CLS}>Size (sq ft)</label>
              <input type="number" min={150} className={INPUT_CLS} {...register('sizeSqFt')} />
            </div>
          </div>

          <div>
            <label className={LABEL_CLS}>Bed configuration</label>
            <input className={INPUT_CLS} {...register('bedType')} />
          </div>

          <div>
            <label className={LABEL_CLS}>Amenities (comma-separated)</label>
            <input className={INPUT_CLS} {...register('amenitiesText')} />
          </div>

          <div>
            <label className={LABEL_CLS}>Description</label>
            <textarea rows={2} className={INPUT_CLS} {...register('description')} />
          </div>

          <div>
            <label className={LABEL_CLS}>Room photography</label>
            <div className="flex flex-wrap gap-2 mb-2">
              {ROOM_IMAGE_PRESETS.map((preset) => (
                <button
                  key={preset.url}
                  type="button"
                  onClick={() => setValue('imageUrl', preset.url)}
                  className={`px-2.5 py-1 text-xs rounded border cursor-pointer transition-colors ${
                    watch('imageUrl') === preset.url
                      ? 'border-[#B68D40] bg-[#B68D40]/12 text-[#96712D] dark:text-[#DFC48C]'
                      : 'border-[#DDD3C3] dark:border-[#243B5A] text-[#5B6472] dark:text-[#9CA8B8]'
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>
            <input className={INPUT_CLS} placeholder="/src/assets/images/..." {...register('imageUrl')} />
          </div>

          <div>
            <label className={LABEL_CLS}>Maintenance note (optional)</label>
            <input className={INPUT_CLS} placeholder="e.g., HVAC filter check scheduled" {...register('maintenanceNote')} />
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-[#EFE9DF] dark:border-[#1B314E]">
            <button type="button" onClick={() => setModalOpen(false)} className={BTN_SECONDARY}>
              Cancel
            </button>
            <button type="submit" className={BTN_PRIMARY}>
              {editingRoom ? 'Save changes' : 'Create room'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Delete confirmation modal */}
      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title={`Remove Room ${deleteTarget?.roomNumber || ''}?`}
        subtitle="Rooms with active or upcoming reservations cannot be deleted."
        maxWidth="max-w-md"
      >
        <p className="text-sm text-[#4A5463] dark:text-[#B4C0CF]">
          This will permanently remove <strong>{deleteTarget?.title}</strong> from your property inventory.
        </p>
        <div className="flex items-center justify-end gap-2.5 mt-6">
          <button type="button" onClick={() => setDeleteTarget(null)} className={BTN_SECONDARY}>
            Cancel
          </button>
          <button
            type="button"
            onClick={handleDeleteRoom}
            className="px-4 py-2 text-sm font-medium rounded-lg bg-[#9E3E3E] text-white hover:bg-[#823030] cursor-pointer"
          >
            Remove room
          </button>
        </div>
      </Modal>
    </div>
  );
}
