import { useState } from 'react';
import {
  AlertTriangle,
  CalendarX2,
  CheckCircle2,
  Clock,
  XCircle,
} from 'lucide-react';
import { formatRoomDisplay } from '../data/initialData';
import { analyzeLeaveImpact } from '../lib/leaveAnalysis';
import {
  DisruptionConstraint,
  LeaveImpactAnalysis,
  LeaveRequest,
  TimetableEntry,
} from '../types/timetable';

interface LeaveRequestsViewProps {
  requests: LeaveRequest[];
  timetable: TimetableEntry[];
  constraints: DisruptionConstraint[];
  onDecide: (
    request: LeaveRequest,
    decision: 'approved' | 'rejected',
    adminNote: string,
    impact: LeaveImpactAnalysis
  ) => Promise<void>;
}

export function LeaveRequestsView({
  requests,
  timetable,
  constraints,
  onDecide,
}: LeaveRequestsViewProps) {
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);

  const pending = requests.filter((r) => r.status === 'pending');
  const crucialPending = pending.filter(
    (r) => analyzeLeaveImpact(timetable, constraints, r).isCrucialDay
  );

  const handleDecision = async (
    request: LeaveRequest,
    decision: 'approved' | 'rejected',
    impact: LeaveImpactAnalysis
  ) => {
    setBusyId(request.id);
    try {
      await onDecide(request, decision, notes[request.id] ?? '', impact);
    } finally {
      setBusyId(null);
    }
  };

  if (requests.length === 0) {
    return (
      <section className="rounded-xl border border-slate-200 bg-white px-6 py-16 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-lg bg-slate-100 text-slate-500">
          <CalendarX2 className="h-6 w-6" />
        </div>
        <h2 className="mt-4 text-base font-semibold text-slate-900">
          No leave requests yet
        </h2>
        <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-500">
          When a faculty member or teacher submits an absence notice from their profile, it will appear here with automatic substitute suggestions and crucial-day warnings.
        </p>
      </section>
    );
  }

  return (
    <div className="space-y-5">
      {crucialPending.length > 0 && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 px-5 py-4 text-sm text-red-900"
        >
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
          <div>
            <div className="font-semibold">
              Crucial day alert: {crucialPending.length} pending leave request(s) have no substitute teacher available
            </div>
            <p className="mt-0.5 text-xs text-red-800">
              Review the affected classes below before choosing whether to approve or reject.
            </p>
          </div>
        </div>
      )}

      {requests.map((request) => {
        const isPending = request.status === 'pending';
        const impact = isPending
          ? analyzeLeaveImpact(timetable, constraints, request)
          : null;
        const summaryItems = isPending ? impact?.proposals ?? [] : request.resolutionSummary ?? [];
        const isCrucial = isPending ? Boolean(impact?.isCrucialDay) : Boolean(request.isCrucialDay);
        const busy = busyId === request.id;

        return (
          <article
            key={request.id}
            className={`rounded-xl border bg-white p-5 sm:p-6 ${
              isPending && isCrucial ? 'border-red-300' : 'border-slate-200'
            }`}
          >
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-base font-semibold text-slate-900">
                    {request.facultyName} Sir — Leave Request
                  </h3>
                  <span className="rounded bg-slate-100 px-2 py-0.5 text-xs font-medium capitalize text-slate-600">
                    Submitted by {request.submittedByName} ({request.submittedByRole})
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-500 tabular-nums">
                  {request.date} · Period {request.timeLabel} · Submitted at {request.createdAt}
                </p>
                <p className="mt-2 text-sm text-slate-700">
                  <span className="font-medium text-slate-900">Reason: </span>
                  {request.reason}
                </p>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                {isPending && isCrucial && (
                  <span className="inline-flex items-center gap-1 rounded-md bg-red-100 px-2.5 py-1 text-xs font-semibold text-red-700">
                    <AlertTriangle className="h-3.5 w-3.5" />
                    Crucial Day
                  </span>
                )}
                {request.status === 'pending' && (
                  <span className="inline-flex items-center gap-1 rounded-md bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-800">
                    <Clock className="h-3.5 w-3.5" />
                    Pending Review
                  </span>
                )}
                {request.status === 'approved' && (
                  <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Approved
                  </span>
                )}
                {request.status === 'rejected' && (
                  <span className="inline-flex items-center gap-1 rounded-md bg-red-50 px-2.5 py-1 text-xs font-medium text-red-700">
                    <XCircle className="h-3.5 w-3.5" />
                    Rejected
                  </span>
                )}
              </div>
            </div>

            <div className="mt-4 space-y-3">
              <div className="text-xs font-semibold text-slate-600">
                {isPending
                  ? 'Automatic substitute check & why chosen'
                  : 'Decision outcome & substitution details'}
              </div>

              {summaryItems.length === 0 ? (
                <div className="rounded-lg bg-slate-50 px-4 py-3 text-sm text-slate-600">
                  No scheduled classes are affected during {request.timeLabel}. Approving will record {request.facultyName} as unavailable.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {summaryItems.map((item, idx) => (
                    <div
                      key={`${request.id}-item-${idx}`}
                      className={`rounded-lg border px-4 py-3 text-sm ${
                        item.hasSubstitute
                          ? 'border-emerald-200 bg-emerald-50/70'
                          : 'border-red-200 bg-red-50/70'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-semibold text-slate-900">
                          {item.className} {item.subject}{' '}
                          <span className="font-mono text-xs font-normal text-slate-600 tabular-nums">
                            ({item.timeLabel} · {formatRoomDisplay(item.room)})
                          </span>
                        </span>
                        <span
                          className={`text-xs font-semibold ${
                            item.hasSubstitute ? 'text-emerald-800' : 'text-red-700'
                          }`}
                        >
                          {item.hasSubstitute && item.substituteFaculty
                            ? `Substitute: ${item.substituteFaculty}`
                            : 'No substitute available'}
                        </span>
                      </div>
                      <p
                        className={`mt-1.5 text-xs leading-relaxed ${
                          item.hasSubstitute ? 'text-emerald-900' : 'text-red-800'
                        }`}
                      >
                        <strong className="font-semibold">
                          {item.hasSubstitute ? 'Why chosen: ' : 'Why unavailable: '}
                        </strong>
                        {item.reason}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {isPending && impact ? (
              <div className="mt-5 flex flex-col gap-3 border-t border-slate-100 pt-4 sm:flex-row sm:items-end">
                <div className="flex-1">
                  <label
                    htmlFor={`note-${request.id}`}
                    className="mb-1 block text-xs font-medium text-slate-600"
                  >
                    Admin note (optional — shown to teacher)
                  </label>
                  <input
                    id={`note-${request.id}`}
                    type="text"
                    value={notes[request.id] ?? ''}
                    onChange={(e) =>
                      setNotes((prev) => ({ ...prev, [request.id]: e.target.value }))
                    }
                    placeholder={
                      impact.isCrucialDay
                        ? 'e.g. Crucial lab day — please reschedule if possible'
                        : 'e.g. Approved, substitute teacher informed'
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/15"
                  />
                </div>
                <div className="flex shrink-0 flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleDecision(request, 'rejected', impact)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-white px-4 py-2 text-sm font-semibold text-red-700 transition-colors hover:bg-red-50 disabled:opacity-50"
                  >
                    <XCircle className="h-4 w-4" />
                    Reject Leave
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleDecision(request, 'approved', impact)}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-sm font-semibold text-white transition-colors disabled:opacity-50 ${
                      impact.isCrucialDay
                        ? 'bg-red-600 hover:bg-red-700'
                        : 'bg-emerald-600 hover:bg-emerald-700'
                    }`}
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    {impact.isCrucialDay
                      ? 'Approve Anyway (Unresolved)'
                      : 'Approve & Substitute'}
                  </button>
                </div>
              </div>
            ) : (
              <div className="mt-4 border-t border-slate-100 pt-3 text-xs text-slate-500">
                Decided by <span className="font-medium text-slate-700">{request.decidedBy}</span> at{' '}
                <span className="tabular-nums">{request.decidedAt}</span>
                {request.adminNote && (
                  <span>
                    {' '}
                    · Note: <span className="text-slate-700">“{request.adminNote}”</span>
                  </span>
                )}
              </div>
            )}
          </article>
        );
      })}
    </div>
  );
}
