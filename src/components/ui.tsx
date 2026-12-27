import React, { useEffect, useState } from 'react';
import { BedDouble, X } from 'lucide-react';
import {
  BookingStatus,
  PaymentStatus,
  RoomStatus,
  TaskPriority,
  TaskStatus,
} from '../types';

export const INPUT_CLS =
  'w-full px-3.5 py-2.5 text-sm rounded-lg border bg-white dark:bg-[#0B192C] border-[#DDD3C3] dark:border-[#1E3554] text-[#0B192C] dark:text-[#F1ECE4] placeholder:text-[#8E96A3] dark:placeholder:text-[#60728A] focus:outline-none focus:border-[#B68D40] focus:ring-2 focus:ring-[#B68D40]/15 transition-colors';

export const LABEL_CLS =
  'block text-xs font-medium text-[#4A5463] dark:text-[#B4C0CF] mb-1.5';

export const BTN_PRIMARY =
  'inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium rounded-lg bg-[#0B192C] text-[#FDFCFA] hover:bg-[#172D4B] dark:bg-[#C9A45C] dark:text-[#08111D] dark:hover:bg-[#D8B874] transition-colors disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap shrink-0 cursor-pointer';

export const BTN_SECONDARY =
  'inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium rounded-lg border border-[#DDD3C3] dark:border-[#243B5A] bg-white dark:bg-[#0F1F35] text-[#0B192C] dark:text-[#F1ECE4] hover:bg-[#F5F0E8] dark:hover:bg-[#172C47] transition-colors disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap shrink-0 cursor-pointer';

export const BTN_GOLD =
  'inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium rounded-lg bg-[#B68D40] text-white hover:bg-[#9E7831] transition-colors disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap shrink-0 cursor-pointer';

export const CARD_CLS =
  'bg-white dark:bg-[#0F1F35] border border-[#E6DED0] dark:border-[#1B314E] rounded-xl';

export function formatCurrency(value: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: value % 1 === 0 ? 0 : 2,
  }).format(Number(value) || 0);
}

export function formatDate(dateStr?: string): string {
  if (!dateStr) return '—';
  const normalized = dateStr.length === 10 ? `${dateStr}T00:00:00Z` : dateStr;
  const d = new Date(normalized);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: dateStr.length === 10 ? 'UTC' : undefined,
  });
}

