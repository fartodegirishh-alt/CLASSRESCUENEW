import {
  AlertTriangle,
  CalendarClock,
  CalendarX2,
  History,
  Home,
  LayoutDashboard,
  Settings,
} from 'lucide-react';
import { NavSection } from '../types/timetable';

interface TopNavProps {
  activeSection: NavSection;
  onSelectSection: (section: NavSection) => void;
  activeDisruptionsCount: number;
  pendingLeavesCount: number;
  historyCount: number;
}

const NAV_ITEMS: Array<{
  id: NavSection;
  label: string;
  icon: typeof LayoutDashboard;
}> = [
  { id: 'menu', label: 'Main Menu', icon: Home },
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'timetable', label: "Today's Timetable", icon: CalendarClock },
  { id: 'disruption', label: 'Disruption Centre', icon: AlertTriangle },
  { id: 'leaves', label: 'Leave Requests', icon: CalendarX2 },
  { id: 'history', label: 'Resolution History', icon: History },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export function TopNav({
  activeSection,
  onSelectSection,
  activeDisruptionsCount,
  pendingLeavesCount,
  historyCount,
}: TopNavProps) {
  return (
    <nav
      aria-label="Main navigation"
      className="flex items-center gap-1 overflow-x-auto border-t border-slate-200/80 py-2"
    >
      {NAV_ITEMS.map((item) => {
        const Icon = item.icon;
        const isActive = activeSection === item.id;
        const count =
          item.id === 'disruption'
            ? activeDisruptionsCount
            : item.id === 'leaves'
              ? pendingLeavesCount
              : item.id === 'history'
                ? historyCount
                : 0;

        return (
          <button
            key={item.id}
            type="button"
            onClick={() => onSelectSection(item.id)}
            className={`inline-flex shrink-0 items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium transition-colors whitespace-nowrap ${
              isActive
                ? 'bg-[#0B1220] text-white'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            <Icon
              className={`h-4 w-4 shrink-0 ${
                isActive ? 'text-[#60A5FA]' : 'text-slate-400'
              }`}
            />
            <span>{item.label}</span>
            {count > 0 && (
              <span
                className={`rounded px-1.5 py-0.5 font-mono text-[11px] leading-none tabular-nums ${
                  item.id === 'disruption' || item.id === 'leaves'
                    ? isActive
                      ? 'bg-red-500/25 text-red-100'
                      : 'bg-red-50 text-red-700'
                    : isActive
                      ? 'bg-slate-700 text-slate-200'
                      : 'bg-slate-100 text-slate-600'
                }`}
              >
                {count}
              </span>
            )}
          </button>
        );
      })}
    </nav>
  );
}
