import mongoose from 'mongoose';
import crypto from 'crypto';
import {
  ActivityLogModel,
  BookingModel,
  GuestModel,
  HousekeepingTaskModel,
  PaymentModel,
  RoomModel,
  UserModel,
} from './models.js';
import { createSeedData } from './seedData.js';
import {
  ActivityLogRecord,
  BookingRecord,
  BookingStatus,
  GuestRecord,
  HousekeepingTaskRecord,
  PaymentMethod,
  PaymentRecord,
  PaymentStatus,
  PaymentType,
  RoomRecord,
  RoomStatus,
  TaskCategory,
  TaskPriority,
  TaskStatus,
  UserRecord,
  UserRole,
} from './types.js';

export type StorageMode = 'mongodb' | 'memory';

function generateId(prefix: string): string {
  return `${prefix}-${crypto.randomBytes(6).toString('hex')}`;
}

export function datesOverlap(
  aStart: string,
  aEnd: string,
  bStart: string,
  bEnd: string
): boolean {
  // Date strings are strictly YYYY-MM-DD so lexicographic compare is exact
  return aStart < bEnd && aEnd > bStart;
}

export function computeNights(checkInDate: string, checkOutDate: string): number {
  const start = new Date(`${checkInDate}T00:00:00Z`).getTime();
  const end = new Date(`${checkOutDate}T00:00:00Z`).getTime();
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) return 0;
  return Math.round((end - start) / (1000 * 60 * 60 * 24));
}

export function calculateBookingPricing(
  pricePerNight: number,
  nights: number,
  discountPercent = 0,
  taxRate = 12
) {
  const safeDiscount = Math.min(50, Math.max(0, Number(discountPercent) || 0));
  const baseAmount = Math.round(pricePerNight * nights * 100) / 100;
  const discountAmount = Math.round(((baseAmount * safeDiscount) / 100) * 100) / 100;
  const taxable = baseAmount - discountAmount;
  const taxAmount = Math.round(((taxable * taxRate) / 100) * 100) / 100;
  const totalAmount = Math.round((taxable + taxAmount) * 100) / 100;
  return {
    baseAmount,
    discountPercent: safeDiscount,
    discountAmount,
    taxRate,
    taxAmount,
    totalAmount,
  };
}

function mapDoc<T>(doc: any): T {
  const obj = doc.toObject ? doc.toObject({ virtuals: false }) : { ...doc };
  const id = obj._id ? String(obj._id) : String(obj.id);
  delete obj._id;
  delete obj.__v;
  for (const key of Object.keys(obj)) {
    if (obj[key] instanceof Date) {
      obj[key] = obj[key].toISOString();
    }
  }
  return { ...obj, id } as T;
}

export class StayScapeRepository {
  public mode: StorageMode = 'memory';
  private users: UserRecord[] = [];
  private guests: GuestRecord[] = [];
  private rooms: RoomRecord[] = [];
  private bookings: BookingRecord[] = [];
  private payments: PaymentRecord[] = [];
  private tasks: HousekeepingTaskRecord[] = [];
  private activities: ActivityLogRecord[] = [];
  private roomLocks = new Map<string, Promise<void>>();
  private bookingCounter = 1048;
  private receiptCounter = 309;

