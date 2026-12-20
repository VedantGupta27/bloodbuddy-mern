import React from 'react';
import { Activity, Award, BookOpen, LayoutDashboard, PlusCircle, ShieldCheck } from 'lucide-react';

/**
 * Component: Navbar
 * Purpose: Implements a 3-zone top navigation bar (Wordmark, 5 concise links, 1 CTA)
 *          plus a compact thumb-friendly mobile bottom navigation strip.
 */
export function Navbar({
  activeTab,
  onSelectTab,
  user,
  onOpenAuth,
  hasActiveMatch,
  isAdmin = false,
}) {
  const navItems = [
    { id: 'feed', label: 'Live Feed', icon: <Activity className="h-4 w-4" /> },
    { id: 'request', label: 'Request Blood', icon: <PlusCircle className="h-4 w-4" /> },
    {
      id: 'match',
      label: hasActiveMatch ? 'Match Room' : 'Live Match',
      icon: <Activity className="h-4 w-4" />,
    },
    { id: 'dashboard', label: 'Dashboard', icon: <LayoutDashboard className="h-4 w-4" /> },
    { id: 'leaderboard', label: 'Leaderboard', icon: <Award className="h-4 w-4" /> },
    // Admin-only tabs (the server also refuses these actions for anyone else)
    { id: 'docs', label: 'Report Notes', icon: <BookOpen className="h-4 w-4" />, adminOnly: true },
    { id: 'admin', label: 'Admin', icon: <ShieldCheck className="h-4 w-4" />, adminOnly: true },
  ];
  const desktopLinks = navItems.filter((item) => !item.adminOnly || isAdmin);
  const mobileLinks = isAdmin
    ? [navItems[0], navItems[1], navItems[2], navItems[3], navItems[6]]
    : navItems.slice(0, 5);
  return (
    <>
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-8 px-4 py-3.5 sm:px-6">
          {/* Zone 1: Single-line Brand Wordmark */}
          <button
            type="button"
            onClick={() => onSelectTab('feed')}
            className="font-display text-lg font-extrabold tracking-tight text-slate-900 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-red-600"
          >
            <span className="text-red-600">Blood</span> Buddy
          </button>

          {/* Zone 2: Concise single-line navigation links */}
          <nav
            aria-label="Primary Navigation"
            className="hidden lg:flex items-center gap-6 text-sm font-medium text-slate-600"
          >
            {desktopLinks.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectTab(item.id)}
                  className={`whitespace-nowrap shrink-0 border-b-2 py-1 transition-colors ${
                    isActive
                      ? 'border-red-600 font-semibold text-slate-900'
                      : 'border-transparent hover:border-slate-300 hover:text-slate-900'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Single primary action */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={onOpenAuth}
              className="min-h-[40px] rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-slate-800 whitespace-nowrap shrink-0"
            >
              {user ? `${user.bloodGroup} · ${user.name.split(' ')[0]}` : 'Sign In'}
            </button>
          </div>
        </div>
      </header>

      {/* Mobile bottom tab navigation (kept compact under 15% viewport height) */}
      <nav
        aria-label="Mobile Navigation"
        className="fixed bottom-0 left-0 right-0 z-30 grid grid-cols-5 border-t border-slate-200 bg-white/95 backdrop-blur-md lg:hidden"
      >
        {mobileLinks.map((item) => {
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              className={`flex min-h-[52px] flex-col items-center justify-center gap-0.5 px-1 text-[10px] font-medium ${isActive ? 'text-red-600' : 'text-slate-500'}`}
            >
              {item.icon}
              <span className="truncate max-w-full">{item.label}</span>
            </button>
          );
        })}
      </nav>
    </>
  );
}
