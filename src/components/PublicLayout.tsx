import { Globe, Mail, Menu, Moon, Share2, Sun, X } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.tsx';
import { useTheme } from '../context/ThemeContext.tsx';
import { apiRequest } from '../lib/api.ts';
import type { AcademicEvent } from '../types.ts';
import { ScholarSyncLogo } from './ScholarSyncLogo.tsx';

const NAV_LINKS = [
  { label: 'Home', to: '/' },
  { label: 'Explore Events', to: '/events' },
  { label: 'Calendar', to: '/calendar' },
  { label: 'About', to: '/about' },
  { label: 'Contact', to: '/contact' },
];

export function PublicLayout({ children }: { children: React.ReactNode }) {
  const { theme, toggleTheme } = useTheme();
  const { user } = useAuth();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [footerEvents, setFooterEvents] = useState<AcademicEvent[]>([]);
  const location = useLocation();

  useEffect(() => {
    setDrawerOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 18);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    apiRequest<{ events: AcademicEvent[] }>('/api/events?sort=upcoming')
      .then((res) => setFooterEvents(res.events.filter((e) => e.status === 'published').slice(0, 5)))
      .catch(() => {});
  }, []);

  const dashboardHref = user?.role === 'admin' ? '/admin' : '/student';

  return (
    <div className="min-h-screen flex flex-col bg-canvas text-ink">
      {/* Sticky top navigation bar */}
      <header
        className={`sticky top-0 z-40 transition-colors duration-200 border-b ${
          scrolled
            ? 'bg-canvas/95 backdrop-blur border-hairline shadow-xs'
            : 'bg-canvas border-hairline/60'
        }`}
      >
        <div className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8 h-[68px] flex items-center justify-between gap-6">
          <Link to="/" aria-label="ScholarSync home" className="shrink-0">
            <ScholarSyncLogo compact />
          </Link>

          <nav className="hidden lg:flex items-center gap-7" aria-label="Primary navigation">
            {NAV_LINKS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) =>
                  `text-sm font-medium whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                    isActive
                      ? 'text-[#6B0F1A] dark:text-[#E7C9A9] border-[#6B0F1A] dark:border-[#E7C9A9]'
                      : 'text-ink-secondary border-transparent hover:text-[#6B0F1A] dark:hover:text-[#F8EFE6]'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          <div className="hidden lg:flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}
              className="p-2 rounded-lg border border-hairline text-ink-secondary hover:text-ink hover:bg-surface-muted transition-colors"
            >
              {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
            </button>
            {user ? (
              <Link
                to={dashboardHref}
                className="rounded-lg bg-[#6B0F1A] px-4 py-2 text-sm font-semibold text-[#F8EFE6] hover:bg-[#530A13] transition-colors whitespace-nowrap shrink-0"
              >
                {user.role === 'admin' ? 'Admin Portal' : 'My Dashboard'}
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className="rounded-lg border border-hairline bg-surface px-4 py-2 text-sm font-medium text-ink hover:bg-surface-muted transition-colors whitespace-nowrap shrink-0"
                >
                  Login
                </Link>
                <Link
                  to="/register"
                  className="rounded-lg bg-[#6B0F1A] px-4 py-2 text-sm font-semibold text-[#F8EFE6] hover:bg-[#530A13] transition-colors whitespace-nowrap shrink-0"
                >
                  Get Started
                </Link>
              </>
            )}
          </div>

          <div className="flex lg:hidden items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle color theme"
              className="p-2 rounded-lg border border-hairline text-ink-secondary"
            >
              {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open menu"
              className="p-2 rounded-lg border border-hairline text-ink"
            >
              <Menu className="w-5 h-5" />
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Navigation Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-[#231010]/60" onClick={() => setDrawerOpen(false)} />
          <div className="absolute right-0 top-0 bottom-0 w-72 max-w-[85vw] bg-canvas border-l border-hairline p-6 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between pb-5 border-b border-hairline">
                <ScholarSyncLogo compact />
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  aria-label="Close menu"
                  className="p-1.5 text-ink-secondary hover:text-ink"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <nav className="mt-6 flex flex-col gap-1">
                {NAV_LINKS.map((item) => (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.to === '/'}
                    className={({ isActive }) =>
                      `rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                        isActive
                          ? 'bg-[#6B0F1A] text-[#F8EFE6]'
                          : 'text-ink-secondary hover:bg-surface-muted hover:text-ink'
                      }`
                    }
                  >
                    {item.label}
                  </NavLink>
                ))}
                <Link
                  to="/verify"
                  className="rounded-lg px-3 py-2.5 text-sm font-medium text-ink-secondary hover:bg-surface-muted hover:text-ink"
                >
                  Verify Certificate
                </Link>
              </nav>
            </div>
            <div className="space-y-2.5 pt-5 border-t border-hairline">
              {user ? (
                <Link
                  to={dashboardHref}
                  className="block w-full text-center rounded-lg bg-[#6B0F1A] px-4 py-2.5 text-sm font-semibold text-[#F8EFE6]"
                >
                  Go to {user.role === 'admin' ? 'Admin Portal' : 'Dashboard'}
                </Link>
              ) : (
                <>
                  <Link
                    to="/login"
                    className="block w-full text-center rounded-lg border border-hairline bg-surface px-4 py-2.5 text-sm font-medium text-ink"
                  >
                    Login
                  </Link>
                  <Link
                    to="/register"
                    className="block w-full text-center rounded-lg bg-[#6B0F1A] px-4 py-2.5 text-sm font-semibold text-[#F8EFE6]"
                  >
                    Get Started
                  </Link>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1">{children}</main>

      {/* Burgundy Academic Footer matching reference showcase */}
      <footer className="bg-[#460911] text-[#F8EFE6] mt-auto no-print">
        <div className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8 py-14">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-10">
            <div className="space-y-3">
              <ScholarSyncLogo variant="dark" compact />
              <p className="font-editorial italic text-sm text-[#E7C9A9]">
                Learn. Connect. Participate. Grow.
              </p>
              <p className="text-xs text-[#F8EFE6]/75 leading-relaxed max-w-xs">
                Centralized student event management connecting students, campus clubs, faculty organizers, and verified achievements.
              </p>
            </div>

            <div>
              <h3 className="font-sans text-sm font-semibold text-[#E7C9A9] mb-3.5">Main Events</h3>
              <ul className="space-y-2 text-sm text-[#F8EFE6]/80">
                {footerEvents.length > 0 ? (
                  footerEvents.map((ev) => (
                    <li key={ev.id}>
                      <Link to={`/events/${ev.id}`} className="hover:text-[#E7C9A9] transition-colors line-clamp-1">
                        {ev.title}
                      </Link>
                    </li>
                  ))
                ) : (
                  <li>
                    <Link to="/events" className="hover:text-[#E7C9A9] transition-colors">
                      Browse All Events
                    </Link>
                  </li>
                )}
              </ul>
            </div>

            <div>
              <h3 className="font-sans text-sm font-semibold text-[#E7C9A9] mb-3.5">Quick Links</h3>
              <ul className="space-y-2 text-sm text-[#F8EFE6]/80">
                <li><Link to="/" className="hover:text-[#E7C9A9] transition-colors">Home</Link></li>
                <li><Link to="/events" className="hover:text-[#E7C9A9] transition-colors">Explore Events</Link></li>
                <li><Link to="/calendar" className="hover:text-[#E7C9A9] transition-colors">Event Calendar</Link></li>
                <li><Link to="/about" className="hover:text-[#E7C9A9] transition-colors">About ScholarSync</Link></li>
                <li><Link to="/contact" className="hover:text-[#E7C9A9] transition-colors">Contact</Link></li>
              </ul>
            </div>

            <div>
              <h3 className="font-sans text-sm font-semibold text-[#E7C9A9] mb-3.5">Resources</h3>
              <ul className="space-y-2 text-sm text-[#F8EFE6]/80">
                <li><Link to="/verify" className="hover:text-[#E7C9A9] transition-colors">Verify Certificate</Link></li>
                <li><Link to="/faq" className="hover:text-[#E7C9A9] transition-colors">FAQ</Link></li>
                <li><Link to="/privacy" className="hover:text-[#E7C9A9] transition-colors">Privacy Policy</Link></li>
                <li><Link to="/terms" className="hover:text-[#E7C9A9] transition-colors">Terms of Service</Link></li>
                <li><Link to="/login" className="hover:text-[#E7C9A9] transition-colors">Portal Login</Link></li>
              </ul>
            </div>

            <div>
              <h3 className="font-sans text-sm font-semibold text-[#E7C9A9] mb-3.5">Connect With Us</h3>
              <p className="text-sm text-[#F8EFE6]/80 mb-3">
                Student Events Office<br />
                events@scholarsync.edu
              </p>
              <div className="flex items-center gap-3">
                <Link
                  to="/contact"
                  aria-label="Email ScholarSync"
                  className="p-2 rounded-lg bg-[#6B0F1A] text-[#F8EFE6] hover:bg-[#87202D] transition-colors"
                >
                  <Mail className="w-4 h-4" />
                </Link>
                <Link
                  to="/about"
                  aria-label="ScholarSync website"
                  className="p-2 rounded-lg bg-[#6B0F1A] text-[#F8EFE6] hover:bg-[#87202D] transition-colors"
                >
                  <Globe className="w-4 h-4" />
                </Link>
                <Link
                  to="/verify"
                  aria-label="Share verification portal"
                  className="p-2 rounded-lg bg-[#6B0F1A] text-[#F8EFE6] hover:bg-[#87202D] transition-colors"
                >
                  <Share2 className="w-4 h-4" />
                </Link>
              </div>
            </div>
          </div>

          <div className="mt-12 pt-6 border-t border-[#F8EFE6]/15 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#F8EFE6]/70">
            <p>© {new Date().getFullYear()} ScholarSync. All rights reserved.</p>
            <p>Demonstration preview workspace · Local file-backed records</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