  async init(): Promise<void> {
    const uri = process.env.MONGODB_URI?.trim();
    if (uri) {
      try {
        await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 });
        this.mode = 'mongodb';
        const userCount = await UserModel.countDocuments();
        if (userCount === 0) {
          await this.seedMongo();
        }
        return;
      } catch (err) {
        console.warn(
          '[StayScape] Could not connect to MongoDB Atlas; falling back to in-memory store.',
          err instanceof Error ? err.message : String(err)
        );
      }
    }
    this.mode = 'memory';
    const seed = await createSeedData();
    this.users = seed.users;
    this.guests = seed.guests;
    this.rooms = seed.rooms;
    this.bookings = seed.bookings;
    this.payments = seed.payments;
    this.tasks = seed.housekeepingTasks;
    this.activities = seed.activityLogs;
  }

  private async seedMongo(): Promise<void> {
    const seed = await createSeedData();
    const userIdMap = new Map<string, string>();
    const guestIdMap = new Map<string, string>();
    const roomIdMap = new Map<string, string>();
    const bookingIdMap = new Map<string, string>();

    for (const g of seed.guests) {
      const { id, userId: _u, createdAt: _c, updatedAt: _up, ...rest } = g;
      const created = await GuestModel.create(rest);
      guestIdMap.set(id, String(created._id));
    }

    for (const u of seed.users) {
      const { id, guestId, createdAt: _c, lastLoginAt, ...rest } = u;
      const created = await UserModel.create({
        ...rest,
        guestId: guestId ? guestIdMap.get(guestId) : undefined,
        lastLoginAt: lastLoginAt ? new Date(lastLoginAt) : undefined,
      });
      userIdMap.set(id, String(created._id));
    }

    for (const r of seed.rooms) {
      const { id, createdAt: _c, updatedAt: _up, ...rest } = r;
      const created = await RoomModel.create(rest);
      roomIdMap.set(id, String(created._id));
    }

    for (const b of seed.bookings) {
      const { id, guestId, roomId, createdAt: _c, updatedAt: _up, ...rest } = b;
      const created = await BookingModel.create({
        ...rest,
        guestId: guestIdMap.get(guestId) || guestId,
        roomId: roomIdMap.get(roomId) || roomId,
      });
      bookingIdMap.set(id, String(created._id));
    }

    for (const p of seed.payments) {
      const { id, bookingId, guestId, createdAt: _c, ...rest } = p;
      await PaymentModel.create({
        ...rest,
        bookingId: bookingIdMap.get(bookingId) || bookingId,
        guestId: guestIdMap.get(guestId) || guestId,
      });
    }

    for (const t of seed.housekeepingTasks) {
      const { id, roomId, assignedToUserId, createdAt: _c, updatedAt: _up, completedAt, ...rest } = t;
      await HousekeepingTaskModel.create({
        ...rest,
        roomId: roomIdMap.get(roomId) || roomId,
        assignedToUserId: assignedToUserId ? userIdMap.get(assignedToUserId) : undefined,
        completedAt: completedAt ? new Date(completedAt) : undefined,
      });
    }

    for (const a of seed.activityLogs) {
      const { id, createdAt: _c, ...rest } = a;
      await ActivityLogModel.create(rest);
    }
  }

  /** Serializes concurrent booking mutations targeting the same room. */
  async withRoomLock<T>(roomId: string, fn: () => Promise<T>): Promise<T> {
    const prev = this.roomLocks.get(roomId) || Promise.resolve();
    let release!: () => void;
    const next = new Promise<void>((resolve) => {
      release = resolve;
    });
    this.roomLocks.set(roomId, prev.then(() => next));
    await prev;
    try {
      return await fn();
    } finally {
      release();
      if (this.roomLocks.get(roomId) === next) {
        this.roomLocks.delete(roomId);
      }
    }
  }

  // ---------------- Activity Logs ----------------
  async logActivity(entry: Omit<ActivityLogRecord, 'id' | 'createdAt'>): Promise<ActivityLogRecord> {
    if (this.mode === 'mongodb') {
      const doc = await ActivityLogModel.create(entry);
      return mapDoc<ActivityLogRecord>(doc);
    }
    const record: ActivityLogRecord = {
      ...entry,
      id: generateId('act'),
      createdAt: new Date().toISOString(),
    };
    this.activities.unshift(record);
    if (this.activities.length > 150) this.activities.pop();
    return record;
  }

  async listActivities(limit = 25): Promise<ActivityLogRecord[]> {
    if (this.mode === 'mongodb') {
      const docs = await ActivityLogModel.find().sort({ createdAt: -1 }).limit(limit);
      return docs.map((d) => mapDoc<ActivityLogRecord>(d));
    }
    return this.activities.slice(0, limit);
  }

  // ---------------- Users ----------------
  async listUsers(): Promise<UserRecord[]> {
    if (this.mode === 'mongodb') {
      const docs = await UserModel.find().sort({ createdAt: -1 });
      return docs.map((d) => mapDoc<UserRecord>(d));
    }
    return [...this.users];
  }

  async getUserById(id: string): Promise<UserRecord | null> {
    if (this.mode === 'mongodb') {
      if (!mongoose.isValidObjectId(id)) return null;
      const doc = await UserModel.findById(id);
      return doc ? mapDoc<UserRecord>(doc) : null;
    }
    return this.users.find((u) => u.id === id) || null;
  }

  async getUserByEmail(email: string): Promise<UserRecord | null> {
    const normalized = email.trim().toLowerCase();
    if (this.mode === 'mongodb') {
      const doc = await UserModel.findOne({ email: normalized });
      return doc ? mapDoc<UserRecord>(doc) : null;
    }
    return this.users.find((u) => u.email.toLowerCase() === normalized) || null;
  }

  async getUserByResetTokenHash(tokenHash: string): Promise<UserRecord | null> {
    const now = new Date();
    if (this.mode === 'mongodb') {
      const doc = await UserModel.findOne({
        resetTokenHash: tokenHash,
        resetTokenExpiresAt: { $gt: now },
      });
      return doc ? mapDoc<UserRecord>(doc) : null;
    }
    return (
      this.users.find(
        (u) =>
          u.resetTokenHash === tokenHash &&
          u.resetTokenExpiresAt &&
          new Date(u.resetTokenExpiresAt).getTime() > now.getTime()
      ) || null
    );
  }

  async createUser(input: Omit<UserRecord, 'id' | 'createdAt'>): Promise<UserRecord> {
    if (this.mode === 'mongodb') {
      const doc = await UserModel.create({
        ...input,
        email: input.email.toLowerCase(),
      });
      return mapDoc<UserRecord>(doc);
    }
    const record: UserRecord = {
      ...input,
      email: input.email.toLowerCase(),
      id: generateId('u'),
      createdAt: new Date().toISOString(),
    };
    this.users.unshift(record);
    return record;
  }

  async updateUser(id: string, patch: Partial<UserRecord>): Promise<UserRecord | null> {
    if (this.mode === 'mongodb') {
      if (!mongoose.isValidObjectId(id)) return null;
      const update: Record<string, any> = { ...patch };
      if (patch.resetTokenExpiresAt === undefined && 'resetTokenExpiresAt' in patch) {
        delete update.resetTokenExpiresAt;
        update.$unset = { ...(update.$unset || {}), resetTokenExpiresAt: '' };
      }
      if (patch.resetTokenHash === undefined && 'resetTokenHash' in patch) {
        delete update.resetTokenHash;
        update.$unset = { ...(update.$unset || {}), resetTokenHash: '' };
      }
      const doc = await UserModel.findByIdAndUpdate(id, update, { new: true });
      return doc ? mapDoc<UserRecord>(doc) : null;
    }
    const idx = this.users.findIndex((u) => u.id === id);
    if (idx === -1) return null;
    this.users[idx] = { ...this.users[idx], ...patch };
    return this.users[idx];
  }

  // ---------------- Rooms ----------------
  async listRooms(filters?: { status?: RoomStatus; category?: string; search?: string }): Promise<RoomRecord[]> {
    let rows: RoomRecord[];
    if (this.mode === 'mongodb') {
      const query: Record<string, any> = {};
      if (filters?.status) query.status = filters.status;
      if (filters?.category) query.category = filters.category;
      const docs = await RoomModel.find(query).sort({ roomNumber: 1 });
      rows = docs.map((d) => mapDoc<RoomRecord>(d));
    } else {
      rows = [...this.rooms].sort((a, b) => a.roomNumber.localeCompare(b.roomNumber));
      if (filters?.status) rows = rows.filter((r) => r.status === filters.status);
      if (filters?.category) rows = rows.filter((r) => r.category === filters.category);
    }
    if (filters?.search?.trim()) {
      const q = filters.search.trim().toLowerCase();
      rows = rows.filter(
        (r) =>
          r.roomNumber.toLowerCase().includes(q) ||
          r.title.toLowerCase().includes(q) ||
          r.category.toLowerCase().includes(q)
      );
    }
    return rows;
  }

  async getRoomById(id: string): Promise<RoomRecord | null> {
    if (this.mode === 'mongodb') {
      if (!mongoose.isValidObjectId(id)) return null;
      const doc = await RoomModel.findById(id);
      return doc ? mapDoc<RoomRecord>(doc) : null;
    }
    return this.rooms.find((r) => r.id === id) || null;
  }

  async getRoomByNumber(roomNumber: string): Promise<RoomRecord | null> {
    if (this.mode === 'mongodb') {
      const doc = await RoomModel.findOne({ roomNumber: roomNumber.trim() });
      return doc ? mapDoc<RoomRecord>(doc) : null;
    }
    return this.rooms.find((r) => r.roomNumber.toLowerCase() === roomNumber.trim().toLowerCase()) || null;
  }

  async createRoom(input: Omit<RoomRecord, 'id' | 'createdAt' | 'updatedAt'>): Promise<RoomRecord> {
    if (this.mode === 'mongodb') {
      const doc = await RoomModel.create(input);
      return mapDoc<RoomRecord>(doc);
    }
    const now = new Date().toISOString();
    const record: RoomRecord = { ...input, id: generateId('r'), createdAt: now, updatedAt: now };
    this.rooms.push(record);
    return record;
  }

  async updateRoom(id: string, patch: Partial<RoomRecord>): Promise<RoomRecord | null> {
    if (this.mode === 'mongodb') {
      if (!mongoose.isValidObjectId(id)) return null;
      const doc = await RoomModel.findByIdAndUpdate(id, patch, { new: true });
      return doc ? mapDoc<RoomRecord>(doc) : null;
    }
    const idx = this.rooms.findIndex((r) => r.id === id);
    if (idx === -1) return null;
    this.rooms[idx] = { ...this.rooms[idx], ...patch, updatedAt: new Date().toISOString() };
    return this.rooms[idx];
  }

  async deleteRoom(id: string): Promise<boolean> {
    if (this.mode === 'mongodb') {
      if (!mongoose.isValidObjectId(id)) return false;
      const res = await RoomModel.findByIdAndDelete(id);
      return Boolean(res);
    }
    const idx = this.rooms.findIndex((r) => r.id === id);
    if (idx === -1) return false;
    this.rooms.splice(idx, 1);
    return true;
  }

  // ---------------- Guests ----------------
  async listGuests(filters?: { search?: string; vipTier?: string }): Promise<GuestRecord[]> {
    let rows: GuestRecord[];
    if (this.mode === 'mongodb') {
      const query: Record<string, any> = {};
      if (filters?.vipTier) query.vipTier = filters.vipTier;
      const docs = await GuestModel.find(query).sort({ createdAt: -1 });
      rows = docs.map((d) => mapDoc<GuestRecord>(d));
    } else {
      rows = [...this.guests].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      if (filters?.vipTier) rows = rows.filter((g) => g.vipTier === filters.vipTier);
    }
    if (filters?.search?.trim()) {
      const q = filters.search.trim().toLowerCase();
      rows = rows.filter(
        (g) =>
          g.fullName.toLowerCase().includes(q) ||
          g.email.toLowerCase().includes(q) ||
          g.phone.toLowerCase().includes(q) ||
          g.nationality.toLowerCase().includes(q)
      );
    }
    return rows;
  }

  async getGuestById(id: string): Promise<GuestRecord | null> {
    if (this.mode === 'mongodb') {
      if (!mongoose.isValidObjectId(id)) return null;
      const doc = await GuestModel.findById(id);
      return doc ? mapDoc<GuestRecord>(doc) : null;
    }
    return this.guests.find((g) => g.id === id) || null;
  }

  async getGuestByEmail(email: string): Promise<GuestRecord | null> {
    const normalized = email.trim().toLowerCase();
    if (this.mode === 'mongodb') {
      const doc = await GuestModel.findOne({ email: normalized });
      return doc ? mapDoc<GuestRecord>(doc) : null;
    }
    return this.guests.find((g) => g.email.toLowerCase() === normalized) || null;
  }

  async createGuest(input: Omit<GuestRecord, 'id' | 'createdAt' | 'updatedAt'>): Promise<GuestRecord> {
    if (this.mode === 'mongodb') {
      const doc = await GuestModel.create({ ...input, email: input.email.toLowerCase() });
      return mapDoc<GuestRecord>(doc);
    }
    const now = new Date().toISOString();
    const record: GuestRecord = {
      ...input,
      email: input.email.toLowerCase(),
      id: generateId('g'),
      createdAt: now,
      updatedAt: now,
    };
    this.guests.unshift(record);
    return record;
  }

  async updateGuest(id: string, patch: Partial<GuestRecord>): Promise<GuestRecord | null> {
    if (this.mode === 'mongodb') {
      if (!mongoose.isValidObjectId(id)) return null;
      const doc = await GuestModel.findByIdAndUpdate(id, patch, { new: true });
      return doc ? mapDoc<GuestRecord>(doc) : null;
    }
    const idx = this.guests.findIndex((g) => g.id === id);
    if (idx === -1) return null;
    this.guests[idx] = { ...this.guests[idx], ...patch, updatedAt: new Date().toISOString() };
    return this.guests[idx];
  }

  // ---------------- Bookings ----------------
  async listBookings(filters?: { status?: BookingStatus; guestId?: string; roomId?: string }): Promise<BookingRecord[]> {
    let rows: BookingRecord[];
    if (this.mode === 'mongodb') {
      const query: Record<string, any> = {};
      if (filters?.status) query.status = filters.status;
      if (filters?.guestId) query.guestId = filters.guestId;
      if (filters?.roomId) query.roomId = filters.roomId;
      const docs = await BookingModel.find(query).sort({ createdAt: -1 });
      rows = docs.map((d) => mapDoc<BookingRecord>(d));
    } else {
      rows = [...this.bookings].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      if (filters?.status) rows = rows.filter((b) => b.status === filters.status);
      if (filters?.guestId) rows = rows.filter((b) => b.guestId === filters.guestId);
      if (filters?.roomId) rows = rows.filter((b) => b.roomId === filters.roomId);
    }
    return rows;
  }

  async getBookingById(id: string): Promise<BookingRecord | null> {
    if (this.mode === 'mongodb') {
      if (!mongoose.isValidObjectId(id)) return null;
      const doc = await BookingModel.findById(id);
      return doc ? mapDoc<BookingRecord>(doc) : null;
    }
    return this.bookings.find((b) => b.id === id) || null;
  }

  async hasDateConflict(
    roomId: string,
    checkInDate: string,
    checkOutDate: string,
    excludeBookingId?: string
  ): Promise<BookingRecord | null> {
    const activeStatuses = [BookingStatus.CONFIRMED, BookingStatus.CHECKED_IN];
    const existing = await this.listBookings({ roomId });
    for (const b of existing) {
      if (excludeBookingId && b.id === excludeBookingId) continue;
      if (!activeStatuses.includes(b.status)) continue;
      if (datesOverlap(checkInDate, checkOutDate, b.checkInDate, b.checkOutDate)) {
        return b;
      }
    }
    return null;
  }

  async searchAvailableRooms(checkInDate: string, checkOutDate: string, capacity = 1): Promise<RoomRecord[]> {
    const allRooms = await this.listRooms();
    const results: RoomRecord[] = [];
    for (const room of allRooms) {
      if (room.status === RoomStatus.MAINTENANCE) continue;
      if (room.capacity < capacity) continue;
      const conflict = await this.hasDateConflict(room.id, checkInDate, checkOutDate);
      if (!conflict) {
        results.push(room);
      }
    }
    return results;
  }

  async createBooking(
    input: Omit<BookingRecord, 'id' | 'referenceNumber' | 'createdAt' | 'updatedAt'>
  ): Promise<BookingRecord> {
    const seq = this.bookingCounter++;
    const referenceNumber = `SS-${new Date().getUTCFullYear()}-${seq}-${crypto.randomInt(10, 99)}`;
    if (this.mode === 'mongodb') {
      const doc = await BookingModel.create({ ...input, referenceNumber });
      return mapDoc<BookingRecord>(doc);
    }
    const now = new Date().toISOString();
    const record: BookingRecord = {
      ...input,
      id: generateId('b'),
      referenceNumber,
      createdAt: now,
      updatedAt: now,
    };
    this.bookings.unshift(record);
    return record;
  }

  async updateBooking(id: string, patch: Partial<BookingRecord>): Promise<BookingRecord | null> {
    if (this.mode === 'mongodb') {
      if (!mongoose.isValidObjectId(id)) return null;
      const doc = await BookingModel.findByIdAndUpdate(id, patch, { new: true });
      return doc ? mapDoc<BookingRecord>(doc) : null;
    }
    const idx = this.bookings.findIndex((b) => b.id === id);
    if (idx === -1) return null;
    this.bookings[idx] = { ...this.bookings[idx], ...patch, updatedAt: new Date().toISOString() };
    return this.bookings[idx];
  }

  // ---------------- Payments ----------------
  async listPayments(filters?: { bookingId?: string; guestId?: string; method?: PaymentMethod }): Promise<PaymentRecord[]> {
    let rows: PaymentRecord[];
    if (this.mode === 'mongodb') {
      const query: Record<string, any> = {};
      if (filters?.bookingId) query.bookingId = filters.bookingId;
      if (filters?.guestId) query.guestId = filters.guestId;
      if (filters?.method) query.method = filters.method;
      const docs = await PaymentModel.find(query).sort({ createdAt: -1 });
      rows = docs.map((d) => mapDoc<PaymentRecord>(d));
    } else {
      rows = [...this.payments].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      if (filters?.bookingId) rows = rows.filter((p) => p.bookingId === filters.bookingId);
      if (filters?.guestId) rows = rows.filter((p) => p.guestId === filters.guestId);
      if (filters?.method) rows = rows.filter((p) => p.method === filters.method);
    }
    return rows;
  }

  async getPaymentById(id: string): Promise<PaymentRecord | null> {
    if (this.mode === 'mongodb') {
      if (!mongoose.isValidObjectId(id)) return null;
      const doc = await PaymentModel.findById(id);
      return doc ? mapDoc<PaymentRecord>(doc) : null;
    }
    return this.payments.find((p) => p.id === id) || null;
  }

  async findPaymentByRazorpayPaymentId(razorpayPaymentId: string): Promise<PaymentRecord | null> {
    if (this.mode === 'mongodb') {
      const doc = await PaymentModel.findOne({ razorpayPaymentId });
      return doc ? mapDoc<PaymentRecord>(doc) : null;
    }
    return this.payments.find((p) => p.razorpayPaymentId === razorpayPaymentId) || null;
  }

  async createPayment(input: Omit<PaymentRecord, 'id' | 'receiptNumber' | 'createdAt'>): Promise<PaymentRecord> {
    const seq = this.receiptCounter++;
    const receiptNumber = `RCP-${new Date().getUTCFullYear()}-${seq}-${crypto.randomInt(10, 99)}`;
    if (this.mode === 'mongodb') {
      const doc = await PaymentModel.create({ ...input, receiptNumber });
      return mapDoc<PaymentRecord>(doc);
    }
    const record: PaymentRecord = {
      ...input,
      id: generateId('p'),
      receiptNumber,
      createdAt: new Date().toISOString(),
    };
    this.payments.unshift(record);
    return record;
  }

  async recomputeBookingPaymentTotals(bookingId: string): Promise<BookingRecord | null> {
    const booking = await this.getBookingById(bookingId);
    if (!booking) return null;
    const records = await this.listPayments({ bookingId });
    let paid = 0;
    let refunded = 0;
    for (const p of records) {
      if (p.status === PaymentStatus.FAILED || p.status === PaymentStatus.PENDING) continue;
      if (p.type === PaymentType.REFUND || p.status === PaymentStatus.REFUNDED) {
        refunded += p.amount;
      } else {
        paid += p.amount;
      }
    }
    const netPaid = Math.max(0, Math.round((paid - refunded) * 100) / 100);
    let paymentStatus: BookingRecord['paymentStatus'] = 'UNPAID';
    if (netPaid === 0 && refunded > 0) paymentStatus = 'REFUNDED';
    else if (netPaid >= booking.totalAmount && booking.totalAmount > 0) paymentStatus = 'PAID';
    else if (netPaid > 0) paymentStatus = 'PARTIAL';

    return this.updateBooking(bookingId, { paidAmount: netPaid, paymentStatus });
  }

  // ---------------- Housekeeping ----------------
  async listHousekeepingTasks(filters?: {
    roomId?: string;
    assignedToUserId?: string;
    status?: TaskStatus;
  }): Promise<HousekeepingTaskRecord[]> {
    let rows: HousekeepingTaskRecord[];
    if (this.mode === 'mongodb') {
      const query: Record<string, any> = {};
      if (filters?.roomId) query.roomId = filters.roomId;
      if (filters?.assignedToUserId) query.assignedToUserId = filters.assignedToUserId;
      if (filters?.status) query.status = filters.status;
      const docs = await HousekeepingTaskModel.find(query).sort({ scheduledDate: 1, scheduledTime: 1 });
      rows = docs.map((d) => mapDoc<HousekeepingTaskRecord>(d));
    } else {
      rows = [...this.tasks].sort((a, b) =>
        `${a.scheduledDate} ${a.scheduledTime}`.localeCompare(`${b.scheduledDate} ${b.scheduledTime}`)
      );
      if (filters?.roomId) rows = rows.filter((t) => t.roomId === filters.roomId);
      if (filters?.assignedToUserId) rows = rows.filter((t) => t.assignedToUserId === filters.assignedToUserId);
      if (filters?.status) rows = rows.filter((t) => t.status === filters.status);
    }
    return rows;
  }

  async getHousekeepingTaskById(id: string): Promise<HousekeepingTaskRecord | null> {
    if (this.mode === 'mongodb') {
      if (!mongoose.isValidObjectId(id)) return null;
      const doc = await HousekeepingTaskModel.findById(id);
      return doc ? mapDoc<HousekeepingTaskRecord>(doc) : null;
    }
    return this.tasks.find((t) => t.id === id) || null;
  }

  async createHousekeepingTask(input: {
    roomId: string;
    assignedToUserId?: string;
    assignedToName: string;
    title: string;
    category: TaskCategory;
    priority: TaskPriority;
    status?: TaskStatus;
    scheduledDate: string;
    scheduledTime: string;
    checklist: Array<{ id: string; label: string; done: boolean }>;
    notes?: string;
  }): Promise<HousekeepingTaskRecord> {
    const payload = { ...input, status: input.status || TaskStatus.PENDING };
    if (this.mode === 'mongodb') {
      const doc = await HousekeepingTaskModel.create(payload);
      return mapDoc<HousekeepingTaskRecord>(doc);
    }
    const now = new Date().toISOString();
    const record: HousekeepingTaskRecord = {
      ...payload,
      id: generateId('hk'),
      createdAt: now,
      updatedAt: now,
    };
    this.tasks.unshift(record);
    return record;
  }

  async updateHousekeepingTask(
    id: string,
    patch: Partial<HousekeepingTaskRecord>
  ): Promise<HousekeepingTaskRecord | null> {
    if (this.mode === 'mongodb') {
      if (!mongoose.isValidObjectId(id)) return null;
      const doc = await HousekeepingTaskModel.findByIdAndUpdate(id, patch, { new: true });
      return doc ? mapDoc<HousekeepingTaskRecord>(doc) : null;
    }
    const idx = this.tasks.findIndex((t) => t.id === id);
    if (idx === -1) return null;
    this.tasks[idx] = { ...this.tasks[idx], ...patch, updatedAt: new Date().toISOString() };
    return this.tasks[idx];
  }

  async deleteHousekeepingTask(id: string): Promise<boolean> {
    if (this.mode === 'mongodb') {
      if (!mongoose.isValidObjectId(id)) return false;
      const res = await HousekeepingTaskModel.findByIdAndDelete(id);
      return Boolean(res);
    }
    const idx = this.tasks.findIndex((t) => t.id === id);
    if (idx === -1) return false;
    this.tasks.splice(idx, 1);
    return true;
  }
}

export const ROLE_HIERARCHY: Record<UserRole, string> = {
  [UserRole.SUPER_ADMIN]: 'Super Admin',
  [UserRole.HOTEL_MANAGER]: 'Hotel Manager',
  [UserRole.RECEPTIONIST]: 'Receptionist',
  [UserRole.HOUSEKEEPING]: 'Housekeeping',
  [UserRole.STAFF]: 'Staff',
  [UserRole.GUEST]: 'Guest',
};
