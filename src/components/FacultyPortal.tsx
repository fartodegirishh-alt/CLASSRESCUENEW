import { useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Building2,
  CalendarPlus,
  CheckCircle2,
  Clock,
  Loader2,
  Monitor,
  XCircle,
} from 'lucide-react';
import {
  COLLEGE_INFO,
  FACULTY_NAMES,
  formatRoomDisplay,
  RESOURCE_CATALOG,
  SPACE_CAPACITY,
  TIME_SLOTS,
} from '../data/initialData';
import { getResourceSlotStatus } from '../lib/resolutionEngine';
import {
  AdminUser,
  DisruptionConstraint,
  LeaveRequest,
  TimetableEntry,
} from '../types/timetable';

interface FacultyPortalProps {
  user: AdminUser;
  timetable: TimetableEntry[];
  constraints: DisruptionConstraint[];
  myRequests: LeaveRequest[];
  onSubmitLeave: (payload: {
    facultyName: string;
    date: string;
    fromHour: number;
    untilHour: number;
    reason: string;
  }) => Promise<string | null>;
}

const PERIOD_OPTIONS = [
  { label: 'Full Day (10:00 AM – 1:00 PM)', from: 10, until: 13 },
  { label: '10:00 AM – 11:00 AM (10–11)', from: 10, until: 11 },
  { label: '11:00 AM – 12:00 PM (11–12)', from: 11, until: 12 },
  { label: '12:00 PM – 1:00 PM (12–1)', from: 12, until: 13 },
  { label: 'After 11:00 AM (11–1)', from: 11, until: 13 },
];