export function formatRelativeTime(dateStr: string): string {
  const diffMs = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

export function BrandWordmark({ light = false }: { light?: boolean }) {
  return (
    <span
      className={`font-display text-2xl font-semibold tracking-tight whitespace-nowrap shrink-0 select-none ${
        light ? 'text-[#FDFCFA]' : 'text-[#0B192C] dark:text-[#FDFCFA]'
      }`}
    >
      Stay<span className="text-[#B68D40] dark:text-[#DFC48C]">Scape</span>
    </span>
  );
}

const STATUS_TONES: Record<string, string> = {
  // Room
  [RoomStatus.AVAILABLE]: 'text-[#1B5E4A] dark:text-emerald-400',
  [RoomStatus.RESERVED]: 'text-[#96712D] dark:text-[#DFC48C]',
  [RoomStatus.OCCUPIED]: 'text-[#0B192C] dark:text-sky-300',
  [RoomStatus.CLEANING]: 'text-[#3B5F96] dark:text-blue-300',
  [RoomStatus.MAINTENANCE]: 'text-[#9E3E3E] dark:text-rose-400',
  // Booking
  [BookingStatus.CONFIRMED]: 'text-[#96712D] dark:text-[#DFC48C]',
  [BookingStatus.CHECKED_IN]: 'text-[#1B5E4A] dark:text-emerald-400',
  [BookingStatus.CHECKED_OUT]: 'text-[#5B6472] dark:text-[#9CA8B8]',
  [BookingStatus.CANCELLED]: 'text-[#9E3E3E] dark:text-rose-400',
  // Payment
  [PaymentStatus.PAID]: 'text-[#1B5E4A] dark:text-emerald-400',
  [PaymentStatus.PENDING]: 'text-[#96712D] dark:text-[#DFC48C]',
  [PaymentStatus.FAILED]: 'text-[#9E3E3E] dark:text-rose-400',
  [PaymentStatus.REFUNDED]: 'text-[#9E3E3E] dark:text-rose-400',
  PARTIAL: 'text-[#96712D] dark:text-[#DFC48C]',
  UNPAID: 'text-[#9E3E3E] dark:text-rose-400',
  // Task
  [TaskStatus.VERIFIED]: 'text-[#1B5E4A] dark:text-emerald-400',
  [TaskStatus.COMPLETED]: 'text-[#1B5E4A] dark:text-emerald-400',
  [TaskStatus.IN_PROGRESS]: 'text-[#3B5F96] dark:text-blue-300',
  // Priority
  [TaskPriority.URGENT]: 'text-[#9E3E3E] dark:text-rose-400',
  [TaskPriority.HIGH]: 'text-[#96712D] dark:text-[#DFC48C]',
  [TaskPriority.NORMAL]: 'text-[#4A5463] dark:text-[#9CA8B8]',
  [TaskPriority.LOW]: 'text-[#6D7684] dark:text-[#7E8C9E]',
};

function humanizeStatus(raw: string): string {
  return raw
    .toLowerCase()
    .split('_')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

/** Zero-pill typographic status label with subtle tone + crisp explicit text. */
export function StatusText({ status, className = '' }: { status: string; className?: string }) {
  const tone = STATUS_TONES[status] || 'text-[#4A5463] dark:text-[#9CA8B8]';
  return (
    <span className={`text-xs font-semibold tracking-wide whitespace-nowrap ${tone} ${className}`}>
      {humanizeStatus(status)}
    </span>
  );
}

export function RoomImage({
  src,
  alt,
  className = 'w-full h-full object-cover',
}: {
  src?: string;
  alt: string;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);
  if (!src || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-[#0B192C] via-[#132944] to-[#2B3D54] text-[#DFC48C] ${className}`}
      >
        <BedDouble className="w-8 h-8 opacity-75" />
        <span className="font-display text-sm mt-2 opacity-90 px-3 text-center">{alt}</span>
      </div>
    );
  }
  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  children,
  maxWidth = 'max-w-2xl',
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  maxWidth?: string;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#08111D]/60 backdrop-blur-[2px] overflow-y-auto"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        className={`relative w-full ${maxWidth} my-auto bg-white dark:bg-[#0F1F35] border border-[#E3DACB] dark:border-[#1E3554] rounded-xl shadow-2xl shadow-[#08111D]/25 max-h-[90vh] flex flex-col page-enter`}
      >
        <div className="flex items-start justify-between gap-4 px-6 py-5 border-b border-[#EFE9DF] dark:border-[#1B314E] shrink-0">
          <div>
            <h2 className="font-display text-2xl font-semibold text-[#0B192C] dark:text-[#F1ECE4] leading-tight">
              {title}
            </h2>
            {subtitle && (
              <p className="text-xs text-[#647082] dark:text-[#8E9EB3] mt-1">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 rounded-lg text-[#647082] hover:text-[#0B192C] hover:bg-[#F5F0E8] dark:hover:text-white dark:hover:bg-[#1B314E] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="px-6 py-5 overflow-y-auto flex-1">{children}</div>
      </div>
    </div>
  );
}

export function SkeletonBlock({ className = 'h-4 w-full' }: { className?: string }) {
  return (
    <div
      className={`animate-pulse rounded bg-[#ECE5D8] dark:bg-[#1B314E] ${className}`}
    />
  );
}

export function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
}: {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <div className="py-14 px-6 text-center">
      <p className="font-display text-xl font-semibold text-[#0B192C] dark:text-[#F1ECE4]">{title}</p>
      <p className="text-sm text-[#647082] dark:text-[#8E9EB3] mt-1.5 max-w-md mx-auto">
        {description}
      </p>
      {actionLabel && onAction && (
        <button type="button" onClick={onAction} className={`${BTN_PRIMARY} mt-5`}>
          {actionLabel}
        </button>
      )}
    </div>
  );
}
