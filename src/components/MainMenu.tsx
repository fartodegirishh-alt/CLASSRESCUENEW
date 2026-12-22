import {
  AlertTriangle,
  ArrowRight,
  Building2,
  CheckCircle2,
  Monitor,
  Users,
} from 'lucide-react';
import {
  CLASS_STUDENT_COUNTS,
  formatRoomDisplay,
  RESOURCE_CATALOG,
  SPACE_CAPACITY,
  TIME_SLOTS,
  TOTAL_STUDENTS,
} from '../data/initialData';
import { getResourceSlotStatus } from '../lib/resolutionEngine';
import {
  AdminUser,
  DisruptionConstraint,
  NavSection,
  TimetableEntry,
} from '../types/timetable';

interface MainMenuProps {
  admin: AdminUser;
  timetable: TimetableEntry[];
  constraints: DisruptionConstraint[];
  totalConflicts: number;
  pendingLeavesCount: number;
  crucialLeavesCount: number;
  historyCount: number;
  onNavigate: (section: NavSection) => void;
}

export function MainMenu({
  admin,
  timetable,
  constraints,
  totalConflicts,
  pendingLeavesCount,
  crucialLeavesCount,
  historyCount,
  onNavigate,
}: MainMenuProps) {
  const modifiedCount = timetable.filter((e) => e.status === 'modified').length;
  const unresolvedCount = timetable.filter((e) => e.status === 'unresolved').length;
  const labs = RESOURCE_CATALOG.filter((r) => r.type === 'laboratory');
  const classrooms = RESOURCE_CATALOG.filter((r) => r.type === 'classroom');
  const faculty = RESOURCE_CATALOG.filter((r) => r.type === 'faculty');

  const blockedLabCount = labs.filter((lab) =>
    TIME_SLOTS.some(
      (slot) => getResourceSlotStatus(lab, slot.id, timetable, constraints).state === 'unavailable'
    )
  ).length;
  const operationalLabCount = labs.length - blockedLabCount;

  const blockedRoomCount = classrooms.filter((room) =>
    TIME_SLOTS.some(
      (slot) => getResourceSlotStatus(room, slot.id, timetable, constraints).state === 'unavailable'
    )
  ).length;
  const operationalRoomCount = classrooms.length - blockedRoomCount;

  const unavailableFacultyCount = faculty.filter((fac) =>
    TIME_SLOTS.some(
      (slot) => getResourceSlotStatus(fac, slot.id, timetable, constraints).state === 'unavailable'
    )
  ).length;

  const sortedClasses = [...timetable].sort((a, b) => {
    if (a.start !== b.start) return a.start - b.start;
    return a.className.localeCompare(b.className);
  });

  const renderSlotChips = (resource: (typeof RESOURCE_CATALOG)[number]) => (
    <div className="mt-3 grid grid-cols-3 gap-2">
      {TIME_SLOTS.map((slot) => {
        const status = getResourceSlotStatus(resource, slot.id, timetable, constraints);
        const style =
          status.state === 'unavailable'
            ? 'border-red-200 bg-red-50 text-red-700'
            : status.state === 'occupied'
              ? 'border-blue-200 bg-blue-50 text-blue-800'
              : status.state === 'free'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                : 'border-slate-200 bg-slate-50 text-slate-400';

        return (
          <div
            key={slot.id}
            className={`rounded-lg border px-2.5 py-2 text-xs ${style}`}
          >
            <div className="font-mono text-[11px] font-medium tabular-nums opacity-80">
              {slot.label}
            </div>
            <div className="mt-0.5 truncate font-semibold">
              {status.state === 'free'
                ? 'Free'
                : status.state === 'unavailable'
                  ? 'Down'
                  : status.state === 'occupied'
                    ? status.detail
                    : '—'}
            </div>
          </div>
        );
      })}
    </div>
  );

  return (
    <div className="space-y-6">
      {pendingLeavesCount > 0 && (
        <div
          role="alert"
          className={`flex flex-wrap items-center justify-between gap-4 rounded-xl border px-5 py-4 ${
            crucialLeavesCount > 0
              ? 'border-red-300 bg-red-50 text-red-900'
              : 'border-amber-200 bg-amber-50 text-amber-950'
          }`}
        >
          <div className="flex items-start gap-3">
            <AlertTriangle
              className={`mt-0.5 h-5 w-5 shrink-0 ${
                crucialLeavesCount > 0 ? 'text-red-600' : 'text-amber-600'
              }`}
            />
            <div>
              <div className="text-sm font-semibold">
                {pendingLeavesCount} pending faculty leave request(s) awaiting your decision
                {crucialLeavesCount > 0
                  ? ` — ${crucialLeavesCount} crucial day alert(s) with no substitute!`
                  : ''}
              </div>
              <p className="mt-0.5 text-xs opacity-90">
                Open Leave Requests to view substitute suggestions, why each teacher was chosen, and approve or reject.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('leaves')}
            className={`rounded-lg px-4 py-2 text-xs font-semibold text-white whitespace-nowrap ${
              crucialLeavesCount > 0
                ? 'bg-red-600 hover:bg-red-700'
                : 'bg-amber-600 hover:bg-amber-700'
            }`}
          >
            Review Leave Requests
          </button>
        </div>
      )}

      <section className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-semibold tracking-tight text-slate-900 sm:text-2xl">
              Welcome back, {admin.name}
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Live status of labs, classrooms, faculty, and students for Computer Engineering today.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => onNavigate('disruption')}
              className="inline-flex items-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#1D4ED8] whitespace-nowrap"
            >
              <AlertTriangle className="h-4 w-4" />
              Report Disruption
            </button>
            <button
              type="button"
              onClick={() => onNavigate('dashboard')}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap"
            >
              Open Dashboard
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </section>

      <section
        aria-label="Current campus situation"
        className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
      >
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Total Students Today</span>
            <Users className="h-4 w-4 text-slate-400" />
          </div>
          <div className="mt-2 font-mono text-3xl font-semibold text-slate-900 tabular-nums">
            {TOTAL_STUDENTS}
          </div>
          <div className="mt-1.5 text-xs text-slate-500 tabular-nums">
            SY-A: {CLASS_STUDENT_COUNTS['SY-A']} · SY-B: {CLASS_STUDENT_COUNTS['SY-B']}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Laboratories Working</span>
            <Monitor className="h-4 w-4 text-slate-400" />
          </div>
          <div
            className={`mt-2 font-mono text-3xl font-semibold tabular-nums ${
              blockedLabCount > 0 ? 'text-red-600' : 'text-emerald-600'
            }`}
          >
            {operationalLabCount} / {labs.length}
          </div>
          <div className="mt-1.5 text-xs text-slate-500">
            {blockedLabCount > 0
              ? `${blockedLabCount} lab currently unavailable`
              : 'All computer labs operational'}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Classrooms Working</span>
            <Building2 className="h-4 w-4 text-slate-400" />
          </div>
          <div
            className={`mt-2 font-mono text-3xl font-semibold tabular-nums ${
              blockedRoomCount > 0 ? 'text-red-600' : 'text-slate-900'
            }`}
          >
            {operationalRoomCount} / {classrooms.length}
          </div>
          <div className="mt-1.5 text-xs text-slate-500">
            {blockedRoomCount > 0
              ? `${blockedRoomCount} classroom unavailable`
              : 'Rooms 301, 302, and 303 active'}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Classes &amp; Conflicts</span>
            <CheckCircle2
              className={`h-4 w-4 ${
                totalConflicts === 0 ? 'text-emerald-600' : 'text-red-600'
              }`}
            />
          </div>
          <div className="mt-2 font-mono text-3xl font-semibold text-slate-900 tabular-nums">
            {timetable.length}
          </div>
          <div className="mt-1.5 text-xs text-slate-500 tabular-nums">
            {modifiedCount} updated · {unresolvedCount} unresolved · {totalConflicts} clash(es)
          </div>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3.5">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Current Lab Situation
              </h3>
              <p className="mt-0.5 text-xs text-slate-500">
                PC lab occupancy and availability across 10:00 AM–1:00 PM
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('timetable')}
              className="text-xs font-medium text-[#2563EB] hover:text-[#1D4ED8] whitespace-nowrap"
            >
              Full matrix
            </button>
          </div>
          <div className="mt-4 space-y-4">
            {labs.map((lab) => {
              const cap = SPACE_CAPACITY[lab.name];
              const isDown = TIME_SLOTS.some(
                (s) => getResourceSlotStatus(lab, s.id, timetable, constraints).state === 'unavailable'
              );
              return (
                <div
                  key={lab.name}
                  className="rounded-lg border border-slate-200 bg-slate-50/50 p-4"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <span className="text-sm font-semibold text-slate-900">{lab.name}</span>
                      {cap && (
                        <span className="ml-2 font-mono text-xs text-slate-500 tabular-nums">
                          {cap.capacity} {cap.unit}
                        </span>
                      )}
                    </div>
                    <span
                      className={`rounded-md px-2 py-0.5 text-xs font-medium ${
                        isDown
                          ? 'bg-red-100 text-red-700'
                          : 'bg-emerald-100 text-emerald-800'
                      }`}
                    >
                      {isDown ? 'Unavailable' : 'Working'}
                    </span>
                  </div>
                  {renderSlotChips(lab)}
                </div>
              );
            })}
          </div>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3.5">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Current Classroom Situation
              </h3>
              <p className="mt-0.5 text-xs text-slate-500">
                Room capacity and live lecture assignments
              </p>
            </div>
            <span className="text-xs text-slate-500 tabular-nums">
              {faculty.length - unavailableFacultyCount}/{faculty.length} faculty available
            </span>
          </div>
          <div className="mt-4 space-y-3">
            {classrooms.map((room) => {
              const cap = SPACE_CAPACITY[room.name];
              const isDown = TIME_SLOTS.some(
                (s) =>
                  getResourceSlotStatus(room, s.id, timetable, constraints).state === 'unavailable'
              );
              return (
                <div
                  key={room.name}
                  className="rounded-lg border border-slate-200 bg-slate-50/50 p-3.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <span className="text-sm font-semibold text-slate-900">
                        {formatRoomDisplay(room.name)}
                      </span>
                      {cap && (
                        <span className="ml-2 font-mono text-xs text-slate-500 tabular-nums">
                          {cap.capacity} {cap.unit}
                        </span>
                      )}
                    </div>
                    <span
                      className={`rounded-md px-2 py-0.5 text-xs font-medium ${
                        isDown
                          ? 'bg-red-100 text-red-700'
                          : 'bg-emerald-100 text-emerald-800'
                      }`}
                    >
                      {isDown ? 'Unavailable' : 'Ready'}
                    </span>
                  </div>
                  {renderSlotChips(room)}
                </div>
              );
            })}
          </div>
        </section>
      </div>

      <section className="rounded-xl border border-slate-200 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-4">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              Today&apos;s Classes &amp; Student Headcount
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              Live snapshot of all {timetable.length} scheduled sessions · {historyCount} recorded change(s)
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('timetable')}
            className="inline-flex items-center gap-1 text-xs font-medium text-[#2563EB] hover:text-[#1D4ED8] whitespace-nowrap"
          >
            Open Timetable
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold text-slate-500">
                <th className="py-3 pl-5 pr-3">Time</th>
                <th className="px-3 py-3">Class</th>
                <th className="px-3 py-3">Students</th>
                <th className="px-3 py-3">Subject</th>
                <th className="px-3 py-3">Faculty</th>
                <th className="px-3 py-3">Room / Lab</th>
                <th className="py-3 pl-3 pr-5 text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {sortedClasses.map((entry) => {
                const isMod = entry.status === 'modified';
                const isUnres = entry.status === 'unresolved';
                return (
                  <tr
                    key={entry.id}
                    className={
                      isUnres
                        ? 'bg-red-50/70'
                        : isMod
                          ? 'bg-emerald-50/70'
                          : 'bg-white'
                    }
                  >
                    <td className="py-3 pl-5 pr-3 font-mono text-xs font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                      {entry.timeLabel}
                    </td>
                    <td className="px-3 py-3 font-semibold text-slate-900 whitespace-nowrap">
                      {entry.className}
                    </td>
                    <td className="px-3 py-3 font-mono text-xs text-slate-700 tabular-nums whitespace-nowrap">
                      {CLASS_STUDENT_COUNTS[entry.className] ?? 0} students
                    </td>
                    <td className="px-3 py-3 font-medium text-slate-900 whitespace-nowrap">
                      {entry.subject}
                    </td>
                    <td className="px-3 py-3 text-slate-700 whitespace-nowrap">
                      {entry.faculty}
                    </td>
                    <td className="px-3 py-3 font-mono text-xs text-slate-700 tabular-nums whitespace-nowrap">
                      {formatRoomDisplay(entry.room)}
                    </td>
                    <td className="py-3 pl-3 pr-5 text-right whitespace-nowrap">
                      <span
                        className={`rounded-md px-2 py-0.5 text-xs font-medium ${
                          isUnres
                            ? 'bg-red-100 text-red-700'
                            : isMod
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {isUnres ? 'Unresolved' : isMod ? 'Modified' : 'Normal'}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
