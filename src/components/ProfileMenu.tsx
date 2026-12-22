import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  CalendarX2,
  ChevronDown,
  History,
  LogOut,
  Settings,
  UserPlus,
} from 'lucide-react';
import { AdminUser, NavSection } from '../types/timetable';

interface ProfileMenuProps {
  admin: AdminUser;
  pendingLeavesCount?: number;
  onNavigate: (section: NavSection) => void;
  onOpenSwitchAdmin: () => void;
  onSignOut: () => void;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'AD';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function ProfileMenu({
  admin,
  pendingLeavesCount = 0,
  onNavigate,
  onOpenSwitchAdmin,
  onSignOut,
}: ProfileMenuProps) {
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const isAdmin = admin.role === 'admin';

  useEffect(() => {
    if (!open) return;

    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const handleAction = (fn: () => void) => {
    setOpen(false);
    fn();
  };

  return (
    <div ref={menuRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-haspopup="menu"
        className="flex items-center gap-2.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-left transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB]"
      >
        <div
          aria-hidden="true"
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#0B1220] text-xs font-semibold text-white"
        >
          {getInitials(admin.name)}
        </div>
        <div className="min-w-0">
          <div className="max-w-[130px] truncate text-sm font-semibold text-slate-900 sm:max-w-[190px]">
            {admin.name}
          </div>
          <div className="text-[11px] capitalize leading-tight text-slate-500">
            {admin.role}
          </div>
        </div>
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-slate-400 transition-transform ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 z-50 mt-2 w-72 rounded-xl border border-slate-200 bg-white py-2 shadow-lg"
        >
          <div className="border-b border-slate-100 px-4 py-3">
            <div className="truncate text-sm font-semibold text-slate-900">
              {admin.name}
            </div>
            <div className="mt-0.5 truncate text-xs text-slate-500">
              {admin.email}
            </div>
            <div className="mt-1.5 inline-block rounded bg-emerald-50 px-2 py-0.5 text-[11px] font-medium capitalize text-emerald-700">
              Signed in as {admin.role}
            </div>
          </div>

          {isAdmin && (
            <div className="py-1.5">
              <button
                type="button"
                role="menuitem"
                onClick={() => handleAction(() => onNavigate('leaves'))}
                className="flex w-full items-center justify-between gap-3 px-4 py-2.5 text-left text-sm text-slate-700 hover:bg-slate-50 hover:text-slate-900"
              >
                <span className="flex items-center gap-3">
                  <CalendarX2 className="h-4 w-4 text-slate-500" />
                  Leave Requests
                </span>
                {pendingLeavesCount > 0 && (
                  <span className="rounded bg-red-100 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-red-700 tabular-nums">
                    {pendingLeavesCount}
                  </span>
                )}
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => handleAction(() => onNavigate('settings'))}
                className="flex w-full items-center gap-3 px-4 py-2.5 text-left text-sm text-slate-700 hover:bg-slate-50 hover:text-slate-900"
              >
                <Settings className="h-4 w-4 text-slate-500" />
                Settings &amp; Preferences
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => handleAction(() => onNavigate('disruption'))}
                className="flex w-full items-center gap-3 px-4 py-2.5 text-left text-sm text-slate-700 hover:bg-slate-50 hover:text-slate-900"
              >
                <AlertTriangle className="h-4 w-4 text-slate-500" />
                Disruption Centre
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => handleAction(() => onNavigate('history'))}
                className="flex w-full items-center gap-3 px-4 py-2.5 text-left text-sm text-slate-700 hover:bg-slate-50 hover:text-slate-900"
              >
                <History className="h-4 w-4 text-slate-500" />
                Resolution History
              </button>
            </div>
          )}

          <div className={`${isAdmin ? 'border-t border-slate-100' : ''} py-1.5`}>
            <button
              type="button"
              role="menuitem"
              onClick={() => handleAction(onOpenSwitchAdmin)}
              className="flex w-full items-center gap-3 px-4 py-2.5 text-left text-sm font-medium text-[#2563EB] hover:bg-blue-50/70"
            >
              <UserPlus className="h-4 w-4" />
              {isAdmin ? 'Switch / Add Profile' : 'Switch Account'}
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={() => handleAction(onSignOut)}
              className="flex w-full items-center gap-3 px-4 py-2.5 text-left text-sm font-medium text-red-700 hover:bg-red-50"
            >
              <LogOut className="h-4 w-4" />
              Sign Out
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
