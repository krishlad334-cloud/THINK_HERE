import React from 'react';
import { Menu, Moon, Sun } from 'lucide-react';
import { useApp } from '../../context/useApp';
import Logo from './Logo';
import NotificationDropdown from './NotificationDropdown';
import ProfileDropdown from './ProfileDropdown';

export default function Navbar({ onToggleSidebar, onGoToLanding }) {
  const { role, setActiveTab, workspaceTheme, toggleWorkspaceTheme } = useApp();
  const isDark = workspaceTheme === 'dark';

  return (
    <header className="sticky top-0 z-40 w-full h-14 sm:h-16 bg-white border-b border-slate-200/80 shadow-[0_1px_2px_rgba(0,0,0,0.03)] flex-shrink-0">
      <div className="w-full px-3 sm:px-6 h-full flex items-center justify-between gap-2 sm:gap-4">
        <div className="flex items-center gap-1.5 sm:gap-3 flex-shrink-0 min-w-0">
          <button
            onClick={onToggleSidebar}
            className="p-2 -ml-1 sm:ml-0 rounded-xl text-slate-500 hover:text-slate-800 hover:bg-slate-100 lg:hidden cursor-pointer transition-colors"
            aria-label="Toggle menu"
          >
            <Menu className="w-5 h-5" />
          </button>

          <div
            onClick={onGoToLanding || (() => setActiveTab(role === 'consultant' ? 'browse_thoughts' : 'chat'))}
            className="cursor-pointer min-w-0"
            title="Return to Home"
          >
            <div className="sm:hidden">
              <Logo size="sm" showTagline={false} dark={isDark} />
            </div>
            <div className="hidden sm:block">
              <Logo size="md" showTagline={false} dark={isDark} />
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2.5 flex-shrink-0">
          <button
            type="button"
            onClick={toggleWorkspaceTheme}
            className="p-2 rounded-xl text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
            title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            aria-label={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
          >
            {isDark ? (
              <Sun className="w-4.5 h-4.5 text-[#FACC15]" />
            ) : (
              <Moon className="w-4.5 h-4.5 text-slate-600" />
            )}
          </button>

          <NotificationDropdown />

          <div className="block">
            <ProfileDropdown onGoToLanding={onGoToLanding} />
          </div>
        </div>
      </div>
    </header>
  );
}
