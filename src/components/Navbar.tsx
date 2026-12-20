import React from 'react';
import {
  Radar,
  MapPin,
  Globe,
  Crosshair,
  ArrowLeftRight,
  Search,
  Shield,
  Sun,
  Moon,
} from 'lucide-react';
import type { ActiveTab } from '../types/defense';

// Shortcut hint matches the handler in App (Cmd+K / Ctrl+K).
const SHORTCUT_LABEL =
  typeof navigator !== 'undefined' && /Mac/i.test(navigator.platform)
    ? '⌘K'
    : 'Ctrl K';

interface NavbarProps {
  activeTab: ActiveTab;
  onTabChange: (tab: ActiveTab) => void;
  onOpenSearch: () => void;
  isDark: boolean;
  onToggleTheme: () => void;
}

const NAV_ITEMS: { id: ActiveTab; label: string; icon: React.ReactNode }[] = [
  { id: 'radar', label: 'Radar', icon: <Radar className="w-4 h-4" /> },
  { id: 'map', label: 'Map', icon: <MapPin className="w-4 h-4" /> },
  { id: 'countries', label: 'Countries', icon: <Globe className="w-4 h-4" /> },
  { id: 'arsenal', label: 'Arsenal', icon: <Crosshair className="w-4 h-4" /> },
  {
    id: 'compare',
    label: 'Compare',
    icon: <ArrowLeftRight className="w-4 h-4" />,
  },
];

export const Navbar: React.FC<NavbarProps> = ({
  activeTab,
  onTabChange,
  onOpenSearch,
  isDark,
  onToggleTheme,
}) => {
  return (
    <>
      {/* Top Minimal Spatial Nav */}
      <header className="w-full px-4 sm:px-8 pt-4 pb-3 border-b border-slate-200/60 dark:border-white/[0.07]">
        <div className="flex items-center justify-between gap-4">
          {/* Left: Brand + Clean Nav Links */}
          <div className="flex items-center gap-5 lg:gap-7">
            <button
              onClick={() => onTabChange('radar')}
              className="flex items-center gap-2.5 text-left group cursor-pointer"
            >
              <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-indigo-500 to-sky-500 flex items-center justify-center text-white shadow-md shadow-indigo-500/20">
                <Shield className="w-4 h-4" />
              </div>
              <span className="font-bold tracking-tight text-base text-slate-900 dark:text-white">
                Aegis
                <span className="text-indigo-500 dark:text-indigo-400">
                  Intel
                </span>
              </span>
            </button>

            {/* Desktop Clean Navigation Links */}
            <nav className="hidden md:flex items-center gap-1">
              {NAV_ITEMS.map((item) => {
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => onTabChange(item.id)}
                    className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs sm:text-sm font-medium transition cursor-pointer ${
                      isActive
                        ? 'bg-white dark:bg-white/10 text-slate-900 dark:text-white shadow-sm'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-white/50 dark:hover:bg-white/[0.05]'
                    }`}
                  >
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </div>

          {/* Right: Search Input Pill + Theme Toggle */}
          <div className="flex items-center gap-2.5">
            <button
              onClick={onOpenSearch}
              aria-label="Open search"
              className="flex items-center justify-center sm:justify-between gap-3 w-9 h-9 sm:w-64 sm:h-auto px-0 sm:px-3.5 py-0 sm:py-2 rounded-full bg-white/80 dark:bg-white/[0.05] hover:bg-white dark:hover:bg-white/[0.08] border border-slate-200/80 dark:border-white/10 text-slate-500 dark:text-slate-400 text-xs transition cursor-pointer shadow-xs"
            >
              <span className="hidden sm:inline truncate">
                Country, jet, deal...
              </span>
              <kbd className="hidden md:inline-flex items-center px-1.5 py-0.5 rounded-md border border-slate-300/70 dark:border-white/15 text-[10px] font-mono text-slate-500 dark:text-slate-400 shrink-0">
                {SHORTCUT_LABEL}
              </kbd>
              <Search className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 shrink-0" />
            </button>

            <button
              onClick={onToggleTheme}
              aria-label="Toggle light and dark mode"
              className="w-9 h-9 rounded-full bg-white/80 dark:bg-white/[0.05] hover:bg-white dark:hover:bg-white/[0.1] border border-slate-200/80 dark:border-white/10 flex items-center justify-center text-slate-700 dark:text-amber-300 transition cursor-pointer shadow-xs"
            >
              {isDark ? (
                <Sun className="w-4 h-4" />
              ) : (
                <Moon className="w-4 h-4" />
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Floating Glass Dock */}
      <nav className="md:hidden fixed bottom-4 left-1/2 -translate-x-1/2 z-50 w-[94%] max-w-md px-2 py-2 rounded-2xl backdrop-blur-2xl bg-white/90 dark:bg-[#0d1222]/90 border border-white dark:border-white/15 shadow-2xl">
        <div className="grid grid-cols-5 gap-1">
          {NAV_ITEMS.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => onTabChange(item.id)}
                className={`flex flex-col items-center justify-center gap-1 py-2 rounded-xl text-[11px] font-medium transition cursor-pointer ${
                  isActive
                    ? 'bg-indigo-500/12 dark:bg-indigo-500/20 text-indigo-600 dark:text-indigo-300'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
};
