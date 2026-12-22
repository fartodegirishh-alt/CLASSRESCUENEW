import { useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  History,
} from 'lucide-react';
import { formatRoomDisplay } from '../data/initialData';
import { ResolutionHistoryItem } from '../types/timetable';

interface HistoryViewProps {
  history: ResolutionHistoryItem[];
  onRunDemoPrompt: (prompt: string) => void;
}

export function HistoryView({ history, onRunDemoPrompt }: HistoryViewProps) {
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const area = document.createElement('textarea');
      area.value = text;
      area.style.position = 'fixed';
      area.style.opacity = '0';
      document.body.appendChild(area);
      area.select();
      document.execCommand('copy');
      document.body.removeChild(area);
    }
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  if (history.length === 0) {
    return (
      <section className="rounded-xl border border-slate-200 bg-white px-6 py-16 text-center">
        <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-lg bg-slate-100 text-slate-500">
          <History className="h-5 w-5" />
        </div>
        <h2 className="mt-4 text-base font-semibold text-slate-900">
          No resolutions recorded yet
        </h2>
        <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-500">
          Submit a disruption message in the Disruption Centre or run a demo scenario to see the complete audit trail here.
        </p>
        <button
          type="button"
          onClick={() => onRunDemoPrompt('Patil sir is on leave after 11')}
          className="mt-5 inline-flex items-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2 text-sm font-medium text-white hover:bg-[#1D4ED8]"
        >
          Run Scenario 1: Patil Sir Leave
          <ArrowRight className="h-4 w-4" />
        </button>
      </section>
    );
  }

  return (
    <div className="space-y-4">
      {history.map((item, idx) => (
        <article
          key={item.id}
          className="rounded-xl border border-slate-200 bg-white"
        >
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 px-5 py-4">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                <span className="font-mono font-medium text-slate-700 tabular-nums">
                  Event #{history.length - idx}
                </span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">{item.resolvedAt}</span>
                <span aria-hidden="true">·</span>
                <span
                  className={
                    item.source === 'gemini'
                      ? 'font-medium text-[#2563EB]'
                      : 'font-medium text-amber-700'
                  }
                >
                  {item.source === 'gemini'
                    ? 'Gemini API'
                    : 'Local Fallback Parser (Gemini unavailable)'}
                </span>
              </div>
              <h3 className="mt-1 text-base font-semibold text-slate-900">
                “{item.disruptionMessage}”
              </h3>
            </div>
            <button
              type="button"
              onClick={() => handleCopy(item.id, item.noticeText)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                copiedId === item.id
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              {copiedId === item.id ? (
                <>
                  <Check className="h-3.5 w-3.5" />
                  Copied Notice
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  Copy Notice
                </>
              )}
            </button>
          </div>

          <div className="divide-y divide-slate-100 px-5">
            {item.changes.length === 0 ? (
              <div className="py-4 text-sm text-slate-600">
                No scheduled classes were affected by{' '}
                <span className="font-medium text-slate-900">
                  {formatRoomDisplay(item.parsed.resource)}
                </span>{' '}
                being unavailable from{' '}
                <span className="font-mono tabular-nums">
                  {item.parsed.unavailableFrom}–
                  {item.parsed.unavailableUntil === '13' ? '1' : item.parsed.unavailableUntil}
                </span>
                .
              </div>
            ) : (
              item.changes.map((change) => {
                const resolved = change.status === 'resolved' && change.updated;
                return (
                  <div key={`${item.id}-${change.entryId}`} className="py-4 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="text-sm font-semibold text-slate-900">
                        {change.className} — {change.subject}
                      </div>
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-xs font-medium ${
                          resolved
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-red-50 text-red-700'
                        }`}
                      >
                        {resolved ? (
                          <>
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Resolved
                          </>
                        ) : (
                          <>
                            <AlertCircle className="h-3.5 w-3.5" />
                            No feasible solution
                          </>
                        )}
                      </span>
                    </div>

                    <div className="grid gap-3 text-xs sm:grid-cols-2">
                      <div className="rounded-lg bg-slate-50 px-3.5 py-2.5">
                        <div className="font-medium text-slate-500">Previous assignment</div>
                        <div className="mt-1 font-mono text-slate-800 tabular-nums">
                          {change.className} | {change.subject} | {change.previous.faculty} |{' '}
                          {formatRoomDisplay(change.previous.room)} | {change.previous.timeLabel}
                        </div>
                      </div>
                      <div
                        className={`rounded-lg px-3.5 py-2.5 ${
                          resolved ? 'bg-emerald-50' : 'bg-red-50'
                        }`}
                      >
                        <div
                          className={`font-medium ${
                            resolved ? 'text-emerald-700' : 'text-red-700'
                          }`}
                        >
                          {resolved ? 'Updated assignment' : 'Outcome'}
                        </div>
                        <div
                          className={`mt-1 font-mono tabular-nums ${
                            resolved ? 'text-emerald-900 font-medium' : 'text-red-800'
                          }`}
                        >
                          {resolved && change.updated
                            ? `${change.className} | ${change.subject} | ${change.updated.faculty} | ${formatRoomDisplay(change.updated.room)} | ${change.updated.timeLabel}`
                            : 'No changes applied to this class.'}
                        </div>
                      </div>
                    </div>

                    <p className="text-xs leading-relaxed text-slate-600">
                      <span className="font-medium text-slate-800">Reason:</span>{' '}
                      {change.reason}
                    </p>
                  </div>
                );
              })
            )}
          </div>
        </article>
      ))}
    </div>
  );
}
