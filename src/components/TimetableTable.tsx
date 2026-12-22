import { AlertCircle, CheckCircle2, Clock } from 'lucide-react';
import { formatRoomDisplay } from '../data/initialData';
import { TimetableEntry } from '../types/timetable';

interface TimetableTableProps {
  entries: TimetableEntry[];
  compact?: boolean;
}

export function TimetableTable({ entries, compact = false }: TimetableTableProps) {
  const sortedEntries = [...entries].sort((a, b) => {
    if (a.start !== b.start) return a.start - b.start;
    return a.className.localeCompare(b.className);
  });

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[660px] border-collapse text-left">
        <thead>
          <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold text-slate-500">
            <th className="py-3 pl-5 pr-3">Time</th>
            <th className="px-3 py-3">Class</th>
            <th className="px-3 py-3">Subject</th>
            <th className="px-3 py-3">Faculty</th>
            <th className="px-3 py-3">Room</th>
            <th className="py-3 pl-3 pr-5 text-right">Status</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 text-sm">
          {sortedEntries.map((entry) => {
            const isModified = entry.status === 'modified';
            const isUnresolved = entry.status === 'unresolved';
            const orig = entry.originalAssignment;
            const timeChanged = orig.slotId !== entry.slotId;
            const facultyChanged = orig.faculty !== entry.faculty;
            const roomChanged = orig.room !== entry.room;

            const rowBg = isUnresolved
              ? 'bg-red-50/70 hover:bg-red-50'
              : isModified
                ? 'bg-emerald-50/70 hover:bg-emerald-50'
                : 'bg-white hover:bg-slate-50/70';

            return (
              <tr key={entry.id} className={`transition-colors ${rowBg}`}>
                <td className="py-3.5 pl-5 pr-3 align-top">
                  <div className="font-mono text-[13px] font-medium text-slate-900 tabular-nums whitespace-nowrap">
                    {entry.timeLabel}
                  </div>
                  {isModified && timeChanged && (
                    <div className="mt-0.5 font-mono text-[11px] text-slate-500 line-through tabular-nums whitespace-nowrap">
                      {orig.timeLabel}
                    </div>
                  )}
                </td>

                <td className="px-3 py-3.5 align-top font-semibold text-slate-900 whitespace-nowrap">
                  {entry.className}
                </td>

                <td className="px-3 py-3.5 align-top">
                  <div className="font-medium text-slate-900 whitespace-nowrap">
                    {entry.subject}
                  </div>
                  {!compact && entry.isLab && (
                    <div className="mt-0.5 text-[11px] text-slate-500">
                      Laboratory session
                    </div>
                  )}
                  {isModified && entry.lastModifiedReason && (
                    <div className="mt-1 max-w-sm text-xs leading-relaxed text-emerald-800">
                      {entry.lastModifiedReason}
                    </div>
                  )}
                  {isUnresolved && entry.lastModifiedReason && (
                    <div className="mt-1 max-w-sm text-xs leading-relaxed text-red-700">
                      {entry.lastModifiedReason}
                    </div>
                  )}
                </td>

                <td className="px-3 py-3.5 align-top">
                  <div
                    className={`whitespace-nowrap ${
                      facultyChanged ? 'font-semibold text-emerald-800' : 'text-slate-700'
                    }`}
                  >
                    {entry.faculty}
                  </div>
                  {isModified && facultyChanged && (
                    <div className="mt-0.5 text-[11px] text-slate-500 line-through whitespace-nowrap">
                      {orig.faculty}
                    </div>
                  )}
                </td>

                <td className="px-3 py-3.5 align-top">
                  <div
                    className={`font-mono text-[13px] whitespace-nowrap tabular-nums ${
                      roomChanged ? 'font-semibold text-emerald-800' : 'text-slate-700'
                    }`}
                  >
                    {formatRoomDisplay(entry.room)}
                  </div>
                  {isModified && roomChanged && (
                    <div className="mt-0.5 font-mono text-[11px] text-slate-500 line-through whitespace-nowrap tabular-nums">
                      {formatRoomDisplay(orig.room)}
                    </div>
                  )}
                </td>

                <td className="py-3.5 pl-3 pr-5 align-top text-right whitespace-nowrap">
                  {isUnresolved ? (
                    <span className="inline-flex items-center gap-1.5 rounded-md bg-red-100 px-2.5 py-1 text-xs font-medium text-red-700">
                      <AlertCircle className="h-3.5 w-3.5" />
                      Unresolved
                    </span>
                  ) : isModified ? (
                    <span className="inline-flex items-center gap-1.5 rounded-md bg-emerald-100 px-2.5 py-1 text-xs font-medium text-emerald-800">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Modified
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 rounded-md bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600">
                      <Clock className="h-3.5 w-3.5" />
                      Normal
                    </span>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
