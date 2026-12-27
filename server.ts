import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import crypto from 'crypto';
import path from 'path';
import fs from 'fs';
import { z } from 'zod';
import { createServer as createViteServer } from 'vite';
import {
  type AuthedRequest,
  createAuthMiddleware,
  createHmacSignature,
  getRazorpayKeyId,
  getRazorpayKeySecret,
  getRazorpayWebhookSecret,
  hashPassword,
  hashToken,
  isLiveRazorpayConfigured,
  requireRoles,
  safeCompareHex,
  signAuthToken,
  toSafeUser,
  verifyPassword,
} from './server/auth.js';
import {
  calculateBookingPricing,
  computeNights,
  StayScapeRepository,
} from './server/repository.js';
import {
  BookingStatus,
  PaymentMethod,
  PaymentStatus,
  PaymentType,
  RoomCategory,
  RoomStatus,
  TaskCategory,
  TaskPriority,
  TaskStatus,
  UserRole,
} from './server/types.js';

interface RawBodyRequest extends Request {
  rawBody?: Buffer;
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

const ALL_ROLES = Object.values(UserRole);
const MANAGEMENT_ROLES = [UserRole.SUPER_ADMIN, UserRole.HOTEL_MANAGER];
const FRONT_DESK_ROLES = [UserRole.SUPER_ADMIN, UserRole.HOTEL_MANAGER, UserRole.RECEPTIONIST];
const OPERATIONS_ROLES = [
  UserRole.SUPER_ADMIN,
  UserRole.HOTEL_MANAGER,
  UserRole.RECEPTIONIST,
  UserRole.HOUSEKEEPING,
  UserRole.STAFF,
];
const HK_ROLES = [
  UserRole.SUPER_ADMIN,
  UserRole.HOTEL_MANAGER,
  UserRole.HOUSEKEEPING,
  UserRole.STAFF,
];

function sanitizeUrl(url?: string): string {
  if (!url) return '';
  const trimmed = url.trim();
  if (trimmed.startsWith('/')) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') return trimmed;
    return '';
  } catch {
    return '';
  }
}

