import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowRight, CalendarPlus, CheckSquare, Sparkles } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { api, getApiErrorMessage } from '../lib/api';
import { useToast } from '../context/ToastContext';
import { ROLE_LABELS, UserRole } from '../types';
import {
  BTN_PRIMARY,
  BTN_SECONDARY,
  CARD_CLS,
  formatCurrency,
  formatDate,
  formatRelativeTime,
  RoomImage,
  SkeletonBlock,
  StatusText,
} from '../components/ui';

export function DashboardPage() {
  const { user } = useAuth();
  const { theme } = useTheme();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    api
      .get('/dashboard')
      .then((res) => {
        if (active) setData(res.data);
      })
      .catch((err) => showToast('error', 'Failed to load dashboard', getApiErrorMessage(err)))
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [showToast]);

  const isDark = theme === 'dark';
  const gridColor = isDark ? '#1B314E' : '#EFE9DF';
  const axisColor = isDark ? '#8E9EB3' : '#647082';
  const tooltipStyle = {
    backgroundColor: isDark ? '#0B192C' : '#FFFFFF',
    border: `1px solid ${isDark ? '#243B5A' : '#E3DACB'}`,
    borderRadius: '8px',
    color: isDark ? '#F1ECE4' : '#0B192C',
    fontSize: '12px',
  };

  if (loading || !data) {
    return (
      <div className="space-y-6">
        <SkeletonBlock className="h-10 w-64" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className={`${CARD_CLS} p-5 space-y-3`}>
              <SkeletonBlock className="h-3 w-24" />
              <SkeletonBlock className="h-7 w-28" />
              <SkeletonBlock className="h-3 w-20" />
            </div>
          ))}
        </div>
        <div className="grid lg:grid-cols-12 gap-5">
          <div className={`${CARD_CLS} lg:col-span-8 p-6`}>
            <SkeletonBlock className="h-64 w-full" />
          </div>
          <div className={`${CARD_CLS} lg:col-span-4 p-6`}>
            <SkeletonBlock className="h-64 w-full" />
          </div>
        </div>
      </div>
    );
  }

  // ---------------- GUEST DASHBOARD ----------------
  if (user?.role === UserRole.GUEST) {
    const s = data.summary;
    return (
      <div className="space-y-7">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <p className="text-xs text-[#96712D] dark:text-[#DFC48C] font-medium">
              Guest Portal · {ROLE_LABELS[user.role]}
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-semibold mt-1">
              Welcome, {user.name.split(' ')[0]}
            </h2>
            <p className="text-sm text-[#5B6472] dark:text-[#9CA8B8] mt-1">
              View upcoming reservations, settle balances, and explore available suites.
            </p>
          </div>
          <button type="button" onClick={() => navigate('/rooms')} className={BTN_PRIMARY}>
            <CalendarPlus className="w-4 h-4" />
            <span>Reserve a suite</span>
          </button>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { label: 'Active & Upcoming Stays', value: String(s.activeStays) },
            { label: 'Total Reservations', value: String(s.totalBookings) },
            { label: 'Total Settled', value: formatCurrency(s.totalSpent) },
            { label: 'Balance Due', value: formatCurrency(s.balanceDue) },
          ].map((kpi) => (
            <div key={kpi.label} className={`${CARD_CLS} p-5`}>
              <p className="text-xs text-[#647082] dark:text-[#8E9EB3]">{kpi.label}</p>
              <p className="text-2xl font-semibold tabular-nums mt-2">{kpi.value}</p>
            </div>
          ))}
        </div>

        <div className="grid lg:grid-cols-12 gap-6">
          <section className={`${CARD_CLS} lg:col-span-7 overflow-hidden`}>
            <div className="px-6 py-4 border-b border-[#EFE9DF] dark:border-[#1B314E] flex items-center justify-between">
              <h3 className="font-display text-xl font-semibold">Your Current & Upcoming Stays</h3>
              <button
                type="button"
                onClick={() => navigate('/bookings')}
                className="text-xs font-medium text-[#96712D] dark:text-[#DFC48C] hover:underline cursor-pointer"
              >
                View all
              </button>
            </div>
            {data.myBookings.length === 0 ? (
              <div className="p-8 text-center">
                <p className="text-sm text-[#647082] dark:text-[#8E9EB3]">
                  You have no upcoming stays reserved right now.
                </p>
                <button type="button" onClick={() => navigate('/rooms')} className={`${BTN_SECONDARY} mt-4`}>
                  Browse suites
                </button>
              </div>
            ) : (
              <div className="divide-y divide-[#EFE9DF] dark:divide-[#1B314E]">
                {data.myBookings.map((b: any) => (
                  <div key={b.id} className="p-5 flex flex-col sm:flex-row sm:items-center gap-4">
                    <div className="w-full sm:w-28 h-20 rounded-lg overflow-hidden shrink-0">
                      <RoomImage src={b.room?.imageUrl} alt={b.room?.title || 'Suite'} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-medium text-sm truncate">
                          {b.room?.title || 'Suite'}
                        </span>
                        <span className="text-[#C8BBA6] dark:text-[#2D4566]">·</span>
                        <StatusText status={b.status} />
                      </div>
                      <p className="text-xs text-[#647082] dark:text-[#8E9EB3] mt-1 tabular-nums">
                        {formatDate(b.checkInDate)} to {formatDate(b.checkOutDate)} · {b.nights}{' '}
                        {b.nights === 1 ? 'night' : 'nights'} · Ref {b.referenceNumber}
                      </p>
                      <div className="flex items-center justify-between mt-2.5 text-xs">
                        <span className="tabular-nums font-medium">
                          {formatCurrency(b.totalAmount)} total · {formatCurrency(b.paidAmount)} paid
                        </span>
                        <StatusText status={b.paymentStatus} />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className={`${CARD_CLS} lg:col-span-5 overflow-hidden`}>
            <div className="px-6 py-4 border-b border-[#EFE9DF] dark:border-[#1B314E]">
              <h3 className="font-display text-xl font-semibold">Recent Receipts</h3>
            </div>
            {data.recentPayments.length === 0 ? (
              <p className="p-6 text-sm text-[#647082] dark:text-[#8E9EB3]">No payment receipts yet.</p>
            ) : (
              <div className="divide-y divide-[#EFE9DF] dark:divide-[#1B314E]">
                {data.recentPayments.map((p: any) => (
                  <div key={p.id} className="px-6 py-3.5 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-medium font-mono">{p.receiptNumber}</p>
                      <p className="text-xs text-[#647082] dark:text-[#8E9EB3] mt-0.5">
                        {p.method} · {formatDate(p.createdAt)}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-sm font-semibold tabular-nums">{formatCurrency(p.amount)}</p>
                      <StatusText status={p.status} />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        <section>
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-display text-2xl font-semibold">Available Suites</h3>
            <button
              type="button"
              onClick={() => navigate('/rooms')}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#96712D] dark:text-[#DFC48C] hover:underline cursor-pointer"
            >
              See all rooms <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="grid md:grid-cols-3 gap-5">
            {data.featuredRooms.map((r: any) => (
              <div key={r.id} className={`${CARD_CLS} overflow-hidden flex flex-col`}>
                <div className="aspect-[4/3] overflow-hidden">
                  <RoomImage src={r.imageUrl} alt={r.title} />
                </div>
                <div className="p-5 flex-1 flex flex-col">
                  <p className="text-xs text-[#647082] dark:text-[#8E9EB3]">
                    {r.category} · Up to {r.capacity} guests
                  </p>
                  <h4 className="font-display text-xl font-semibold mt-1">{r.title}</h4>
                  <div className="mt-auto pt-4 flex items-center justify-between">
                    <span className="text-sm font-semibold tabular-nums">
                      {formatCurrency(r.pricePerNight)}{' '}
                      <span className="font-normal text-xs text-[#647082] dark:text-[#8E9EB3]">
                        / night
                      </span>
                    </span>
                    <button
                      type="button"
                      onClick={() => navigate(`/bookings?roomId=${r.id}`)}
                      className="text-xs font-medium text-[#96712D] dark:text-[#DFC48C] hover:underline cursor-pointer"
                    >
                      Book now
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    );
  }

  // ---------------- HOUSEKEEPING / STAFF DASHBOARD ----------------
  if (user?.role === UserRole.HOUSEKEEPING || user?.role === UserRole.STAFF) {
    const s = data.summary;
    return (
      <div className="space-y-7">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <p className="text-xs text-[#96712D] dark:text-[#DFC48C] font-medium">
              Daily Shift · {ROLE_LABELS[user.role]}
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-semibold mt-1">
              Good day, {user.name.split(' ')[0]}
            </h2>
            <p className="text-sm text-[#5B6472] dark:text-[#9CA8B8] mt-1">
              Track assigned room turnovers, inspections, and maintenance readiness.
            </p>
          </div>
          <button type="button" onClick={() => navigate('/housekeeping')} className={BTN_PRIMARY}>
            <Sparkles className="w-4 h-4" />
            <span>Open task board</span>
          </button>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
          {[
            { label: 'Pending Tasks', value: s.pendingTasks },
            { label: 'In Progress', value: s.inProgressTasks },
            { label: 'Completed Today', value: s.completedToday },
            { label: 'Rooms Cleaning', value: s.cleaningRooms },
            { label: 'Maintenance Hold', value: s.maintenanceRooms },
            { label: 'Ready & Available', value: s.availableRooms },
          ].map((kpi) => (
            <div key={kpi.label} className={`${CARD_CLS} p-5`}>
              <p className="text-xs text-[#647082] dark:text-[#8E9EB3]">{kpi.label}</p>
              <p className="text-3xl font-semibold tabular-nums mt-2">{kpi.value}</p>
            </div>
          ))}
        </div>

        <div className="grid lg:grid-cols-12 gap-6">
          <section className={`${CARD_CLS} lg:col-span-8 overflow-hidden`}>
            <div className="px-6 py-4 border-b border-[#EFE9DF] dark:border-[#1B314E] flex items-center justify-between">
              <h3 className="font-display text-xl font-semibold">Assigned Schedule</h3>
              <button
                type="button"
                onClick={() => navigate('/housekeeping')}
                className="text-xs font-medium text-[#96712D] dark:text-[#DFC48C] hover:underline cursor-pointer"
              >
                Manage checklists
              </button>
            </div>
            <div className="divide-y divide-[#EFE9DF] dark:divide-[#1B314E]">
              {data.tasks.map((t: any) => {
                const done = t.checklist.filter((c: any) => c.done).length;
                return (
                  <div
                    key={t.id}
                    className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-xs text-[#647082] dark:text-[#8E9EB3]">
                        <span className="font-mono font-medium text-[#0B192C] dark:text-[#F1ECE4]">
                          Room {t.room?.roomNumber || '—'}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">{t.scheduledTime}</span>
                        <span aria-hidden="true">·</span>
                        <StatusText status={t.priority} />
                      </div>
                      <p className="text-sm font-medium mt-1">{t.title}</p>
                    </div>
                    <div className="flex items-center gap-4 shrink-0">
                      <span className="inline-flex items-center gap-1.5 text-xs text-[#647082] dark:text-[#8E9EB3] tabular-nums">
                        <CheckSquare className="w-3.5 h-3.5" />
                        {done}/{t.checklist.length}
                      </span>
                      <StatusText status={t.status} />
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          <section className={`${CARD_CLS} lg:col-span-4 overflow-hidden`}>
            <div className="px-6 py-4 border-b border-[#EFE9DF] dark:border-[#1B314E]">
              <h3 className="font-display text-xl font-semibold">Rooms Requiring Attention</h3>
            </div>
            <div className="divide-y divide-[#EFE9DF] dark:divide-[#1B314E]">
              {data.roomsNeedingAttention.length === 0 ? (
                <p className="p-6 text-sm text-[#647082] dark:text-[#8E9EB3]">
                  All suites are cleared and ready.
                </p>
              ) : (
                data.roomsNeedingAttention.map((r: any) => (
                  <div key={r.id} className="px-6 py-4">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium text-sm">
                        Room {r.roomNumber} · {r.title}
                      </span>
                      <StatusText status={r.status} />
                    </div>
                    {r.maintenanceNote && (
                      <p className="text-xs text-[#647082] dark:text-[#8E9EB3] mt-1">
                        {r.maintenanceNote}
                      </p>
                    )}
                  </div>
                ))
              )}
            </div>
          </section>
        </div>
      </div>
    );
  }

  // ---------------- ADMIN / MANAGER / RECEPTIONIST DASHBOARD ----------------
  const s = data.summary;
  const kpis = [
    { label: 'Total Revenue', value: formatCurrency(s.totalRevenue), note: 'Net settled payments' },
    { label: 'Total Bookings', value: String(s.totalBookings), note: `${s.totalGuests} registered guests` },
    { label: 'Occupancy Rate', value: `${s.occupancyRate}%`, note: `${s.occupiedRooms} of ${s.totalRooms} rooms occupied` },
    { label: 'Available Rooms', value: String(s.availableRooms), note: `${s.reservedRooms} reserved` },
    { label: 'Occupied Rooms', value: String(s.occupiedRooms), note: `${s.cleaningRooms} cleaning · ${s.maintenanceRooms} maintenance` },
    { label: "Today's Check-ins", value: String(s.todaysCheckIns), note: 'Scheduled arrivals' },
    { label: "Today's Check-outs", value: String(s.todaysCheckOuts), note: 'Scheduled departures' },
    { label: 'Pending Payments', value: formatCurrency(s.pendingPayments), note: 'Open reservation balances' },
  ];

  return (
    <div className="space-y-7">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs text-[#96712D] dark:text-[#DFC48C] font-medium">
            Property Command · {user ? ROLE_LABELS[user.role] : ''}
          </p>
          <h2 className="font-display text-3xl sm:text-4xl font-semibold mt-1 text-balance">
            Good morning, {user?.name.split(' ')[0]}
          </h2>
          <p className="text-sm text-[#5B6472] dark:text-[#9CA8B8] mt-1">
            Real-time snapshot of occupancy, arrivals, revenue, and housekeeping readiness.
          </p>
        </div>
        <div className="flex items-center gap-2.5 shrink-0">
          <button type="button" onClick={() => navigate('/rooms')} className={BTN_SECONDARY}>
            Room board
          </button>
          <button type="button" onClick={() => navigate('/bookings?new=1')} className={BTN_PRIMARY}>
            <CalendarPlus className="w-4 h-4" />
            <span>New reservation</span>
          </button>
        </div>
      </div>

      {/* 8 KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {kpis.map((k) => (
          <div key={k.label} className={`${CARD_CLS} p-5 flex flex-col justify-between`}>
            <p className="text-xs text-[#647082] dark:text-[#8E9EB3]">{k.label}</p>
            <p className="text-2xl xl:text-[28px] font-semibold tabular-nums tracking-tight mt-2 text-[#0B192C] dark:text-[#FDFCFA]">
              {k.value}
            </p>
            <p className="text-[11px] text-[#7E8794] dark:text-[#7E90A8] mt-2 truncate">{k.note}</p>
          </div>
        ))}
      </div>

      {/* Primary Charts Row */}
      <div className="grid lg:grid-cols-12 gap-5">
        <section className={`${CARD_CLS} lg:col-span-8 p-6`}>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-5">
            <div>
              <h3 className="font-display text-xl font-semibold">Revenue Analytics</h3>
              <p className="text-xs text-[#647082] dark:text-[#8E9EB3] mt-0.5">
                Six-month revenue trajectory (USD)
              </p>
            </div>
            <span className="text-xs font-mono text-[#96712D] dark:text-[#DFC48C] tabular-nums">
              Current month: {formatCurrency(s.totalRevenue)}
            </span>
          </div>
          <div className="h-[280px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data.revenueSeries} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="stayscapeGoldFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#B68D40" stopOpacity={0.32} />
                    <stop offset="95%" stopColor="#B68D40" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                <XAxis dataKey="month" tick={{ fill: axisColor, fontSize: 12 }} axisLine={false} tickLine={false} />
                <YAxis
                  tick={{ fill: axisColor, fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => `$${Math.round(v / 1000)}k`}
                />
                <Tooltip
                  contentStyle={tooltipStyle}
                  formatter={(value: unknown) => [formatCurrency(Number(value)), 'Revenue']}
                />
                <Area
                  type="monotone"
                  dataKey="revenue"
                  stroke="#B68D40"
                  strokeWidth={2.2}
                  fill="url(#stayscapeGoldFill)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className={`${CARD_CLS} lg:col-span-4 p-6 flex flex-col`}>
          <div>
            <h3 className="font-display text-xl font-semibold">Room Inventory</h3>
            <p className="text-xs text-[#647082] dark:text-[#8E9EB3] mt-0.5">
              Distribution across {s.totalRooms} suites
            </p>
          </div>
          <div className="h-[210px] w-full my-2">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={data.roomBreakdown.filter((item: any) => item.value > 0)}
                  dataKey="value"
                  nameKey="status"
                  cx="50%"
                  cy="50%"
                  innerRadius={56}
                  outerRadius={82}
                  paddingAngle={2}
                  strokeWidth={0}
                >
                  {data.roomBreakdown
                    .filter((item: any) => item.value > 0)
                    .map((entry: any) => (
                      <Cell key={entry.status} fill={entry.color} />
                    ))}
                </Pie>
                <Tooltip contentStyle={tooltipStyle} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="grid grid-cols-2 gap-x-4 gap-y-2 mt-auto pt-3 border-t border-[#EFE9DF] dark:border-[#1B314E] text-xs">
            {data.roomBreakdown.map((item: any) => (
              <div key={item.status} className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-2 text-[#4A5463] dark:text-[#B4C0CF] truncate">
                  <span
                    className="w-2.5 h-2.5 rounded-sm shrink-0"
                    style={{ backgroundColor: item.color }}
                  />
                  {item.status}
                </span>
                <span className="font-semibold tabular-nums">{item.value}</span>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Secondary Analytics Row */}
      <div className="grid lg:grid-cols-12 gap-5">
        <section className={`${CARD_CLS} lg:col-span-6 p-6`}>
          <h3 className="font-display text-xl font-semibold">Booking Analytics</h3>
          <p className="text-xs text-[#647082] dark:text-[#8E9EB3] mt-0.5 mb-5">
            Monthly reservation volume
          </p>
          <div className="h-[220px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.revenueSeries} margin={{ top: 5, right: 8, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                <XAxis dataKey="month" tick={{ fill: axisColor, fontSize: 12 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: axisColor, fontSize: 12 }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={tooltipStyle} />
                <Bar dataKey="bookings" name="Bookings" fill={isDark ? '#C9A45C' : '#0B192C'} radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className={`${CARD_CLS} lg:col-span-6 p-6`}>
          <h3 className="font-display text-xl font-semibold">Collections by Channel</h3>
          <p className="text-xs text-[#647082] dark:text-[#8E9EB3] mt-0.5 mb-5">
            Verified payment distribution by method
          </p>
          <div className="h-[220px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.paymentByMethod} layout="vertical" margin={{ top: 0, right: 16, left: 10, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} horizontal={false} />
                <XAxis
                  type="number"
                  tick={{ fill: axisColor, fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => `$${Math.round(v / 1000)}k`}
                />
                <YAxis
                  type="category"
                  dataKey="method"
                  tick={{ fill: axisColor, fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                  width={78}
                />
                <Tooltip
                  contentStyle={tooltipStyle}
                  formatter={(value: unknown) => [formatCurrency(Number(value)), 'Collected']}
                />
                <Bar dataKey="total" fill="#B68D40" radius={[0, 4, 4, 0]} barSize={22} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      {/* Operations Tables + Recent Activities */}
      <div className="grid lg:grid-cols-12 gap-5">
        <section className={`${CARD_CLS} lg:col-span-7 overflow-hidden`}>
          <div className="px-6 py-4 border-b border-[#EFE9DF] dark:border-[#1B314E] flex items-center justify-between">
            <h3 className="font-display text-xl font-semibold">Today&apos;s Arrivals & Departures</h3>
            <button
              type="button"
              onClick={() => navigate('/bookings')}
              className="text-xs font-medium text-[#96712D] dark:text-[#DFC48C] hover:underline cursor-pointer"
            >
              Manage all
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-[#647082] dark:text-[#8E9EB3] border-b border-[#EFE9DF] dark:border-[#1B314E]">
                  <th className="py-3 px-6 font-medium">Guest</th>
                  <th className="py-3 px-4 font-medium">Room</th>
                  <th className="py-3 px-4 font-medium">Movement</th>
                  <th className="py-3 px-6 font-medium text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFE9DF] dark:divide-[#1B314E]">
                {[
                  ...data.todaysArrivals.map((b: any) => ({ ...b, movement: 'Check-in' })),
                  ...data.todaysDepartures.map((b: any) => ({ ...b, movement: 'Check-out' })),
                ].length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-8 px-6 text-center text-xs text-[#647082] dark:text-[#8E9EB3]">
                      No arrivals or departures scheduled today.
                    </td>
                  </tr>
                ) : (
                  [
                    ...data.todaysArrivals.map((b: any) => ({ ...b, movement: 'Check-in' })),
                    ...data.todaysDepartures.map((b: any) => ({ ...b, movement: 'Check-out' })),
                  ].map((b: any) => (
                    <tr
                      key={`${b.id}-${b.movement}`}
                      className="hover:bg-[#FAF7F2] dark:hover:bg-[#132640] transition-colors"
                    >
                      <td className="py-3.5 px-6">
                        <p className="font-medium">{b.guest?.fullName || 'Guest'}</p>
                        <p className="text-xs font-mono text-[#647082] dark:text-[#8E9EB3]">
                          {b.referenceNumber}
                        </p>
                      </td>
                      <td className="py-3.5 px-4 font-mono text-xs">
                        {b.room?.roomNumber || '—'}
                      </td>
                      <td className="py-3.5 px-4 text-xs text-[#5B6472] dark:text-[#9CA8B8]">
                        {b.movement}
                      </td>
                      <td className="py-3.5 px-6 text-right">
                        <StatusText status={b.status} />
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>

        <section className={`${CARD_CLS} lg:col-span-5 overflow-hidden`}>
          <div className="px-6 py-4 border-b border-[#EFE9DF] dark:border-[#1B314E]">
            <h3 className="font-display text-xl font-semibold">Recent Activities</h3>
          </div>
          <div className="divide-y divide-[#EFE9DF] dark:divide-[#1B314E] max-h-[340px] overflow-y-auto">
            {data.recentActivities.slice(0, 8).map((a: any) => (
              <div key={a.id} className="px-6 py-3.5">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-medium text-[#96712D] dark:text-[#DFC48C]">
                    {a.entityRef}
                  </span>
                  <span className="text-[#7E8794] dark:text-[#7E90A8] tabular-nums">
                    {formatRelativeTime(a.createdAt)}
                  </span>
                </div>
                <p className="text-xs text-[#0B192C] dark:text-[#E5DED2] mt-1 leading-relaxed">
                  {a.summary}
                </p>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