export function FacultyPortal({
  user,
  timetable,
  constraints,
  myRequests,
  onSubmitLeave,
}: FacultyPortalProps) {
  const defaultFaculty =
    user.facultyName && FACULTY_NAMES.includes(user.facultyName)
      ? user.facultyName
      : FACULTY_NAMES[0];

  const [facultyName, setFacultyName] = useState(defaultFaculty);
  const [date, setDate] = useState(COLLEGE_INFO.date);
  const [periodIdx, setPeriodIdx] = useState(0);
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const myClasses = timetable
    .filter((entry) => entry.faculty.toLowerCase() === facultyName.toLowerCase())
    .sort((a, b) => a.start - b.start);

  const labs = RESOURCE_CATALOG.filter((r) => r.type === 'laboratory');
  const rooms = RESOURCE_CATALOG.filter((r) => r.type === 'classroom');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);

    if (reason.trim().length < 3) {
      setError('Please enter a short reason for your absence.');
      return;
    }

    const period = PERIOD_OPTIONS[periodIdx] ?? PERIOD_OPTIONS[0];
    setSubmitting(true);
    const err = await onSubmitLeave({
      facultyName,
      date,
      fromHour: period.from,
      untilHour: period.until,
      reason: reason.trim(),
    });
    setSubmitting(false);

    if (err) {
      setError(err);
      return;
    }

    setReason('');
    setSuccessMsg(
      'Your leave request has been sent to the Admin. You will see the approval and substitute details below once reviewed.'
    );
  };

  return (
    <div className="space-y-6">
      <section className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <span className="inline-block rounded-md bg-blue-50 px-2.5 py-0.5 text-xs font-medium capitalize text-[#2563EB]">
              {user.role} Portal
            </span>
            <h2 className="mt-2 text-2xl font-semibold tracking-tight text-slate-900">
              Welcome, {user.name}
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              View your assigned classes, check current labs &amp; classrooms, or inform the Admin if you will be absent.
            </p>
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-right">
            <div className="text-xs text-slate-500">Assigned classes today</div>
            <div className="mt-0.5 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
              {myClasses.length}
            </div>
          </div>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-slate-200 bg-white p-6">
          <div className="flex items-center gap-2.5 border-b border-slate-100 pb-4">
            <CalendarPlus className="h-5 w-5 text-[#2563EB]" />
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                Report Absence / Request Leave
              </h3>
              <p className="text-xs text-slate-500">
                The Admin will be notified immediately and checked for substitute teachers.
              </p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            {error && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
                <span>{error}</span>
              </div>
            )}
            {successMsg && (
              <div
                role="status"
                className="flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-900"
              >
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                <span>{successMsg}</span>
              </div>
            )}

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="leave-faculty"
                  className="mb-1.5 block text-xs font-medium text-slate-700"
                >
                  Faculty profile
                </label>
                <select
                  id="leave-faculty"
                  value={facultyName}
                  onChange={(e) => setFacultyName(e.target.value)}
                  disabled={Boolean(user.facultyName)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/15 disabled:bg-slate-50 disabled:text-slate-600"
                >
                  {FACULTY_NAMES.map((fac) => (
                    <option key={fac} value={fac}>
                      {fac} Sir
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label
                  htmlFor="leave-date"
                  className="mb-1.5 block text-xs font-medium text-slate-700"
                >
                  Date of absence
                </label>
                <input
                  id="leave-date"
                  type="text"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm text-slate-900 focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/15"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="leave-period"
                className="mb-1.5 block text-xs font-medium text-slate-700"
              >
                Absent during
              </label>
              <select
                id="leave-period"
                value={periodIdx}
                onChange={(e) => setPeriodIdx(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/15"
              >
                {PERIOD_OPTIONS.map((opt, idx) => (
                  <option key={opt.label} value={idx}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="leave-reason"
                className="mb-1.5 block text-xs font-medium text-slate-700"
              >
                Reason for absence
              </label>
              <textarea
                id="leave-reason"
                rows={3}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="e.g. Medical appointment, conference duty, personal emergency"
                className="w-full resize-none rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/15"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#1D4ED8] disabled:opacity-60"
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              Submit Leave Request to Admin
            </button>
          </form>
        </section>

        <div className="space-y-6">
          <section className="rounded-xl border border-slate-200 bg-white p-6">
            <h3 className="text-base font-semibold text-slate-900">
              My Classes Today ({facultyName} Sir)
            </h3>
            {myClasses.length === 0 ? (
              <p className="mt-3 text-sm text-slate-500">
                No classes currently scheduled for {facultyName} today.
              </p>
            ) : (
              <ul className="mt-4 divide-y divide-slate-100">
                {myClasses.map((entry) => (
                  <li key={entry.id} className="flex items-center justify-between gap-3 py-3 text-sm">
                    <div>
                      <div className="font-semibold text-slate-900">
                        {entry.className} — {entry.subject}
                      </div>
                      <div className="mt-0.5 font-mono text-xs text-slate-500 tabular-nums">
                        {entry.timeLabel} · {formatRoomDisplay(entry.room)}
                      </div>
                    </div>
                    <span
                      className={`rounded-md px-2 py-0.5 text-xs font-medium ${
                        entry.status === 'modified'
                          ? 'bg-emerald-50 text-emerald-700'
                          : entry.status === 'unresolved'
                            ? 'bg-red-50 text-red-700'
                            : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {entry.status === 'modified'
                        ? 'Substituted'
                        : entry.status === 'unresolved'
                          ? 'Unresolved'
                          : 'Scheduled'}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="rounded-xl border border-slate-200 bg-white p-6">
            <h3 className="text-base font-semibold text-slate-900">
              My Submitted Leave Requests ({myRequests.length})
            </h3>
            {myRequests.length === 0 ? (
              <p className="mt-3 text-sm text-slate-500">
                Requests you submit will appear here with real-time approval status.
              </p>
            ) : (
              <div className="mt-4 space-y-3">
                {myRequests.map((req) => (
                  <div
                    key={req.id}
                    className="rounded-lg border border-slate-200 bg-slate-50/60 p-4 text-sm"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold text-slate-900 tabular-nums">
                        {req.date} · {req.timeLabel}
                      </span>
                      {req.status === 'pending' && (
                        <span className="inline-flex items-center gap-1 rounded bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-800">
                          <Clock className="h-3.5 w-3.5" />
                          Pending Admin
                        </span>
                      )}
                      {req.status === 'approved' && (
                        <span className="inline-flex items-center gap-1 rounded bg-emerald-100 px-2 py-0.5 text-xs font-medium text-emerald-800">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Approved
                        </span>
                      )}
                      {req.status === 'rejected' && (
                        <span className="inline-flex items-center gap-1 rounded bg-red-100 px-2 py-0.5 text-xs font-medium text-red-700">
                          <XCircle className="h-3.5 w-3.5" />
                          Rejected
                        </span>
                      )}
                    </div>
                    <p className="mt-1.5 text-xs text-slate-600">{req.reason}</p>
                    {req.isCrucialDay && req.status === 'rejected' && (
                      <div className="mt-2 flex items-center gap-1.5 text-xs font-medium text-red-700">
                        <AlertTriangle className="h-3.5 w-3.5" />
                        Crucial day — no substitute available
                      </div>
                    )}
                    {req.resolutionSummary && req.resolutionSummary.length > 0 && (
                      <div className="mt-2.5 space-y-1 border-t border-slate-200 pt-2 text-xs">
                        {req.resolutionSummary.map((s, i) => (
                          <div key={i} className="text-slate-700">
                            <strong>
                              {s.className} {s.subject}:
                            </strong>{' '}
                            {s.hasSubstitute && s.substituteFaculty
                              ? `Covered by ${s.substituteFaculty} (${s.reason})`
                              : 'No substitute available'}
                          </div>
                        ))}
                      </div>
                    )}
                    {req.adminNote && (
                      <div className="mt-2 text-xs text-slate-600">
                        <span className="font-medium text-slate-800">Admin note:</span>{' '}
                        {req.adminNote}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>

      <section className="rounded-xl border border-slate-200 bg-white p-6">
        <h3 className="text-base font-semibold text-slate-900">
          Current College Labs &amp; Classrooms
        </h3>
        <div className="mt-4 grid gap-4 md:grid-cols-2 lg:grid-cols-5">
          {[...labs, ...rooms].map((space) => {
            const cap = SPACE_CAPACITY[space.name];
            const isLab = space.type === 'laboratory';
            const isDown = TIME_SLOTS.some(
              (s) =>
                getResourceSlotStatus(space, s.id, timetable, constraints).state === 'unavailable'
            );
            return (
              <div
                key={space.name}
                className={`rounded-lg border p-4 ${
                  isDown
                    ? 'border-red-200 bg-red-50/50'
                    : 'border-slate-200 bg-slate-50/40'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-slate-900">
                    {formatRoomDisplay(space.name)}
                  </span>
                  {isLab ? (
                    <Monitor className="h-4 w-4 text-slate-400" />
                  ) : (
                    <Building2 className="h-4 w-4 text-slate-400" />
                  )}
                </div>
                <div className="mt-1 font-mono text-xs text-slate-500 tabular-nums">
                  {cap ? `${cap.capacity} ${cap.unit}` : space.type}
                </div>
                <div
                  className={`mt-2 text-xs font-medium ${
                    isDown ? 'text-red-700' : 'text-emerald-700'
                  }`}
                >
                  {isDown ? 'Unavailable' : 'Operational'}
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
