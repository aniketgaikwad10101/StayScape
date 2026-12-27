export enum UserRole {
  SUPER_ADMIN = 'SUPER_ADMIN',
  HOTEL_MANAGER = 'HOTEL_MANAGER',
  RECEPTIONIST = 'RECEPTIONIST',
  HOUSEKEEPING = 'HOUSEKEEPING',
  STAFF = 'STAFF',
  GUEST = 'GUEST',
}

export enum RoomStatus {
  AVAILABLE = 'AVAILABLE',
  RESERVED = 'RESERVED',
  OCCUPIED = 'OCCUPIED',
  CLEANING = 'CLEANING',
  MAINTENANCE = 'MAINTENANCE',
}

export enum RoomCategory {
  DELUXE_TWIN = 'Deluxe Twin',
  EXECUTIVE_KING = 'Executive King',
  GARDEN_SUITE = 'Garden Terrace Suite',
  PRESIDENTIAL_SUITE = 'Presidential Suite',
  PENTHOUSE_LOFT = 'Penthouse Sky Loft',
}

export enum BookingStatus {
  CONFIRMED = 'CONFIRMED',
  CHECKED_IN = 'CHECKED_IN',
  CHECKED_OUT = 'CHECKED_OUT',
  CANCELLED = 'CANCELLED',
}

export enum PaymentMethod {
  CASH = 'CASH',
  UPI = 'UPI',
  CARD = 'CARD',
  RAZORPAY = 'RAZORPAY',
}

export enum PaymentType {
  PAYMENT = 'PAYMENT',
  ADVANCE = 'ADVANCE',
  REFUND = 'REFUND',
}

export enum PaymentStatus {
  PAID = 'PAID',
  PENDING = 'PENDING',
  FAILED = 'FAILED',
  REFUNDED = 'REFUNDED',
}

export enum TaskCategory {
  DAILY_CLEAN = 'DAILY_CLEAN',
  DEEP_CLEAN = 'DEEP_CLEAN',
  TURNOVER = 'TURNOVER',
  INSPECTION = 'INSPECTION',
  MAINTENANCE = 'MAINTENANCE',
}

export enum TaskPriority {
  LOW = 'LOW',
  NORMAL = 'NORMAL',
  HIGH = 'HIGH',
  URGENT = 'URGENT',
}

export enum TaskStatus {
  PENDING = 'PENDING',
  IN_PROGRESS = 'IN_PROGRESS',
  COMPLETED = 'COMPLETED',
  VERIFIED = 'VERIFIED',
}

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  phone: string;
  department: string;
  isActive: boolean;
  guestId?: string;
  lastLoginAt?: string;
  createdAt: string;
}

export interface Room {
  id: string;
  roomNumber: string;
  title: string;
  category: RoomCategory;
  floor: number;
  pricePerNight: number;
  capacity: number;
  sizeSqFt: number;
  bedType: string;
  status: RoomStatus;
  amenities: string[];
  description: string;
  imageUrl: string;
  maintenanceNote?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Guest {
  id: string;
  userId?: string;
  fullName: string;
  email: string;
  phone: string;
  nationality: string;
  idType: 'PASSPORT' | 'NATIONAL_ID' | 'DRIVERS_LICENSE';
  idNumber: string;
  address: string;
  vipTier: 'STANDARD' | 'SILVER' | 'GOLD' | 'PRIVATE_CIRCLE';
  preferences: string[];
  notes: string;
  bookingsCount?: number;
  lifetimeSpend?: number;
  createdAt: string;
  updatedAt: string;
}

export interface Booking {
  id: string;
  referenceNumber: string;
  guestId: string;
  roomId: string;
  checkInDate: string;
  checkOutDate: string;
  nights: number;
  guestsCount: number;
  status: BookingStatus;
  pricePerNight: number;
  baseAmount: number;
  discountPercent: number;
  discountAmount: number;
  taxRate: number;
  taxAmount: number;
  totalAmount: number;
  paidAmount: number;
  paymentStatus: 'UNPAID' | 'PARTIAL' | 'PAID' | 'REFUNDED';
  source: 'DIRECT' | 'WALK_IN' | 'CORPORATE' | 'CONCIERGE';
  specialRequests?: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
  guest?: Guest | null;
  room?: Room | null;
}

export interface Payment {
  id: string;
  receiptNumber: string;
  bookingId: string;
  guestId: string;
  amount: number;
  type: PaymentType;
  method: PaymentMethod;
  status: PaymentStatus;
  referenceCode: string;
  cardLast4?: string;
  cardBrand?: string;
  upiHandle?: string;
  razorpayOrderId?: string;
  razorpayPaymentId?: string;
  razorpaySignatureVerified?: boolean;
  notes?: string;
  recordedBy: string;
  createdAt: string;
  booking?: Booking | null;
  guest?: Guest | null;
}

export interface ChecklistItem {
  id: string;
  label: string;
  done: boolean;
}

export interface HousekeepingTask {
  id: string;
  roomId: string;
  assignedToUserId?: string;
  assignedToName: string;
  title: string;
  category: TaskCategory;
  priority: TaskPriority;
  status: TaskStatus;
  scheduledDate: string;
  scheduledTime: string;
  checklist: ChecklistItem[];
  notes?: string;
  completedAt?: string;
  createdAt: string;
  updatedAt: string;
  room?: Room | null;
}

export interface ActivityLog {
  id: string;
  actorName: string;
  actorRole: UserRole;
  action: string;
  entityType: 'AUTH' | 'ROOM' | 'BOOKING' | 'GUEST' | 'PAYMENT' | 'HOUSEKEEPING' | 'USER';
  entityRef: string;
  summary: string;
  createdAt: string;
}

export const ROLE_LABELS: Record<UserRole, string> = {
  [UserRole.SUPER_ADMIN]: 'Super Admin',
  [UserRole.HOTEL_MANAGER]: 'Hotel Manager',
  [UserRole.RECEPTIONIST]: 'Receptionist',
  [UserRole.HOUSEKEEPING]: 'Housekeeping',
  [UserRole.STAFF]: 'Staff',
  [UserRole.GUEST]: 'Guest',
};
