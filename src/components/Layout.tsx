import React, { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  BedDouble,
  Bell,
  CalendarCheck,
  CreditCard,
  FileText,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  ShieldCheck,
  Sparkles,
  Sun,
  UserCircle,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { api } from '../lib/api';
import { type ActivityLog, ROLE_LABELS, UserRole } from '../types';
import { BrandWordmark, formatRelativeTime } from './ui';

interface NavItem {
  to: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  roles: UserRole[];
}

const NAV_ITEMS: NavItem[] = [
  {
    to: '/',
    label: 'Overview',
    icon: LayoutDashboard,
    roles: Object.values(UserRole),
  },
  {
    to: '/rooms',
    label: 'Rooms & Suites',
    icon: BedDouble,
    roles: Object.values(UserRole),
  },
  {
    to: '/bookings',
    label: 'Reservations',
    icon: CalendarCheck,
    roles: [
      UserRole.SUPER_ADMIN,
      UserRole.HOTEL_MANAGER,
      UserRole.RECEPTIONIST,
      UserRole.STAFF,
      UserRole.GUEST,
    ],
  },
  {
    to: '/guests',
    label: 'Guests',
    icon: Users,
    roles: [UserRole.SUPER_ADMIN, UserRole.HOTEL_MANAGER, UserRole.RECEPTIONIST],
  },
  {
    to: '/billing',
    label: 'Payments & Billing',
    icon: CreditCard,
    roles: [
      UserRole.SUPER_ADMIN,
      UserRole.HOTEL_MANAGER,
      UserRole.RECEPTIONIST,
      UserRole.GUEST,
    ],
  },
  {
    to: '/housekeeping',
    label: 'Housekeeping',
    icon: Sparkles,
    roles: [
      UserRole.SUPER_ADMIN,
      UserRole.HOTEL_MANAGER,
      UserRole.RECEPTIONIST,
      UserRole.HOUSEKEEPING,
      UserRole.STAFF,
    ],
  },
  {
    to: '/team',
    label: 'Team & Roles',
    icon: ShieldCheck,
    roles: [UserRole.SUPER_ADMIN, UserRole.HOTEL_MANAGER],
  },
  {
    to: '/profile',
    label: 'Profile & Security',
    icon: UserCircle,
    roles: Object.values(UserRole),
  },
  {
    to: '/docs',
    label: 'Project PDF',
    icon: FileText,
    roles: Object.values(UserRole),
  },
];

const ROUTE_TITLES: Record<string, string> = {
  '/': 'Overview',
  '/rooms': 'Rooms & Suites',
  '/bookings': 'Reservations',
  '/guests': 'Guest Directory',
  '/billing': 'Payments & Billing',
  '/housekeeping': 'Housekeeping',
  '/team': 'Team & Access Control',
  '/profile': 'Profile & Security',
  '/docs': 'Project Documentation',
};

export function Layout() {
  const { user, logout, meta } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const location = useLocation();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [activityOpen, setActivityOpen] = useState(false);
  const [activities, setActivities] = useState<ActivityLog[]>([]);

  const visibleNav = user
    ? NAV_ITEMS.filter((item) => item.roles.includes(user.role))
    : [];

  const pageTitle = ROUTE_TITLES[location.pathname] || 'Overview';

  const canViewActivities =
    user && user.role !== UserRole.GUEST;

  useEffect(() => {
    setSidebarOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!activityOpen || !canViewActivities) return;
    api
      .get('/activities')
      .then((res) => setActivities(res.data.activities || []))
      .catch(() => setActivities([]));
  }, [activityOpen, canViewActivities]);

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const renderSidebarContent = () => (
    <div className="flex flex-col h-full bg-[#0B192C] text-[#F1ECE4]">
      <div className="h-16 px-6 flex items-center justify-between border-b border-white/10 shrink-0">
        <BrandWordmark light />
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          className="lg:hidden p-1.5 text-white/70 hover:text-white"
          aria-label="Close navigation"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-5 space-y-1">
        {visibleNav.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                  isActive
                    ? 'bg-[#C9A45C]/18 text-[#DFC48C]'
                    : 'text-[#B9C5D4] hover:text-white hover:bg-white/6'
                }`
              }
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{item.label}</span>
            </NavLink>
          );
        })}
      </nav>

      <div className="px-4 py-4 border-t border-white/10 shrink-0">
        <div className="px-2 mb-3">
          <p className="text-sm font-medium text-white truncate">{user?.name}</p>
          <p className="text-xs text-[#DFC48C] mt-0.5 truncate">
            {user ? ROLE_LABELS[user.role] : ''}
          </p>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm text-[#B9C5D4] hover:text-white hover:bg-white/8 transition-colors cursor-pointer"
        >
          <LogOut className="w-4 h-4 shrink-0" />
          <span>Sign out</span>
        </button>
        {meta?.storageMode === 'memory' && (
          <p className="px-2 pt-3 text-[11px] text-[#7D90A8] leading-snug">
            Preview database active. Add MONGODB_URI to connect Atlas.
          </p>
        )}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#F8F5F0] dark:bg-[#08111D] text-[#0B192C] dark:text-[#F1ECE4]">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">
        {renderSidebarContent()}
      </aside>

      {/* Mobile / Tablet Slide-Over Sidebar */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-[#08111D]/65 backdrop-blur-[1px]"
            onClick={() => setSidebarOpen(false)}
          />
          <aside className="relative w-64 max-w-[82vw] h-full z-10 shadow-2xl">
            {renderSidebarContent()}
          </aside>
        </div>
      )}

      {/* Main Viewport */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 h-16 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4 bg-[#FDFCFA]/92 dark:bg-[#0B192C]/92 backdrop-blur-md border-b border-[#E6DED0] dark:border-[#1B314E]">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 -ml-2 rounded-lg text-[#0B192C] dark:text-[#F1ECE4] hover:bg-[#EFE9DF] dark:hover:bg-[#1B314E]"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-[#6E7A8A] dark:text-[#7E90A8] hidden sm:inline whitespace-nowrap">
                StayScape
              </span>
              <span className="text-[#C8BBA6] dark:text-[#2D4566] hidden sm:inline">/</span>
              <h1 className="font-medium text-[#0B192C] dark:text-[#F1ECE4] truncate">
                {pageTitle}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              className="p-2 rounded-lg border border-[#E6DED0] dark:border-[#1E3554] bg-white dark:bg-[#0F1F35] text-[#4A5463] dark:text-[#DFC48C] hover:bg-[#F5F0E8] dark:hover:bg-[#172C47] transition-colors cursor-pointer"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            {canViewActivities && (
              <button
                type="button"
                onClick={() => setActivityOpen(true)}
                aria-label="Recent property activity"
                className="p-2 rounded-lg border border-[#E6DED0] dark:border-[#1E3554] bg-white dark:bg-[#0F1F35] text-[#4A5463] dark:text-[#D5DEE8] hover:bg-[#F5F0E8] dark:hover:bg-[#172C47] transition-colors cursor-pointer"
              >
                <Bell className="w-4 h-4" />
              </button>
            )}

            <button
              type="button"
              onClick={() => navigate('/profile')}
              className="hidden sm:flex items-center gap-2.5 pl-3 pr-2 py-1.5 rounded-lg border border-[#E6DED0] dark:border-[#1E3554] bg-white dark:bg-[#0F1F35] hover:bg-[#F5F0E8] dark:hover:bg-[#172C47] transition-colors cursor-pointer"
            >
              <span className="text-xs font-medium text-[#0B192C] dark:text-[#F1ECE4] whitespace-nowrap max-w-[120px] truncate">
                {user?.name}
              </span>
              <span className="w-7 h-7 rounded-md bg-[#0B192C] dark:bg-[#C9A45C] text-[#DFC48C] dark:text-[#08111D] text-xs font-semibold flex items-center justify-center shrink-0">
                {user?.name
                  .split(' ')
                  .map((p) => p[0])
                  .slice(0, 2)
                  .join('')
                  .toUpperCase()}
              </span>
            </button>
          </div>
        </header>

        <main className="flex-1 w-full max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-8">
          <div key={location.pathname} className="page-enter">
            <Outlet />
          </div>
        </main>
      </div>

      {/* Activity Slide-over Drawer */}
      {activityOpen && canViewActivities && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div
            className="fixed inset-0 bg-[#08111D]/55"
            onClick={() => setActivityOpen(false)}
          />
          <div className="relative w-full max-w-md bg-white dark:bg-[#0F1F35] border-l border-[#E6DED0] dark:border-[#1B314E] h-full flex flex-col shadow-2xl z-10 page-enter">
            <div className="h-16 px-6 flex items-center justify-between border-b border-[#EFE9DF] dark:border-[#1B314E]">
              <h2 className="font-display text-xl font-semibold">Recent Activity</h2>
              <button
                type="button"
                onClick={() => setActivityOpen(false)}
                className="p-1.5 rounded-lg text-[#647082] hover:bg-[#F5F0E8] dark:hover:bg-[#1B314E]"
                aria-label="Close activity panel"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto divide-y divide-[#EFE9DF] dark:divide-[#1B314E]">
              {activities.length === 0 ? (
                <p className="p-6 text-sm text-[#647082] dark:text-[#8E9EB3]">
                  No recent property updates recorded yet.
                </p>
              ) : (
                activities.map((a) => (
                  <div key={a.id} className="px-6 py-4">
                    <div className="flex items-center justify-between gap-2 text-xs text-[#6E7A8A] dark:text-[#8E9EB3]">
                      <span className="font-medium text-[#96712D] dark:text-[#DFC48C]">
                        {a.entityRef}
                      </span>
                      <span className="tabular-nums">{formatRelativeTime(a.createdAt)}</span>
                    </div>
                    <p className="text-sm text-[#0B192C] dark:text-[#F1ECE4] mt-1 leading-relaxed">
                      {a.summary}
                    </p>
                    <p className="text-xs text-[#6E7A8A] dark:text-[#7E90A8] mt-1">
                      {a.actorName} · {ROLE_LABELS[a.actorRole]}
                    </p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