async function startServer() {
  const repo = new StayScapeRepository();
  await repo.init();

  const app = express();
  app.set('trust proxy', 1);

  app.use(
    express.json({
      limit: '1mb',
      verify: (req, _res, buf) => {
        (req as RawBodyRequest).rawBody = Buffer.from(buf);
      },
    })
  );

  // Subtle security headers safe for AI Studio iframe embedding
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  const requireAuth = createAuthMiddleware((id) => repo.getUserById(id));

  // Public runtime info (no secrets)
  app.get('/api/meta', (_req, res) => {
    res.json({
      name: 'StayScape',
      storageMode: repo.mode,
      razorpayMode: isLiveRazorpayConfigured() ? 'test_configured' : 'sandbox_simulation',
      demoModeEnabled: repo.mode === 'memory',
    });
  });

  // =========================================================================
  // AUTHENTICATION & ACCOUNT ROUTES
  // =========================================================================
  const registerSchema = z.object({
    name: z.string().trim().min(2).max(80),
    email: z.string().trim().email().max(120),
    password: z.string().min(8).max(72),
    phone: z.string().trim().max(30).optional().default(''),
    nationality: z.string().trim().max(60).optional().default('United States'),
  });

  app.post('/api/auth/register', async (req, res) => {
    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ message: 'Please provide valid registration details (password min 8 chars).' });
    }
    const { name, email, password, phone, nationality } = parsed.data;
    const existing = await repo.getUserByEmail(email);
    if (existing) {
      return res.status(409).json({ message: 'An account with this email already exists.' });
    }

    // Public registrations always create GUEST accounts (never allow self-elevation)
    const guest = await repo.createGuest({
      fullName: name,
      email,
      phone: phone || 'Not provided',
      nationality,
      idType: 'PASSPORT',
      idNumber: 'PENDING-CHECKIN',
      address: '',
      vipTier: 'STANDARD',
      preferences: [],
      notes: 'Self-registered via StayScape portal.',
    });

    const passwordHash = await hashPassword(password);
    const user = await repo.createUser({
      name,
      email,
      passwordHash,
      role: UserRole.GUEST,
      phone,
      department: 'Guest Services',
      isActive: true,
      guestId: guest.id,
      lastLoginAt: new Date().toISOString(),
    });
    await repo.updateGuest(guest.id, { userId: user.id });

    await repo.logActivity({
      actorName: user.name,
      actorRole: user.role,
      action: 'REGISTER',
      entityType: 'AUTH',
      entityRef: user.email,
      summary: `New guest account registered: ${user.name}.`,
    });

    const safe = toSafeUser(user);
    const token = signAuthToken(safe);
    res.status(201).json({ token, user: safe });
  });

  const loginSchema = z.object({
    email: z.string().trim().email(),
    password: z.string().min(1).max(72),
  });

  app.post('/api/auth/login', async (req, res) => {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ message: 'Valid email and password are required.' });
    }
    const user = await repo.getUserByEmail(parsed.data.email);
    if (!user) {
      return res.status(401).json({ message: 'Invalid email or password.' });
    }
    if (!user.isActive) {
      return res.status(403).json({ message: 'This account has been deactivated. Contact your administrator.' });
    }
    const valid = await verifyPassword(parsed.data.password, user.passwordHash);
    if (!valid) {
      return res.status(401).json({ message: 'Invalid email or password.' });
    }
    const updated = (await repo.updateUser(user.id, { lastLoginAt: new Date().toISOString() })) || user;
    const safe = toSafeUser(updated);
    const token = signAuthToken(safe);
    res.json({ token, user: safe });
  });

  app.get('/api/auth/me', requireAuth, (req: AuthedRequest, res) => {
    res.json({ user: req.user });
  });

  app.post('/api/auth/logout', requireAuth, (_req, res) => {
    res.json({ message: 'Signed out successfully.' });
  });

  const forgotSchema = z.object({ email: z.string().trim().email() });
  app.post('/api/auth/forgot-password', async (req, res) => {
    const parsed = forgotSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ message: 'Please enter a valid email address.' });
    }
    const user = await repo.getUserByEmail(parsed.data.email);
    // Generic message prevents account enumeration
    if (!user) {
      return res.json({
        message: 'If an account matches that email, a password reset token has been generated.',
      });
    }
    const rawToken = crypto.randomBytes(24).toString('hex');
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000).toISOString();
    await repo.updateUser(user.id, {
      resetTokenHash: hashToken(rawToken),
      resetTokenExpiresAt: expiresAt,
    });
    await repo.logActivity({
      actorName: user.name,
      actorRole: user.role,
      action: 'PASSWORD_RESET_REQUESTED',
      entityType: 'AUTH',
      entityRef: user.email,
      summary: `Issued time-limited password reset token for ${user.email}.`,
    });

    const responsePayload: Record<string, unknown> = {
      message: 'A secure 15-minute password reset link has been generated.',
    };
    // Expose token only in local/non-production preview mode when SMTP is absent
    if (process.env.NODE_ENV !== 'production') {
      responsePayload.previewResetToken = rawToken;
      responsePayload.expiresAt = expiresAt;
    }
    res.json(responsePayload);
  });

  const resetSchema = z.object({
    token: z.string().trim().min(10).max(200),
    newPassword: z.string().min(8).max(72),
  });
  app.post('/api/auth/reset-password', async (req, res) => {
    const parsed = resetSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ message: 'Valid reset token and new password (min 8 chars) are required.' });
    }
    const user = await repo.getUserByResetTokenHash(hashToken(parsed.data.token));
    if (!user) {
      return res.status(400).json({ message: 'Reset token is invalid or has expired.' });
    }
    const passwordHash = await hashPassword(parsed.data.newPassword);
    await repo.updateUser(user.id, {
      passwordHash,
      resetTokenHash: undefined,
      resetTokenExpiresAt: undefined,
    });
    await repo.logActivity({
      actorName: user.name,
      actorRole: user.role,
      action: 'PASSWORD_RESET_COMPLETED',
      entityType: 'AUTH',
      entityRef: user.email,
      summary: `Password reset completed for ${user.email}.`,
    });
    res.json({ message: 'Password updated successfully. You may now sign in.' });
  });

  const changePasswordSchema = z.object({
    currentPassword: z.string().min(1),
    newPassword: z.string().min(8).max(72),
  });
  app.post('/api/auth/change-password', requireAuth, async (req: AuthedRequest, res) => {
    const parsed = changePasswordSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ message: 'New password must be at least 8 characters.' });
    }
    const user = await repo.getUserById(req.user!.id);
    if (!user) return res.status(404).json({ message: 'Account not found.' });
    const match = await verifyPassword(parsed.data.currentPassword, user.passwordHash);
    if (!match) {
      return res.status(400).json({ message: 'Current password is incorrect.' });
    }
    const passwordHash = await hashPassword(parsed.data.newPassword);
    await repo.updateUser(user.id, { passwordHash });
    res.json({ message: 'Password changed successfully.' });
  });

  const profileSchema = z.object({
    name: z.string().trim().min(2).max(80),
    phone: z.string().trim().max(30).optional().default(''),
  });
  app.patch('/api/auth/profile', requireAuth, async (req: AuthedRequest, res) => {
    const parsed = profileSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ message: 'Please provide a valid name and phone number.' });
    }
    const updated = await repo.updateUser(req.user!.id, {
      name: parsed.data.name,
      phone: parsed.data.phone,
    });
    if (!updated) return res.status(404).json({ message: 'Account not found.' });
    res.json({ user: toSafeUser(updated) });
  });

  // =========================================================================
  // USER & STAFF MANAGEMENT (RBAC)
  // =========================================================================
  app.get('/api/users', requireAuth, requireRoles(...FRONT_DESK_ROLES), async (req: AuthedRequest, res) => {
    const users = await repo.listUsers();
    // Receptionists only see housekeeping/staff assignment roster
    if (req.user!.role === UserRole.RECEPTIONIST) {
      const roster = users.filter((u) =>
        [UserRole.HOUSEKEEPING, UserRole.STAFF].includes(u.role)
      );
      return res.json({ users: roster.map(toSafeUser) });
    }
    res.json({ users: users.map(toSafeUser) });
  });

  const createUserSchema = z.object({
    name: z.string().trim().min(2).max(80),
    email: z.string().trim().email().max(120),
    password: z.string().min(8).max(72),
    role: z.nativeEnum(UserRole),
    phone: z.string().trim().max(30).optional().default(''),
    department: z.string().trim().max(60).optional().default('Operations'),
  });
  app.post('/api/users', requireAuth, requireRoles(...MANAGEMENT_ROLES), async (req: AuthedRequest, res) => {
    const parsed = createUserSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ message: 'Invalid team member fields.' });
    }
    // Only SUPER_ADMIN can create another SUPER_ADMIN
    if (parsed.data.role === UserRole.SUPER_ADMIN && req.user!.role !== UserRole.SUPER_ADMIN) {
      return res.status(403).json({ message: 'Only a Super Admin can create Super Admin accounts.' });
    }
    const existing = await repo.getUserByEmail(parsed.data.email);
    if (existing) {
      return res.status(409).json({ message: 'Email is already registered.' });
    }
    const passwordHash = await hashPassword(parsed.data.password);
    const created = await repo.createUser({
      name: parsed.data.name,
      email: parsed.data.email,
      passwordHash,
      role: parsed.data.role,
      phone: parsed.data.phone,
      department: parsed.data.department,
      isActive: true,
    });
    await repo.logActivity({
      actorName: req.user!.name,
      actorRole: req.user!.role,
      action: 'USER_CREATED',
      entityType: 'USER',
      entityRef: created.email,
      summary: `Created ${created.role.replace(/_/g, ' ')} account for ${created.name}.`,
    });
    res.status(201).json({ user: toSafeUser(created) });
  });

  const updateUserStatusSchema = z.object({
    isActive: z.boolean().optional(),
    role: z.nativeEnum(UserRole).optional(),
    department: z.string().trim().max(60).optional(),
  });
  app.patch('/api/users/:id', requireAuth, requireRoles(...MANAGEMENT_ROLES), async (req: AuthedRequest, res) => {
    const parsed = updateUserStatusSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ message: 'Invalid update payload.' });
    const target = await repo.getUserById(req.params.id);
    if (!target) return res.status(404).json({ message: 'User not found.' });
    if (target.id === req.user!.id && parsed.data.isActive === false) {
      return res.status(400).json({ message: 'You cannot deactivate your own account.' });
    }
    if (parsed.data.role === UserRole.SUPER_ADMIN && req.user!.role !== UserRole.SUPER_ADMIN) {
      return res.status(403).json({ message: 'Only a Super Admin can assign the Super Admin role.' });
    }
    const updated = await repo.updateUser(target.id, parsed.data);
    await repo.logActivity({
      actorName: req.user!.name,
      actorRole: req.user!.role,
      action: parsed.data.isActive === false ? 'USER_DEACTIVATED' : 'USER_UPDATED',
      entityType: 'USER',
      entityRef: target.email,
      summary: `Updated account status/role for ${target.name}.`,
    });
    res.json({ user: toSafeUser(updated!) });
  });

  // =========================================================================
  // DASHBOARD ANALYTICS (Role-tailored)
  // =========================================================================
  app.get('/api/dashboard', requireAuth, async (req: AuthedRequest, res) => {
    const todayStr = new Date().toISOString().slice(0, 10);
    const [rooms, bookings, payments, guests, tasks, activities] = await Promise.all([
      repo.listRooms(),
      repo.listBookings(),
      repo.listPayments(),
      repo.listGuests(),
      repo.listHousekeepingTasks(),
      repo.listActivities(12),
    ]);

    const role = req.user!.role;
    const totalRooms = rooms.length;
    const availableRooms = rooms.filter((r) => r.status === RoomStatus.AVAILABLE).length;
    const occupiedRooms = rooms.filter((r) => r.status === RoomStatus.OCCUPIED).length;
    const reservedRooms = rooms.filter((r) => r.status === RoomStatus.RESERVED).length;
    const cleaningRooms = rooms.filter((r) => r.status === RoomStatus.CLEANING).length;
    const maintenanceRooms = rooms.filter((r) => r.status === RoomStatus.MAINTENANCE).length;
    const occupancyRate = totalRooms ? Math.round((occupiedRooms / totalRooms) * 100) : 0;

    if (role === UserRole.GUEST) {
      const guestId = req.user!.guestId;
      const myBookings = bookings.filter((b) => b.guestId === guestId);
      const myPayments = payments.filter((p) => p.guestId === guestId);
      const upcoming = myBookings.filter((b) =>
        [BookingStatus.CONFIRMED, BookingStatus.CHECKED_IN].includes(b.status)
      );
      const totalSpent = myPayments
        .filter((p) => p.type !== PaymentType.REFUND && p.status === PaymentStatus.PAID)
        .reduce((sum, p) => sum + p.amount, 0);
      const balanceDue = upcoming.reduce((sum, b) => sum + Math.max(0, b.totalAmount - b.paidAmount), 0);

      return res.json({
        role,
        summary: {
          activeStays: upcoming.length,
          totalBookings: myBookings.length,
          totalSpent,
          balanceDue,
          availableSuites: availableRooms,
        },
        myBookings: upcoming.slice(0, 5).map((b) => ({
          ...b,
          room: rooms.find((r) => r.id === b.roomId) || null,
        })),
        featuredRooms: rooms.filter((r) => r.status === RoomStatus.AVAILABLE).slice(0, 3),
        recentPayments: myPayments.slice(0, 5),
      });
    }

    if (role === UserRole.HOUSEKEEPING || role === UserRole.STAFF) {
      const myTasks =
        role === UserRole.HOUSEKEEPING
          ? tasks.filter((t) => !t.assignedToUserId || t.assignedToUserId === req.user!.id)
          : tasks;
      return res.json({
        role,
        summary: {
          pendingTasks: myTasks.filter((t) => t.status === TaskStatus.PENDING).length,
          inProgressTasks: myTasks.filter((t) => t.status === TaskStatus.IN_PROGRESS).length,
          completedToday: myTasks.filter(
            (t) =>
              (t.status === TaskStatus.COMPLETED || t.status === TaskStatus.VERIFIED) &&
              t.scheduledDate === todayStr
          ).length,
          cleaningRooms,
          maintenanceRooms,
          availableRooms,
        },
        tasks: myTasks.slice(0, 8).map((t) => ({
          ...t,
          room: rooms.find((r) => r.id === t.roomId) || null,
        })),
        roomsNeedingAttention: rooms.filter(
          (r) => r.status === RoomStatus.CLEANING || r.status === RoomStatus.MAINTENANCE
        ),
        recentActivities: activities.filter(
          (a) => a.entityType === 'HOUSEKEEPING' || a.entityType === 'ROOM'
        ).slice(0, 6),
      });
    }

    // Admin, Manager, Receptionist
    const netRevenue = payments
      .filter((p) => p.status === PaymentStatus.PAID)
      .reduce((sum, p) => sum + (p.type === PaymentType.REFUND ? -p.amount : p.amount), 0);

    const activeBookings = bookings.filter((b) => b.status !== BookingStatus.CANCELLED);
    const pendingPayments = activeBookings.reduce(
      (sum, b) => sum + Math.max(0, Math.round((b.totalAmount - b.paidAmount) * 100) / 100),
      0
    );

    const todaysCheckIns = bookings.filter(
      (b) => b.checkInDate === todayStr && b.status !== BookingStatus.CANCELLED
    );
    const todaysCheckOuts = bookings.filter(
      (b) => b.checkOutDate === todayStr && b.status !== BookingStatus.CANCELLED
    );

    // Revenue analytics (last 6 months blended with live payments)
    const months = ['Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const historicalBase = [14800, 17200, 16100, 19400, 21800, 0];
    const currentMonthRev = Math.max(12000, Math.round(netRevenue));
    const revenueSeries = months.map((month, idx) => {
      const revenue = idx === 5 ? currentMonthRev : historicalBase[idx];
      const bookingsCount =
        idx === 5 ? bookings.length : [18, 22, 19, 25, 29][idx];
      const occupancy = idx === 5 ? Math.max(58, occupancyRate) : [64, 71, 68, 76, 82][idx];
      return { month, revenue, bookings: bookingsCount, occupancy };
    });

    // Room status breakdown
    const roomBreakdown = [
      { status: 'Available', value: availableRooms, color: '#1B5E4A' },
      { status: 'Occupied', value: occupiedRooms, color: '#0B192C' },
      { status: 'Reserved', value: reservedRooms, color: '#B68D40' },
      { status: 'Cleaning', value: cleaningRooms, color: '#4A6FA5' },
      { status: 'Maintenance', value: maintenanceRooms, color: '#9E3E3E' },
    ];

    // Booking source breakdown
    const sourceMap = new Map<string, number>();
    for (const b of activeBookings) {
      sourceMap.set(b.source, (sourceMap.get(b.source) || 0) + 1);
    }
    const bookingSources = Array.from(sourceMap.entries()).map(([source, count]) => ({
      source: source.replace('_', ' '),
      count,
    }));

    // Payment method totals
    const methodMap = new Map<string, number>();
    for (const p of payments) {
      if (p.status === PaymentStatus.PAID && p.type !== PaymentType.REFUND) {
        methodMap.set(p.method, (methodMap.get(p.method) || 0) + p.amount);
      }
    }
    const paymentByMethod = Array.from(methodMap.entries()).map(([method, total]) => ({
      method,
      total: Math.round(total),
    }));

    res.json({
      role,
      summary: {
        totalRevenue: Math.round(netRevenue),
        totalBookings: bookings.length,
        availableRooms,
        occupiedRooms,
        reservedRooms,
        cleaningRooms,
        maintenanceRooms,
        totalRooms,
        occupancyRate,
        todaysCheckIns: todaysCheckIns.length,
        todaysCheckOuts: todaysCheckOuts.length,
        pendingPayments: Math.round(pendingPayments),
        totalGuests: guests.length,
        pendingTasks: tasks.filter((t) => t.status === TaskStatus.PENDING || t.status === TaskStatus.IN_PROGRESS).length,
      },
      revenueSeries,
      roomBreakdown,
      bookingSources,
      paymentByMethod,
      todaysArrivals: todaysCheckIns.map((b) => ({
        ...b,
        guest: guests.find((g) => g.id === b.guestId) || null,
        room: rooms.find((r) => r.id === b.roomId) || null,
      })),
      todaysDepartures: todaysCheckOuts.map((b) => ({
        ...b,
        guest: guests.find((g) => g.id === b.guestId) || null,
        room: rooms.find((r) => r.id === b.roomId) || null,
      })),
      recentActivities: activities,
    });
  });

  // =========================================================================
  // ROOMS
  // =========================================================================
  app.get('/api/rooms', requireAuth, async (req, res) => {
    const statusParam = typeof req.query.status === 'string' ? req.query.status : undefined;
    const categoryParam = typeof req.query.category === 'string' ? req.query.category : undefined;
    const searchParam = typeof req.query.search === 'string' ? req.query.search : undefined;
    const status = Object.values(RoomStatus).includes(statusParam as RoomStatus)
      ? (statusParam as RoomStatus)
      : undefined;
    const rooms = await repo.listRooms({ status, category: categoryParam, search: searchParam });
    res.json({ rooms });
  });

  app.get('/api/rooms/availability', requireAuth, async (req, res) => {
    const checkIn = typeof req.query.checkIn === 'string' ? req.query.checkIn : '';
    const checkOut = typeof req.query.checkOut === 'string' ? req.query.checkOut : '';
    const guests = Math.max(1, Number(req.query.guests) || 1);
    if (!DATE_RE.test(checkIn) || !DATE_RE.test(checkOut) || computeNights(checkIn, checkOut) < 1) {
      return res.status(400).json({ message: 'Please provide valid check-in and check-out dates.' });
    }
    const available = await repo.searchAvailableRooms(checkIn, checkOut, guests);
    res.json({ rooms: available, nights: computeNights(checkIn, checkOut) });
  });

  const roomSchema = z.object({
    roomNumber: z.string().trim().min(1).max(16),
    title: z.string().trim().min(2).max(80),
    category: z.nativeEnum(RoomCategory),
    floor: z.coerce.number().int().min(1).max(99),
    pricePerNight: z.coerce.number().min(20).max(50000),
    capacity: z.coerce.number().int().min(1).max(12),
    sizeSqFt: z.coerce.number().int().min(120).max(10000).optional().default(450),
    bedType: z.string().trim().min(2).max(60).optional().default('King Bed'),
    status: z.nativeEnum(RoomStatus).optional().default(RoomStatus.AVAILABLE),
    amenities: z.array(z.string().trim().min(1).max(40)).max(15).optional().default([]),
    description: z.string().trim().max(500).optional().default(''),
    imageUrl: z.string().trim().max(500).optional().default(''),
    maintenanceNote: z.string().trim().max(300).optional().default(''),
  });

  app.post('/api/rooms', requireAuth, requireRoles(...MANAGEMENT_ROLES), async (req: AuthedRequest, res) => {
    const parsed = roomSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ message: 'Invalid room details. Check room number, price, and capacity.' });
    }
    const existing = await repo.getRoomByNumber(parsed.data.roomNumber);
    if (existing) {
      return res.status(409).json({ message: `Room ${parsed.data.roomNumber} already exists.` });
    }
    const room = await repo.createRoom({
      ...parsed.data,
      imageUrl:
        sanitizeUrl(parsed.data.imageUrl) ||
        '/src/assets/images/room_executive_king_1798373618516.jpg',
    });
    await repo.logActivity({
      actorName: req.user!.name,
      actorRole: req.user!.role,
      action: 'ROOM_CREATED',
      entityType: 'ROOM',
      entityRef: `Room ${room.roomNumber}`,
      summary: `Added ${room.title} (${room.category}) at $${room.pricePerNight}/night.`,
    });
    res.status(201).json({ room });
  });

  const roomPatchSchema = roomSchema.partial();
  app.patch('/api/rooms/:id', requireAuth, requireRoles(...OPERATIONS_ROLES), async (req: AuthedRequest, res) => {
    const room = await repo.getRoomById(req.params.id);
    if (!room) return res.status(404).json({ message: 'Room not found.' });

    // Housekeeping/Staff can only update status and maintenanceNote
    if ([UserRole.HOUSEKEEPING, UserRole.STAFF].includes(req.user!.role)) {
      const statusOnly = z
        .object({
          status: z.nativeEnum(RoomStatus).optional(),
          maintenanceNote: z.string().trim().max(300).optional(),
        })
        .safeParse(req.body);
      if (!statusOnly.success) {
        return res.status(403).json({ message: 'You may only update room cleaning or maintenance status.' });
      }
      const allowedStatuses = [RoomStatus.AVAILABLE, RoomStatus.CLEANING, RoomStatus.MAINTENANCE];
      if (statusOnly.data.status && !allowedStatuses.includes(statusOnly.data.status)) {
        return res.status(403).json({ message: 'You may only set status to Available, Cleaning, or Maintenance.' });
      }
      const updated = await repo.updateRoom(room.id, statusOnly.data);
      return res.json({ room: updated });
    }

    const parsed = roomPatchSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ message: 'Invalid room update values.' });
    const patch = { ...parsed.data };
    if (patch.imageUrl !== undefined) {
      patch.imageUrl = sanitizeUrl(patch.imageUrl) || room.imageUrl;
    }
    const updated = await repo.updateRoom(room.id, patch);
    await repo.logActivity({
      actorName: req.user!.name,
      actorRole: req.user!.role,
      action: 'ROOM_UPDATED',
      entityType: 'ROOM',
      entityRef: `Room ${room.roomNumber}`,
      summary: `Updated details/status for Room ${room.roomNumber}.`,
    });
    res.json({ room: updated });
  });

  app.delete('/api/rooms/:id', requireAuth, requireRoles(...MANAGEMENT_ROLES), async (req: AuthedRequest, res) => {
    const room = await repo.getRoomById(req.params.id);
    if (!room) return res.status(404).json({ message: 'Room not found.' });
    const active = (await repo.listBookings({ roomId: room.id })).some((b) =>
      [BookingStatus.CONFIRMED, BookingStatus.CHECKED_IN].includes(b.status)
    );
    if (active) {
      return res.status(409).json({
        message: 'Cannot delete a room with active or upcoming confirmed bookings.',
      });
    }
    await repo.deleteRoom(room.id);
    await repo.logActivity({
      actorName: req.user!.name,
      actorRole: req.user!.role,
      action: 'ROOM_DELETED',
      entityType: 'ROOM',
      entityRef: `Room ${room.roomNumber}`,
      summary: `Removed Room ${room.roomNumber} (${room.title}) from inventory.`,
    });
    res.json({ message: 'Room removed.' });
  });

  // =========================================================================
  // GUESTS
  // =========================================================================
  app.get('/api/guests', requireAuth, requireRoles(...FRONT_DESK_ROLES), async (req, res) => {
    const search = typeof req.query.search === 'string' ? req.query.search : undefined;
    const vipTier = typeof req.query.vipTier === 'string' ? req.query.vipTier : undefined;
    const [guests, bookings] = await Promise.all([
      repo.listGuests({ search, vipTier }),
      repo.listBookings(),
    ]);
    const enriched = guests.map((g) => {
      const history = bookings.filter((b) => b.guestId === g.id);
      const lifetimeSpend = history
        .filter((b) => b.status !== BookingStatus.CANCELLED)
        .reduce((sum, b) => sum + b.paidAmount, 0);
      return {
        ...g,
        bookingsCount: history.length,
        lifetimeSpend: Math.round(lifetimeSpend),
      };
    });
    res.json({ guests: enriched });
  });

  app.get('/api/guests/:id', requireAuth, async (req: AuthedRequest, res) => {
    const isGuestOwner = req.user!.role === UserRole.GUEST && req.user!.guestId === req.params.id;
    if (!FRONT_DESK_ROLES.includes(req.user!.role) && !isGuestOwner) {
      return res.status(403).json({ message: 'Access denied.' });
    }
    const guest = await repo.getGuestById(req.params.id);
    if (!guest) return res.status(404).json({ message: 'Guest not found.' });
    const [bookings, rooms, payments] = await Promise.all([
      repo.listBookings({ guestId: guest.id }),
      repo.listRooms(),
      repo.listPayments({ guestId: guest.id }),
    ]);
    res.json({
      guest,
      bookings: bookings.map((b) => ({
        ...b,
        room: rooms.find((r) => r.id === b.roomId) || null,
      })),
      payments,
    });
  });

  const guestSchema = z.object({
    fullName: z.string().trim().min(2).max(100),
    email: z.string().trim().email().max(120),
    phone: z.string().trim().min(5).max(30),
    nationality: z.string().trim().max(60).optional().default('United States'),
    idType: z.enum(['PASSPORT', 'NATIONAL_ID', 'DRIVERS_LICENSE']).optional().default('PASSPORT'),
    idNumber: z.string().trim().min(3).max(40),
    address: z.string().trim().max(200).optional().default(''),
    vipTier: z.enum(['STANDARD', 'SILVER', 'GOLD', 'PRIVATE_CIRCLE']).optional().default('STANDARD'),
    preferences: z.array(z.string().trim().max(60)).max(15).optional().default([]),
    notes: z.string().trim().max(400).optional().default(''),
  });

  app.post('/api/guests', requireAuth, requireRoles(...FRONT_DESK_ROLES), async (req: AuthedRequest, res) => {
    const parsed = guestSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ message: 'Invalid guest profile fields.' });
    }
    const existing = await repo.getGuestByEmail(parsed.data.email);
    if (existing) {
      return res.status(409).json({ message: 'A guest profile with this email already exists.' });
    }
    const guest = await repo.createGuest(parsed.data);
    await repo.logActivity({
      actorName: req.user!.name,
      actorRole: req.user!.role,
      action: 'GUEST_CREATED',
      entityType: 'GUEST',
      entityRef: guest.fullName,
      summary: `Added guest profile for ${guest.fullName}.`,
    });
    res.status(201).json({ guest });
  });

  app.patch('/api/guests/:id', requireAuth, requireRoles(...FRONT_DESK_ROLES), async (req: AuthedRequest, res) => {
    const parsed = guestSchema.partial().safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ message: 'Invalid guest update fields.' });
    const updated = await repo.updateGuest(req.params.id, parsed.data);
    if (!updated) return res.status(404).json({ message: 'Guest not found.' });
    res.json({ guest: updated });
  });

  // =========================================================================
  // BOOKINGS (Concurrency-safe overlap validation)
  // =========================================================================
  app.get('/api/bookings', requireAuth, async (req: AuthedRequest, res) => {
    const statusParam = typeof req.query.status === 'string' ? req.query.status : undefined;
    const status = Object.values(BookingStatus).includes(statusParam as BookingStatus)
      ? (statusParam as BookingStatus)
      : undefined;

    let guestFilter: string | undefined;
    if (req.user!.role === UserRole.GUEST) {
      guestFilter = req.user!.guestId;
      if (!guestFilter) return res.json({ bookings: [] });
    } else if (!FRONT_DESK_ROLES.includes(req.user!.role) && req.user!.role !== UserRole.STAFF) {
      return res.status(403).json({ message: 'You do not have permission to view reservations.' });
    }

    const [bookings, guests, rooms] = await Promise.all([
      repo.listBookings({ status, guestId: guestFilter }),
      repo.listGuests(),
      repo.listRooms(),
    ]);

    res.json({
      bookings: bookings.map((b) => ({
        ...b,
        guest: guests.find((g) => g.id === b.guestId) || null,
        room: rooms.find((r) => r.id === b.roomId) || null,
      })),
    });
  });

  const createBookingSchema = z.object({
    guestId: z.string().trim().min(1).optional(),
    roomId: z.string().trim().min(1),
    checkInDate: z.string().regex(DATE_RE),
    checkOutDate: z.string().regex(DATE_RE),
    guestsCount: z.coerce.number().int().min(1).max(12),
    discountPercent: z.coerce.number().min(0).max(50).optional().default(0),
    source: z.enum(['DIRECT', 'WALK_IN', 'CORPORATE', 'CONCIERGE']).optional().default('DIRECT'),
    specialRequests: z.string().trim().max(400).optional().default(''),
    advanceAmount: z.coerce.number().min(0).optional().default(0),
    advanceMethod: z.nativeEnum(PaymentMethod).optional().default(PaymentMethod.CASH),
  });

  app.post('/api/bookings', requireAuth, async (req: AuthedRequest, res) => {
    const isGuest = req.user!.role === UserRole.GUEST;
    if (!FRONT_DESK_ROLES.includes(req.user!.role) && !isGuest) {
      return res.status(403).json({ message: 'You do not have permission to create reservations.' });
    }
    const parsed = createBookingSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ message: 'Invalid reservation fields.' });
    }

    const data = parsed.data;
    const resolvedGuestId = isGuest ? req.user!.guestId : data.guestId;
    if (!resolvedGuestId) {
      return res.status(400).json({ message: 'A valid guest profile is required.' });
    }

    const nights = computeNights(data.checkInDate, data.checkOutDate);
    if (nights < 1) {
      return res.status(400).json({ message: 'Check-out date must be after check-in date.' });
    }

    const guest = await repo.getGuestById(resolvedGuestId);
    if (!guest) return res.status(404).json({ message: 'Guest not found.' });

    const room = await repo.getRoomById(data.roomId);
    if (!room) return res.status(404).json({ message: 'Room not found.' });
    if (room.status === RoomStatus.MAINTENANCE) {
      return res.status(409).json({ message: `Room ${room.roomNumber} is currently under maintenance.` });
    }
    if (data.guestsCount > room.capacity) {
      return res.status(400).json({
        message: `Room ${room.roomNumber} accommodates up to ${room.capacity} guests.`,
      });
    }

    // Per-room concurrency lock prevents race-condition double bookings
    const result = await repo.withRoomLock(room.id, async () => {
      const conflict = await repo.hasDateConflict(room.id, data.checkInDate, data.checkOutDate);
      if (conflict) {
        return { error: `Double-booking prevented: Room ${room.roomNumber} is already booked from ${conflict.checkInDate} to ${conflict.checkOutDate} (${conflict.referenceNumber}).` };
      }

      const discount = isGuest ? 0 : data.discountPercent;
      const pricing = calculateBookingPricing(room.pricePerNight, nights, discount, 12);

      const booking = await repo.createBooking({
        guestId: guest.id,
        roomId: room.id,
        checkInDate: data.checkInDate,
        checkOutDate: data.checkOutDate,
        nights,
        guestsCount: data.guestsCount,
        status: BookingStatus.CONFIRMED,
        pricePerNight: room.pricePerNight,
        ...pricing,
        paidAmount: 0,
        paymentStatus: 'UNPAID',
        source: isGuest ? 'DIRECT' : data.source,
        specialRequests: data.specialRequests,
        createdBy: req.user!.name,
      });

      // Record advance deposit only when submitted by front desk staff
      if (!isGuest && data.advanceAmount > 0 && data.advanceAmount <= pricing.totalAmount) {
        await repo.createPayment({
          bookingId: booking.id,
          guestId: guest.id,
          amount: data.advanceAmount,
          type: PaymentType.ADVANCE,
          method: data.advanceMethod,
          status: PaymentStatus.PAID,
          referenceCode: `ADV-${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
          notes: 'Advance deposit collected on booking confirmation',
          recordedBy: req.user!.name,
        });
        await repo.recomputeBookingPaymentTotals(booking.id);
      }

      // If arriving today and room currently available, mark reserved
      const todayStr = new Date().toISOString().slice(0, 10);
      if (data.checkInDate <= todayStr && room.status === RoomStatus.AVAILABLE) {
        await repo.updateRoom(room.id, { status: RoomStatus.RESERVED });
      }

      const fresh = (await repo.getBookingById(booking.id)) || booking;
      return { booking: fresh };
    });

    if ('error' in result) {
      return res.status(409).json({ message: result.error });
    }

    await repo.logActivity({
      actorName: req.user!.name,
      actorRole: req.user!.role,
      action: 'BOOKING_CREATED',
      entityType: 'BOOKING',
      entityRef: result.booking.referenceNumber,
      summary: `Booked Room ${room.roomNumber} for ${guest.fullName} (${data.checkInDate} to ${data.checkOutDate}).`,
    });

    res.status(201).json({ booking: { ...result.booking, guest, room } });
  });

  const patchBookingSchema = z.object({
    checkInDate: z.string().regex(DATE_RE).optional(),
    checkOutDate: z.string().regex(DATE_RE).optional(),
    guestsCount: z.coerce.number().int().min(1).max(12).optional(),
    discountPercent: z.coerce.number().min(0).max(50).optional(),
    specialRequests: z.string().trim().max(400).optional(),
  });

  app.patch('/api/bookings/:id', requireAuth, requireRoles(...FRONT_DESK_ROLES), async (req: AuthedRequest, res) => {
    const existing = await repo.getBookingById(req.params.id);
    if (!existing) return res.status(404).json({ message: 'Booking not found.' });
    if (existing.status === BookingStatus.CANCELLED || existing.status === BookingStatus.CHECKED_OUT) {
      return res.status(409).json({ message: 'Completed or cancelled bookings cannot be modified.' });
    }
    const parsed = patchBookingSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ message: 'Invalid booking changes.' });

    const newCheckIn = parsed.data.checkInDate || existing.checkInDate;
    const newCheckOut = parsed.data.checkOutDate || existing.checkOutDate;
    const nights = computeNights(newCheckIn, newCheckOut);
    if (nights < 1) {
      return res.status(400).json({ message: 'Check-out date must be after check-in date.' });
    }

    const result = await repo.withRoomLock(existing.roomId, async () => {
      const conflict = await repo.hasDateConflict(existing.roomId, newCheckIn, newCheckOut, existing.id);
      if (conflict) {
        return { error: `Date conflict with ${conflict.referenceNumber} (${conflict.checkInDate} to ${conflict.checkOutDate}).` };
      }
      const pricing = calculateBookingPricing(
        existing.pricePerNight,
        nights,
        parsed.data.discountPercent ?? existing.discountPercent,
        existing.taxRate
      );
      await repo.updateBooking(existing.id, {
        checkInDate: newCheckIn,
        checkOutDate: newCheckOut,
        nights,
        guestsCount: parsed.data.guestsCount ?? existing.guestsCount,
        specialRequests: parsed.data.specialRequests ?? existing.specialRequests,
        ...pricing,
      });
      const recomputed = await repo.recomputeBookingPaymentTotals(existing.id);
      return { booking: recomputed };
    });

    if ('error' in result) return res.status(409).json({ message: result.error });
    res.json({ booking: result.booking });
  });

  app.post('/api/bookings/:id/check-in', requireAuth, requireRoles(...FRONT_DESK_ROLES), async (req: AuthedRequest, res) => {
    const booking = await repo.getBookingById(req.params.id);
    if (!booking) return res.status(404).json({ message: 'Booking not found.' });
    if (booking.status !== BookingStatus.CONFIRMED) {
      return res.status(409).json({ message: 'Only confirmed bookings can be checked in.' });
    }
    const updated = await repo.updateBooking(booking.id, { status: BookingStatus.CHECKED_IN });
    await repo.updateRoom(booking.roomId, { status: RoomStatus.OCCUPIED });
    const room = await repo.getRoomById(booking.roomId);
    await repo.logActivity({
      actorName: req.user!.name,
      actorRole: req.user!.role,
      action: 'CHECK_IN',
      entityType: 'BOOKING',
      entityRef: booking.referenceNumber,
      summary: `Checked in ${booking.referenceNumber} to Room ${room?.roomNumber || ''}.`,
    });
    res.json({ booking: updated });
  });

  app.post('/api/bookings/:id/check-out', requireAuth, requireRoles(...FRONT_DESK_ROLES), async (req: AuthedRequest, res) => {
    const booking = await repo.getBookingById(req.params.id);
    if (!booking) return res.status(404).json({ message: 'Booking not found.' });
    if (booking.status !== BookingStatus.CHECKED_IN) {
      return res.status(409).json({ message: 'Only checked-in stays can be checked out.' });
    }
    const updated = await repo.updateBooking(booking.id, { status: BookingStatus.CHECKED_OUT });
    await repo.updateRoom(booking.roomId, { status: RoomStatus.CLEANING });

    // Automatically create a turnover housekeeping task
    const room = await repo.getRoomById(booking.roomId);
    const todayStr = new Date().toISOString().slice(0, 10);
    await repo.createHousekeepingTask({
      roomId: booking.roomId,
      assignedToName: 'Unassigned',
      title: `Checkout turnover for Room ${room?.roomNumber || ''}`,
      category: TaskCategory.TURNOVER,
      priority: TaskPriority.HIGH,
      scheduledDate: todayStr,
      scheduledTime: '12:00',
      checklist: [
        { id: 'c1', label: 'Strip & replace linens and duvets', done: false },
        { id: 'c2', label: 'Sanitize bathroom & marble vanity', done: false },
        { id: 'c3', label: 'Restock espresso bar & bath amenities', done: false },
        { id: 'c4', label: 'Vacuum floors & final inspection', done: false },
      ],
      notes: `Generated automatically on checkout of ${booking.referenceNumber}.`,
    });

    await repo.logActivity({
      actorName: req.user!.name,
      actorRole: req.user!.role,
      action: 'CHECK_OUT',
      entityType: 'BOOKING',
      entityRef: booking.referenceNumber,
      summary: `Checked out ${booking.referenceNumber}; Room ${room?.roomNumber || ''} queued for housekeeping.`,
    });
    res.json({ booking: updated });
  });

  app.post('/api/bookings/:id/cancel', requireAuth, async (req: AuthedRequest, res) => {
    const booking = await repo.getBookingById(req.params.id);
    if (!booking) return res.status(404).json({ message: 'Booking not found.' });
    const isOwner = req.user!.role === UserRole.GUEST && req.user!.guestId === booking.guestId;
    if (!FRONT_DESK_ROLES.includes(req.user!.role) && !isOwner) {
      return res.status(403).json({ message: 'You cannot cancel this booking.' });
    }
    if (booking.status === BookingStatus.CHECKED_OUT || booking.status === BookingStatus.CANCELLED) {
      return res.status(409).json({ message: 'Booking cannot be cancelled in its current state.' });
    }
    const updated = await repo.updateBooking(booking.id, { status: BookingStatus.CANCELLED });
    const room = await repo.getRoomById(booking.roomId);
    if (room && (room.status === RoomStatus.RESERVED || room.status === RoomStatus.OCCUPIED)) {
      await repo.updateRoom(room.id, { status: RoomStatus.AVAILABLE });
    }
    await repo.logActivity({
      actorName: req.user!.name,
      actorRole: req.user!.role,
      action: 'BOOKING_CANCELLED',
      entityType: 'BOOKING',
      entityRef: booking.referenceNumber,
      summary: `Cancelled reservation ${booking.referenceNumber}.`,
    });
    res.json({ booking: updated });
  });

  app.get('/api/bookings/:id/invoice', requireAuth, async (req: AuthedRequest, res) => {
    const booking = await repo.getBookingById(req.params.id);
    if (!booking) return res.status(404).json({ message: 'Booking not found.' });
    const isOwner = req.user!.role === UserRole.GUEST && req.user!.guestId === booking.guestId;
    if (!FRONT_DESK_ROLES.includes(req.user!.role) && !isOwner) {
      return res.status(403).json({ message: 'Access denied.' });
    }
    const [guest, room, payments] = await Promise.all([
      repo.getGuestById(booking.guestId),
      repo.getRoomById(booking.roomId),
      repo.listPayments({ bookingId: booking.id }),
    ]);
    res.json({
      invoice: {
        invoiceNumber: `INV-${booking.referenceNumber}`,
        issuedAt: new Date().toISOString(),
        hotel: {
          name: 'StayScape Grand Hotel & Residences',
          address: '400 Belvedere Avenue, San Francisco, CA 94108',
          email: 'concierge@stayscape.hotel',
          phone: '+1 (415) 555-0100',
          taxId: 'TIN-29AAACS8421B1Z4',
        },
        booking,
        guest,
        room,
        payments,
        balanceDue: Math.max(0, Math.round((booking.totalAmount - booking.paidAmount) * 100) / 100),
      },
    });
  });

  // =========================================================================
  // PAYMENTS, REFUNDS & RAZORPAY TEST MODE + VERIFIED WEBHOOKS
  // =========================================================================
  app.get('/api/payments', requireAuth, async (req: AuthedRequest, res) => {
    const methodParam = typeof req.query.method === 'string' ? req.query.method : undefined;
    const method = Object.values(PaymentMethod).includes(methodParam as PaymentMethod)
      ? (methodParam as PaymentMethod)
      : undefined;

    let guestFilter: string | undefined;
    if (req.user!.role === UserRole.GUEST) {
      guestFilter = req.user!.guestId;
      if (!guestFilter) return res.json({ payments: [] });
    } else if (!FRONT_DESK_ROLES.includes(req.user!.role)) {
      return res.status(403).json({ message: 'You do not have permission to view billing records.' });
    }

    const [payments, bookings, guests] = await Promise.all([
      repo.listPayments({ guestId: guestFilter, method }),
      repo.listBookings(),
      repo.listGuests(),
    ]);

    res.json({
      payments: payments.map((p) => ({
        ...p,
        booking: bookings.find((b) => b.id === p.bookingId) || null,
        guest: guests.find((g) => g.id === p.guestId) || null,
      })),
    });
  });

  const recordPaymentSchema = z.object({
    bookingId: z.string().trim().min(1),
    amount: z.coerce.number().positive().max(250000),
    type: z.enum([PaymentType.PAYMENT, PaymentType.ADVANCE]).optional().default(PaymentType.PAYMENT),
    method: z.enum([PaymentMethod.CASH, PaymentMethod.UPI, PaymentMethod.CARD]),
    referenceCode: z.string().trim().max(80).optional(),
    cardLast4: z.string().regex(/^\d{4}$/).optional(),
    cardBrand: z.string().trim().max(20).optional(),
    upiHandle: z.string().trim().max(80).optional(),
    notes: z.string().trim().max(300).optional().default(''),
  });

  app.post('/api/payments', requireAuth, requireRoles(...FRONT_DESK_ROLES), async (req: AuthedRequest, res) => {
    const parsed = recordPaymentSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ message: 'Invalid payment record. Never submit full card numbers or CVV.' });
    }
    const booking = await repo.getBookingById(parsed.data.bookingId);
    if (!booking) return res.status(404).json({ message: 'Booking not found.' });

    const payment = await repo.createPayment({
      bookingId: booking.id,
      guestId: booking.guestId,
      amount: Math.round(parsed.data.amount * 100) / 100,
      type: parsed.data.type,
      method: parsed.data.method,
      status: PaymentStatus.PAID,
      referenceCode:
        parsed.data.referenceCode?.trim() ||
        `${parsed.data.method}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
      cardLast4: parsed.data.method === PaymentMethod.CARD ? parsed.data.cardLast4 : undefined,
      cardBrand: parsed.data.method === PaymentMethod.CARD ? parsed.data.cardBrand : undefined,
      upiHandle: parsed.data.method === PaymentMethod.UPI ? parsed.data.upiHandle : undefined,
      notes: parsed.data.notes,
      recordedBy: req.user!.name,
    });

    const updatedBooking = await repo.recomputeBookingPaymentTotals(booking.id);
    await repo.logActivity({
      actorName: req.user!.name,
      actorRole: req.user!.role,
      action: 'PAYMENT_RECORDED',
      entityType: 'PAYMENT',
      entityRef: payment.receiptNumber,
      summary: `Recorded ${payment.method} payment of $${payment.amount} for ${booking.referenceNumber}.`,
    });
    res.status(201).json({ payment, booking: updatedBooking });
  });

  const refundSchema = z.object({
    bookingId: z.string().trim().min(1),
    amount: z.coerce.number().positive().max(250000),
    method: z.nativeEnum(PaymentMethod).optional().default(PaymentMethod.CARD),
    notes: z.string().trim().min(2).max(300),
  });
  app.post('/api/payments/refund', requireAuth, requireRoles(...MANAGEMENT_ROLES), async (req: AuthedRequest, res) => {
    const parsed = refundSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ message: 'Valid refund amount and reason are required.' });
    const booking = await repo.getBookingById(parsed.data.bookingId);
    if (!booking) return res.status(404).json({ message: 'Booking not found.' });
    if (parsed.data.amount > booking.paidAmount) {
      return res.status(400).json({
        message: `Refund cannot exceed net paid amount ($${booking.paidAmount}).`,
      });
    }
    const payment = await repo.createPayment({
      bookingId: booking.id,
      guestId: booking.guestId,
      amount: Math.round(parsed.data.amount * 100) / 100,
      type: PaymentType.REFUND,
      method: parsed.data.method,
      status: PaymentStatus.REFUNDED,
      referenceCode: `RFD-${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
      notes: parsed.data.notes,
      recordedBy: req.user!.name,
    });
    const updatedBooking = await repo.recomputeBookingPaymentTotals(booking.id);
    await repo.logActivity({
      actorName: req.user!.name,
      actorRole: req.user!.role,
      action: 'REFUND_ISSUED',
      entityType: 'PAYMENT',
      entityRef: payment.receiptNumber,
      summary: `Issued refund of $${payment.amount} for ${booking.referenceNumber}.`,
    });
    res.status(201).json({ payment, booking: updatedBooking });
  });

  // Razorpay Test Mode: Order creation
  const rzpOrderSchema = z.object({
    bookingId: z.string().trim().min(1),
    amount: z.coerce.number().positive().max(250000),
  });
  app.post('/api/payments/razorpay/order', requireAuth, async (req: AuthedRequest, res) => {
    const parsed = rzpOrderSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ message: 'Valid booking and amount required.' });
    const booking = await repo.getBookingById(parsed.data.bookingId);
    if (!booking) return res.status(404).json({ message: 'Booking not found.' });
    const isOwner = req.user!.role === UserRole.GUEST && req.user!.guestId === booking.guestId;
    if (!FRONT_DESK_ROLES.includes(req.user!.role) && !isOwner) {
      return res.status(403).json({ message: 'Access denied.' });
    }
    const amountPaise = Math.round(parsed.data.amount * 100);
    const orderId = `order_${crypto.randomBytes(6).toString('hex')}`;
    const simulatedPaymentId = `pay_${crypto.randomBytes(6).toString('hex')}`;
    const signature = createHmacSignature(`${orderId}|${simulatedPaymentId}`, getRazorpayKeySecret());

    res.json({
      order: {
        orderId,
        amount: Math.round(parsed.data.amount * 100) / 100,
        amountSubunits: amountPaise,
        currency: 'USD',
        keyId: getRazorpayKeyId(),
        bookingRef: booking.referenceNumber,
        mode: isLiveRazorpayConfigured() ? 'test_mode' : 'sandbox_simulation',
        // Provided only in sandbox simulation mode so the test checkout can execute end-to-end HMAC verification
        ...(isLiveRazorpayConfigured()
          ? {}
          : { sandboxPaymentId: simulatedPaymentId, sandboxSignature: signature }),
      },
    });
  });

  // Razorpay Test Mode: Server-side HMAC-SHA256 payment signature verification
  const rzpVerifySchema = z.object({
    bookingId: z.string().trim().min(1),
    amount: z.coerce.number().positive(),
    razorpay_order_id: z.string().trim().min(4),
    razorpay_payment_id: z.string().trim().min(4),
    razorpay_signature: z.string().trim().min(16),
  });
  app.post('/api/payments/razorpay/verify', requireAuth, async (req: AuthedRequest, res) => {
    const parsed = rzpVerifySchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ message: 'Incomplete Razorpay verification payload.' });

    const booking = await repo.getBookingById(parsed.data.bookingId);
    if (!booking) return res.status(404).json({ message: 'Booking not found.' });
    const isOwner = req.user!.role === UserRole.GUEST && req.user!.guestId === booking.guestId;
    if (!FRONT_DESK_ROLES.includes(req.user!.role) && !isOwner) {
      return res.status(403).json({ message: 'Access denied.' });
    }

    const expected = createHmacSignature(
      `${parsed.data.razorpay_order_id}|${parsed.data.razorpay_payment_id}`,
      getRazorpayKeySecret()
    );
    if (!safeCompareHex(expected, parsed.data.razorpay_signature)) {
      return res.status(400).json({ message: 'Razorpay payment signature verification failed.' });
    }

    // Idempotency guard
    const duplicate = await repo.findPaymentByRazorpayPaymentId(parsed.data.razorpay_payment_id);
    if (duplicate) {
      return res.json({ payment: duplicate, booking, verified: true, duplicate: true });
    }

    const payment = await repo.createPayment({
      bookingId: booking.id,
      guestId: booking.guestId,
      amount: Math.round(parsed.data.amount * 100) / 100,
      type:
        parsed.data.amount < booking.totalAmount - booking.paidAmount
          ? PaymentType.ADVANCE
          : PaymentType.PAYMENT,
      method: PaymentMethod.RAZORPAY,
      status: PaymentStatus.PAID,
      referenceCode: parsed.data.razorpay_payment_id,
      razorpayOrderId: parsed.data.razorpay_order_id,
      razorpayPaymentId: parsed.data.razorpay_payment_id,
      razorpaySignatureVerified: true,
      notes: 'Server-side HMAC-SHA256 verified Razorpay test checkout',
      recordedBy: req.user!.name,
    });

    const updatedBooking = await repo.recomputeBookingPaymentTotals(booking.id);
    await repo.logActivity({
      actorName: req.user!.name,
      actorRole: req.user!.role,
      action: 'RAZORPAY_VERIFIED',
      entityType: 'PAYMENT',
      entityRef: payment.receiptNumber,
      summary: `Verified Razorpay test payment of $${payment.amount} for ${booking.referenceNumber}.`,
    });
    res.json({ payment, booking: updatedBooking, verified: true });
  });

  // Razorpay Verified Webhook Endpoint
  app.post('/api/payments/razorpay/webhook', async (req: RawBodyRequest, res) => {
    const signature = req.headers['x-razorpay-signature'];
    if (typeof signature !== 'string' || !req.rawBody) {
      return res.status(400).json({ message: 'Missing webhook signature.' });
    }
    const expected = createHmacSignature(req.rawBody.toString('utf8'), getRazorpayWebhookSecret());
    if (!safeCompareHex(expected, signature)) {
      return res.status(401).json({ message: 'Invalid webhook signature.' });
    }
    const event = req.body?.event;
    if (event === 'payment.captured') {
      const entity = req.body?.payload?.payment?.entity;
      const bookingId = entity?.notes?.bookingId;
      const paymentId = entity?.id;
      const orderId = entity?.order_id;
      const amount = Number(entity?.amount || 0) / 100;
      if (bookingId && paymentId && amount > 0) {
        const exists = await repo.findPaymentByRazorpayPaymentId(paymentId);
        if (!exists) {
          const booking = await repo.getBookingById(bookingId);
          if (booking) {
            await repo.createPayment({
              bookingId: booking.id,
              guestId: booking.guestId,
              amount,
              type: PaymentType.PAYMENT,
              method: PaymentMethod.RAZORPAY,
              status: PaymentStatus.PAID,
              referenceCode: paymentId,
              razorpayOrderId: orderId,
              razorpayPaymentId: paymentId,
              razorpaySignatureVerified: true,
              notes: 'Captured via verified Razorpay webhook',
              recordedBy: 'Razorpay Webhook',
            });
            await repo.recomputeBookingPaymentTotals(booking.id);
          }
        }
      }
    }
    res.json({ received: true });
  });

  // =========================================================================
  // HOUSEKEEPING MANAGEMENT
  // =========================================================================
  app.get('/api/housekeeping', requireAuth, requireRoles(...OPERATIONS_ROLES), async (req: AuthedRequest, res) => {
    const statusParam = typeof req.query.status === 'string' ? req.query.status : undefined;
    const status = Object.values(TaskStatus).includes(statusParam as TaskStatus)
      ? (statusParam as TaskStatus)
      : undefined;
    const [tasks, rooms, users] = await Promise.all([
      repo.listHousekeepingTasks({ status }),
      repo.listRooms(),
      repo.listUsers(),
    ]);
    const assignableStaff = users
      .filter((u) => u.isActive && [UserRole.HOUSEKEEPING, UserRole.STAFF].includes(u.role))
      .map(toSafeUser);

    res.json({
      tasks: tasks.map((t) => ({
        ...t,
        room: rooms.find((r) => r.id === t.roomId) || null,
      })),
      assignableStaff,
    });
  });

  const createTaskSchema = z.object({
    roomId: z.string().trim().min(1),
    assignedToUserId: z.string().trim().optional(),
    title: z.string().trim().min(3).max(120),
    category: z.nativeEnum(TaskCategory),
    priority: z.nativeEnum(TaskPriority).optional().default(TaskPriority.NORMAL),
    scheduledDate: z.string().regex(DATE_RE),
    scheduledTime: z.string().trim().min(4).max(10).optional().default('10:00'),
    notes: z.string().trim().max(300).optional().default(''),
    checklist: z.array(z.string().trim().min(2).max(120)).max(12).optional(),
  });

  app.post('/api/housekeeping', requireAuth, requireRoles(...FRONT_DESK_ROLES), async (req: AuthedRequest, res) => {
    const parsed = createTaskSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ message: 'Invalid housekeeping task details.' });
    const room = await repo.getRoomById(parsed.data.roomId);
    if (!room) return res.status(404).json({ message: 'Room not found.' });

    let assignedToName = 'Unassigned';
    let assignedToUserId: string | undefined;
    if (parsed.data.assignedToUserId) {
      const staff = await repo.getUserById(parsed.data.assignedToUserId);
      if (staff) {
        assignedToUserId = staff.id;
        assignedToName = staff.name;
      }
    }

    const defaultLabels =
      parsed.data.checklist && parsed.data.checklist.length > 0
        ? parsed.data.checklist
        : [
            'Replace linens & fluff pillows',
            'Sanitize bathroom & glass surfaces',
            'Restock towels & mini bar',
            'Vacuum floors & dust furniture',
          ];

    const task = await repo.createHousekeepingTask({
      roomId: room.id,
      assignedToUserId,
      assignedToName,
      title: parsed.data.title,
      category: parsed.data.category,
      priority: parsed.data.priority,
      scheduledDate: parsed.data.scheduledDate,
      scheduledTime: parsed.data.scheduledTime,
      notes: parsed.data.notes,
      checklist: defaultLabels.map((label, idx) => ({
        id: `c-${idx + 1}`,
        label,
        done: false,
      })),
    });

    if (parsed.data.category === TaskCategory.MAINTENANCE) {
      await repo.updateRoom(room.id, { status: RoomStatus.MAINTENANCE, maintenanceNote: parsed.data.title });
    } else if (room.status === RoomStatus.AVAILABLE && parsed.data.category === TaskCategory.DEEP_CLEAN) {
      await repo.updateRoom(room.id, { status: RoomStatus.CLEANING });
    }

    await repo.logActivity({
      actorName: req.user!.name,
      actorRole: req.user!.role,
      action: 'TASK_ASSIGNED',
      entityType: 'HOUSEKEEPING',
      entityRef: `Room ${room.roomNumber}`,
      summary: `Assigned "${task.title}" to ${assignedToName}.`,
    });

    res.status(201).json({ task: { ...task, room } });
  });

  const patchTaskSchema = z.object({
    status: z.nativeEnum(TaskStatus).optional(),
    assignedToUserId: z.string().trim().optional(),
    checklist: z
      .array(
        z.object({
          id: z.string(),
          label: z.string(),
          done: z.boolean(),
        })
      )
      .optional(),
    notes: z.string().trim().max(300).optional(),
    priority: z.nativeEnum(TaskPriority).optional(),
  });

  app.patch('/api/housekeeping/:id', requireAuth, requireRoles(...OPERATIONS_ROLES), async (req: AuthedRequest, res) => {
    const task = await repo.getHousekeepingTaskById(req.params.id);
    if (!task) return res.status(404).json({ message: 'Task not found.' });
    const parsed = patchTaskSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ message: 'Invalid task update.' });

    const patch: Record<string, any> = { ...parsed.data };
    if (parsed.data.assignedToUserId !== undefined) {
      if (!FRONT_DESK_ROLES.includes(req.user!.role)) {
        return res.status(403).json({ message: 'Only managers or front desk can reassign tasks.' });
      }
      const staff = parsed.data.assignedToUserId
        ? await repo.getUserById(parsed.data.assignedToUserId)
        : null;
      patch.assignedToUserId = staff?.id;
      patch.assignedToName = staff?.name || 'Unassigned';
    }

    if (
      parsed.data.status === TaskStatus.COMPLETED ||
      parsed.data.status === TaskStatus.VERIFIED
    ) {
      patch.completedAt = new Date().toISOString();
    }

    const updated = await repo.updateHousekeepingTask(task.id, patch);

    // Sync room availability when turnover/cleaning/maintenance is verified or completed
    const room = await repo.getRoomById(task.roomId);
    if (
      room &&
      (parsed.data.status === TaskStatus.VERIFIED || parsed.data.status === TaskStatus.COMPLETED) &&
      (room.status === RoomStatus.CLEANING ||
        (task.category === TaskCategory.MAINTENANCE && room.status === RoomStatus.MAINTENANCE))
    ) {
      if (parsed.data.status === TaskStatus.VERIFIED || HK_ROLES.includes(req.user!.role)) {
        await repo.updateRoom(room.id, { status: RoomStatus.AVAILABLE, maintenanceNote: '' });
      }
    }

    if (parsed.data.status && parsed.data.status !== task.status) {
      await repo.logActivity({
        actorName: req.user!.name,
        actorRole: req.user!.role,
        action: `TASK_${parsed.data.status}`,
        entityType: 'HOUSEKEEPING',
        entityRef: `Room ${room?.roomNumber || ''}`,
        summary: `Marked "${task.title}" as ${parsed.data.status.replace('_', ' ').toLowerCase()}.`,
      });
    }

    res.json({ task: { ...updated, room } });
  });

  app.delete('/api/housekeeping/:id', requireAuth, requireRoles(...MANAGEMENT_ROLES), async (req, res) => {
    const ok = await repo.deleteHousekeepingTask(req.params.id);
    if (!ok) return res.status(404).json({ message: 'Task not found.' });
    res.json({ message: 'Task deleted.' });
  });

  // =========================================================================
  // ACTIVITY FEED
  // =========================================================================
  app.get('/api/activities', requireAuth, requireRoles(...OPERATIONS_ROLES), async (_req, res) => {
    const activities = await repo.listActivities(30);
    res.json({ activities });
  });

  // Catch-all for unknown /api routes
  app.all('/api/*', (_req, res) => {
    res.status(404).json({ message: 'API endpoint not found.' });
  });

  // =========================================================================
  // FRONTEND SERVING (Vite dev middleware or built dist/)
  // =========================================================================
  const isProd = process.env.NODE_ENV === 'production';
  const distDir = path.resolve(process.cwd(), 'dist');

  if (!isProd || !fs.existsSync(distDir)) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const PORT = Number(process.env.PORT) || 3000;
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[StayScape] Server running on http://localhost:${PORT} (storage: ${repo.mode})`);
  });
}

startServer().catch((err) => {
  console.error('[StayScape] Fatal startup error:', err);
  process.exit(1);
});
