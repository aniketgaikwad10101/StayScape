import mongoose, { Schema } from 'mongoose';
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
} from './types.js';

const userSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    role: { type: String, enum: Object.values(UserRole), default: UserRole.GUEST },
    phone: { type: String, default: '' },
    department: { type: String, default: 'Guest Services' },
    isActive: { type: Boolean, default: true },
    guestId: { type: String },
    resetTokenHash: { type: String },
    resetTokenExpiresAt: { type: Date },
    lastLoginAt: { type: Date },
  },
  { timestamps: true }
);

const roomSchema = new Schema(
  {
    roomNumber: { type: String, required: true, unique: true, trim: true },
    title: { type: String, required: true, trim: true },
    category: { type: String, enum: Object.values(RoomCategory), required: true },
    floor: { type: Number, required: true },
    pricePerNight: { type: Number, required: true, min: 0 },
    capacity: { type: Number, required: true, min: 1 },
    sizeSqFt: { type: Number, default: 420 },
    bedType: { type: String, default: 'King Bed' },
    status: { type: String, enum: Object.values(RoomStatus), default: RoomStatus.AVAILABLE },
    amenities: [{ type: String }],
    description: { type: String, default: '' },
    imageUrl: { type: String, default: '' },
    maintenanceNote: { type: String, default: '' },
  },
  { timestamps: true }
);

const guestSchema = new Schema(
  {
    userId: { type: String },
    fullName: { type: String, required: true, trim: true },
    email: { type: String, required: true, lowercase: true, trim: true },
    phone: { type: String, required: true, trim: true },
    nationality: { type: String, default: 'United States' },
    idType: {
      type: String,
      enum: ['PASSPORT', 'NATIONAL_ID', 'DRIVERS_LICENSE'],
      default: 'PASSPORT',
    },
    idNumber: { type: String, required: true, trim: true },
    address: { type: String, default: '' },
    vipTier: {
      type: String,
      enum: ['STANDARD', 'SILVER', 'GOLD', 'PRIVATE_CIRCLE'],
      default: 'STANDARD',
    },
    preferences: [{ type: String }],
    notes: { type: String, default: '' },
  },
  { timestamps: true }
);

const bookingSchema = new Schema(
  {
    referenceNumber: { type: String, required: true, unique: true },
    guestId: { type: String, required: true, index: true },
    roomId: { type: String, required: true, index: true },
    checkInDate: { type: String, required: true },
    checkOutDate: { type: String, required: true },
    nights: { type: Number, required: true },
    guestsCount: { type: Number, required: true, min: 1 },
    status: { type: String, enum: Object.values(BookingStatus), default: BookingStatus.CONFIRMED },
    pricePerNight: { type: Number, required: true },
    baseAmount: { type: Number, required: true },
    discountPercent: { type: Number, default: 0 },
    discountAmount: { type: Number, default: 0 },
    taxRate: { type: Number, default: 12 },
    taxAmount: { type: Number, required: true },
    totalAmount: { type: Number, required: true },
    paidAmount: { type: Number, default: 0 },
    paymentStatus: {
      type: String,
      enum: ['UNPAID', 'PARTIAL', 'PAID', 'REFUNDED'],
      default: 'UNPAID',
    },
    source: {
      type: String,
      enum: ['DIRECT', 'WALK_IN', 'CORPORATE', 'CONCIERGE'],
      default: 'DIRECT',
    },
    specialRequests: { type: String, default: '' },
    createdBy: { type: String, required: true },
  },
  { timestamps: true }
);

bookingSchema.index({ roomId: 1, checkInDate: 1, checkOutDate: 1, status: 1 });

const paymentSchema = new Schema(
  {
    receiptNumber: { type: String, required: true, unique: true },
    bookingId: { type: String, required: true, index: true },
    guestId: { type: String, required: true, index: true },
    amount: { type: Number, required: true, min: 0 },
    type: { type: String, enum: Object.values(PaymentType), default: PaymentType.PAYMENT },
    method: { type: String, enum: Object.values(PaymentMethod), required: true },
    status: { type: String, enum: Object.values(PaymentStatus), default: PaymentStatus.PAID },
    referenceCode: { type: String, required: true },
    cardLast4: { type: String },
    cardBrand: { type: String },
    upiHandle: { type: String },
    razorpayOrderId: { type: String },
    razorpayPaymentId: { type: String },
    razorpaySignatureVerified: { type: Boolean, default: false },
    notes: { type: String, default: '' },
    recordedBy: { type: String, required: true },
  },
  { timestamps: true }
);

const housekeepingTaskSchema = new Schema(
  {
    roomId: { type: String, required: true, index: true },
    assignedToUserId: { type: String },
    assignedToName: { type: String, default: 'Unassigned' },
    title: { type: String, required: true },
    category: { type: String, enum: Object.values(TaskCategory), default: TaskCategory.DAILY_CLEAN },
    priority: { type: String, enum: Object.values(TaskPriority), default: TaskPriority.NORMAL },
    status: { type: String, enum: Object.values(TaskStatus), default: TaskStatus.PENDING },
    scheduledDate: { type: String, required: true },
    scheduledTime: { type: String, default: '10:00' },
    checklist: [
      {
        id: { type: String, required: true },
        label: { type: String, required: true },
        done: { type: Boolean, default: false },
      },
    ],
    notes: { type: String, default: '' },
    completedAt: { type: Date },
  },
  { timestamps: true }
);

const activityLogSchema = new Schema(
  {
    actorName: { type: String, required: true },
    actorRole: { type: String, enum: Object.values(UserRole), required: true },
    action: { type: String, required: true },
    entityType: {
      type: String,
      enum: ['AUTH', 'ROOM', 'BOOKING', 'GUEST', 'PAYMENT', 'HOUSEKEEPING', 'USER'],
      required: true,
    },
    entityRef: { type: String, required: true },
    summary: { type: String, required: true },
  },
  { timestamps: true }
);

export const UserModel = mongoose.models.User || mongoose.model('User', userSchema);
export const RoomModel = mongoose.models.Room || mongoose.model('Room', roomSchema);
export const GuestModel = mongoose.models.Guest || mongoose.model('Guest', guestSchema);
export const BookingModel = mongoose.models.Booking || mongoose.model('Booking', bookingSchema);
export const PaymentModel = mongoose.models.Payment || mongoose.model('Payment', paymentSchema);
export const HousekeepingTaskModel =
  mongoose.models.HousekeepingTask || mongoose.model('HousekeepingTask', housekeepingTaskSchema);
export const ActivityLogModel =
  mongoose.models.ActivityLog || mongoose.model('ActivityLog', activityLogSchema);
