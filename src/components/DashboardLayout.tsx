import {
  Award,
  BarChart3,
  Bell,
  Bookmark,
  Calendar,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  Compass,
  FileText,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Menu,
  Moon,
  PlusCircle,
  QrCode,
  ScrollText,
  Search,
  Settings,
  Sun,
  Ticket,
  User,
  Users,
  X,
} from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.tsx';
import { useTheme } from '../context/ThemeContext.tsx';
import { apiRequest } from '../lib/api.ts';
import { ScholarSyncLogo } from './ScholarSyncLogo.tsx';

interface NavItem {
  label: string;
  to: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: number;
  end?: boolean;
}

interface DashboardLayoutProps {
  role: 'student' | 'admin';
  children: React.ReactNode;
}

export function DashboardLayout({ role, children }: DashboardLayoutProps) {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [quickQuery, setQuickQuery] = useState('');
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (role !== 'student' || !user) return;
    apiRequest<{ unreadCount: number }>('/api/notifications')
      .then((res) => setUnreadCount(res.unreadCount))
      .catch(() => {});
  }, [role, user, location.pathname]);

  const studentNav: NavItem[] = [
    { label: 'Overview', to: '/student', icon: LayoutDashboard, end: true },
    { label: 'Explore Events', to: '/student/events', icon: Compass },
    { label: 'My Registrations', to: '/student/registrations', icon: Ticket },
    { label: 'Event Calendar', to: '/student/calendar', icon: Calendar },
    { label: 'Study Planner', to: '/student/planner', icon: CheckSquare },
    { label: 'My Certificates', to: '/student/certificates', icon: Award },
    { label: 'Saved Events', to: '/student/saved', icon: Bookmark },
    { label: 'Notifications', to: '/student/notifications', icon: Bell, badge: unreadCount },
    { label: 'Profile', to: '/student/profile', icon: User },
    { label: 'Settings', to: '/student/settings', icon: Settings },
  ];

  const adminNav: NavItem[] = [
    { label: 'Dashboard', to: '/admin', icon: LayoutDashboard, end: true },
    { label: 'Manage Events', to: '/admin/events', icon: Calendar, end: true },
    { label: 'Create Event', to: '/admin/events/new', icon: PlusCircle },
    { label: 'Manage Students', to: '/admin/students', icon: Users },
    { label: 'Registrations', to: '/admin/registrations', icon: Ticket },
    { label: 'Attendance', to: '/admin/attendance', icon: QrCode },
    { label: 'Certificates', to: '/admin/certificates', icon: Award },
    { label: 'Event Calendar', to: '/admin/calendar', icon: Compass },
    { label: 'Announcements', to: '/admin/announcements', icon: Megaphone },
    { label: 'Reports', to: '/admin/reports', icon: BarChart3 },
    { label: 'Audit Logs', to: '/admin/audit-logs', icon: ScrollText },
    { label: 'Settings', to: '/admin/settings', icon: Settings },
  ];

  const items = role === 'admin' ? adminNav : studentNav;
  const initials = (user?.fullName || 'SS')
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  const handleQuickSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = quickQuery.trim();
    if (!q) return;
    if (role === 'admin') {
      navigate(`/admin/events?q=${encodeURIComponent(q)}`);
    } else {
      navigate(`/student/events?q=${encodeURIComponent(q)}`);
    }
  };

  const renderNav = (isCollapsed: boolean) => (
    <div className="flex flex-col h-full bg-[#6B0F1A] dark:bg-[#16090B] text-[#F8EFE6]">
      <div className={`h-[68px] flex items-center border-b border-[#F8EFE6]/12 shrink-0 ${isCollapsed ? 'justify-center px-2' : 'justify-between px-5'}`}>
        <Link to="/" aria-label="ScholarSync home" className="min-w-0">
          <ScholarSyncLogo variant="dark" compact iconOnly={isCollapsed} />
        </Link>
        {!isCollapsed && (
          <button
            type="button"
            onClick={() => setCollapsed(true)}
            aria-label="Collapse sidebar"
            className="hidden lg:inline-flex p-1.5 rounded-md text-[#F8EFE6]/70 hover:text-[#F8EFE6] hover:bg-[#F8EFE6]/10 transition-colors"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
        )}
      </div>

      {isCollapsed && (
        <button
          type="button"
          onClick={() => setCollapsed(false)}
          aria-label="Expand sidebar"
          className="hidden lg:flex items-center justify-center py-2.5 text-[#F8EFE6]/70 hover:text-[#F8EFE6] hover:bg-[#F8EFE6]/10 border-b border-[#F8EFE6]/12"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
      )}

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1" aria-label={role === 'admin' ? 'Admin navigation' : 'Student navigation'}>
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              title={isCollapsed ? item.label : undefined}
              className={({ isActive }) =>
                `flex items-center rounded-lg px-3 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
                  isCollapsed ? 'justify-center' : 'gap-3'
                } ${
                  isActive
                    ? 'bg-[#F8EFE6] text-[#6B0F1A] font-semibold'
                    : 'text-[#F8EFE6]/85 hover:bg-[#F8EFE6]/12 hover:text-[#F8EFE6]'
                }`
              }
            >
              <Icon className="w-[18px] h-[18px] shrink-0" />
              {!isCollapsed && <span className="truncate flex-1">{item.label}</span>}
              {!isCollapsed && Boolean(item.badge) && (
                <span className="ml-auto inline-flex min-w-[20px] h-5 items-center justify-center rounded-full bg-[#D17B8F] px-1.5 text-[11px] font-bold text-[#3E1F1F] tabular-nums">
                  {item.badge}
                </span>
              )}
            </NavLink>
          );
        })}
      </nav>

      <div className="p-3 border-t border-[#F8EFE6]/12 shrink-0 space-y-1">
        {!isCollapsed && (
          <Link
            to="/verify"
            className="flex items-center gap-3 rounded-lg px-3 py-2 text-xs font-medium text-[#E7C9A9]/90 hover:bg-[#F8EFE6]/10 transition-colors"
          >
            <FileText className="w-4 h-4 shrink-0" />
            <span className="truncate">Verify Certificate</span>
          </Link>
        )}
        <button
          type="button"
          onClick={handleLogout}
          className={`w-full flex items-center rounded-lg px-3 py-2.5 text-sm font-medium text-[#F8EFE6]/85 hover:bg-[#F8EFE6]/12 hover:text-[#F8EFE6] transition-colors ${
            isCollapsed ? 'justify-center' : 'gap-3'
          }`}
        >
          <LogOut className="w-[18px] h-[18px] shrink-0" />
          {!isCollapsed && <span>Logout</span>}
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-canvas text-ink">
      {/* Desktop Sidebar */}
      <aside
        className={`hidden lg:block sticky top-0 h-screen shrink-0 transition-all duration-200 border-r border-[#530A13]/40 no-print ${
          collapsed ? 'w-[72px]' : 'w-[252px]'
        }`}
      >
        {renderNav(collapsed)}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden no-print">
          <div className="absolute inset-0 bg-[#231010]/60" onClick={() => setMobileOpen(false)} />
          <div className="absolute left-0 top-0 bottom-0 w-[268px] max-w-[85vw] shadow-2xl">
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              aria-label="Close navigation menu"
              className="absolute right-3 top-4 z-10 p-1.5 rounded-md text-[#F8EFE6]/80 hover:text-[#F8EFE6]"
            >
              <X className="w-5 h-5" />
            </button>
            {renderNav(false)}
          </div>
        </div>
      )}

      {/* Main workspace */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 h-[68px] border-b border-hairline bg-canvas/95 backdrop-blur px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4 no-print">
          <div className="flex items-center gap-3 flex-1 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 rounded-lg border border-hairline text-ink"
            >
              <Menu className="w-5 h-5" />
            </button>
            <form onSubmit={handleQuickSearch} className="relative max-w-md w-full hidden sm:block">
              <Search className="w-4 h-4 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={quickQuery}
                onChange={(e) => setQuickQuery(e.target.value)}
                placeholder={role === 'admin' ? 'Search events...' : 'Search academic events...'}
                className="w-full rounded-lg border border-hairline bg-surface pl-9 pr-4 py-2 text-sm text-ink placeholder:text-ink-muted focus:border-[#6B0F1A] focus:outline-none"
              />
            </form>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle color theme"
              className="p-2 rounded-lg border border-hairline text-ink-secondary hover:text-ink hover:bg-surface-muted transition-colors"
            >
              {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
            </button>

            {role === 'student' && (
              <Link
                to="/student/notifications"
                aria-label="View notifications"
                className="relative p-2 rounded-lg border border-hairline text-ink-secondary hover:text-ink hover:bg-surface-muted transition-colors"
              >
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 inline-flex min-w-[16px] h-4 items-center justify-center rounded-full bg-[#6B0F1A] px-1 text-[10px] font-bold text-[#F8EFE6] tabular-nums">
                    {unreadCount}
                  </span>
                )}
              </Link>
            )}

            <Link
              to={role === 'admin' ? '/admin/settings' : '/student/profile'}
              className="flex items-center gap-2.5 pl-1 pr-2 py-1 rounded-lg hover:bg-surface-muted transition-colors"
            >
              <span className="w-8 h-8 rounded-full bg-[#6B0F1A] text-[#F8EFE6] flex items-center justify-center text-xs font-bold shrink-0">
                {initials}
              </span>
              <span className="hidden md:block text-left leading-tight">
                <span className="block text-xs font-semibold text-ink max-w-[140px] truncate">
                  {user?.fullName || 'Scholar'}
                </span>
                <span className="block text-[11px] text-ink-muted capitalize">
                  {role === 'admin' ? 'Administrator' : `Sem ${user?.semester || 1} · Student`}
                </span>
              </span>
            </Link>
          </div>
        </header>

        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 sm:py-8 max-w-[1360px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
