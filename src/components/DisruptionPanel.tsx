import {
  AlertTriangle,
  ArrowRight,
  HelpCircle,
  Loader2,
  RotateCcw,
  Zap,
} from 'lucide-react';
import { DEMO_SCENARIOS, formatRoomDisplay } from '../data/initialData';
import {
  AnalysisResponse,
  DisruptionConstraint,
} from '../types/timetable';

interface DisruptionPanelProps {
  message: string;
  onMessageChange: (val: string) => void;
  onAnalyse: (customMessage?: string) => void;
  onReset: () => void;
  isLoading: boolean;
  lastAnalysis: AnalysisResponse | null;
  activeConstraints: DisruptionConstraint[];
  showJsonInspector?: boolean;
}

export function DisruptionPanel({
  message,
  onMessageChange,
  onAnalyse,
  onReset,
  isLoading,
  lastAnalysis,
  activeConstraints,
  showJsonInspector = false,
}: DisruptionPanelProps) {
  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter' && message.trim() && !isLoading) {
      e.preventDefault();
      onAnalyse();
    }
  };

  return (
    <section className="rounded-xl border border-slate-200 bg-white">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">
            AI Disruption Centre
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Describe a leave, classroom issue, or lab outage in plain English to automatically reschedule.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={isLoading}
            onClick={() => {
              onMessageChange(DEMO_SCENARIOS.patilLeave);
              onAnalyse(DEMO_SCENARIOS.patilLeave);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:border-[#2563EB]/40 hover:bg-blue-50/60 hover:text-[#2563EB] disabled:opacity-50 whitespace-nowrap"
          >
            <Zap className="h-3.5 w-3.5" />
            Simulate Patil Sir Leave
          </button>
          <button
            type="button"
            disabled={isLoading}
            onClick={() => {
              onMessageChange(DEMO_SCENARIOS.lab2Down);
              onAnalyse(DEMO_SCENARIOS.lab2Down);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:border-[#2563EB]/40 hover:bg-blue-50/60 hover:text-[#2563EB] disabled:opacity-50 whitespace-nowrap"
          >
            <AlertTriangle className="h-3.5 w-3.5" />
            Simulate Lab 2 Failure
          </button>
          <button
            type="button"
            disabled={isLoading}
            onClick={onReset}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 disabled:opacity-50 whitespace-nowrap"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Demo
          </button>
        </div>
      </div>

      <div className="space-y-4 p-5">
        <div>
          <label htmlFor="disruption-input" className="sr-only">
            Disruption description
          </label>
          <textarea
            id="disruption-input"
            rows={showJsonInspector ? 4 : 3}
            value={message}
            onChange={(e) => onMessageChange(e.target.value)}
            onKeyDown={handleKeyDown}
            disabled={isLoading}
            placeholder="Describe what went wrong... e.g. Patil sir is on leave after 11"
            className="w-full resize-none rounded-lg border border-slate-200 bg-slate-50/60 px-4 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#2563EB] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]/15 disabled:opacity-60"
          />
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs text-slate-500">
              Press <kbd className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-mono text-[11px] text-slate-600">Ctrl+Enter</kbd> to analyse · Every run preserves previous resolved changes
            </span>
            <button
              type="button"
              disabled={isLoading || !message.trim()}
              onClick={() => onAnalyse()}
              className="inline-flex items-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#1D4ED8] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB] disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap"
            >
              {isLoading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Analysing…
                </>
              ) : (
                <>
                  Analyse &amp; Rescue Timetable
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </div>
        </div>

        {lastAnalysis?.status === 'clarification_needed' && (
          <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3.5">
            <div className="flex items-start gap-2.5">
              <HelpCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
              <div className="min-w-0 text-sm text-amber-900">
                <div className="font-semibold">Clarification needed</div>
                <p className="mt-0.5 leading-relaxed text-amber-800">
                  {lastAnalysis.clarificationQuestion}
                </p>
                <div className="mt-2 text-xs text-amber-700">
                  Source:{' '}
                  {lastAnalysis.source === 'gemini'
                    ? 'Gemini API'
                    : 'Local Fallback Parser (Gemini unavailable)'}
                </div>
              </div>
            </div>
          </div>
        )}

        {activeConstraints.length > 0 && (
          <div className="border-t border-slate-100 pt-4">
            <div className="mb-2 text-xs font-medium text-slate-500">
              Active unavailable resources ({activeConstraints.length})
            </div>
            <div className="flex flex-wrap gap-2">
              {activeConstraints.map((constraint) => (
                <div
                  key={constraint.id}
                  className="inline-flex items-center gap-2 rounded-md border border-red-200 bg-red-50 px-2.5 py-1 text-xs text-red-800"
                >
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-red-600" />
                  <span className="font-medium">
                    {formatRoomDisplay(constraint.resource)}
                  </span>
                  <span aria-hidden="true" className="text-red-300">
                    ·
                  </span>
                  <span className="capitalize text-red-700">
                    {constraint.resourceType}
                  </span>
                  <span aria-hidden="true" className="text-red-300">
                    ·
                  </span>
                  <span className="font-mono tabular-nums text-red-700">
                    {constraint.unavailableFrom}–
                    {constraint.unavailableUntil === 13 ? '1' : constraint.unavailableUntil}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {showJsonInspector && lastAnalysis && lastAnalysis.parsed && (
          <div className="border-t border-slate-100 pt-4">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-700">
                Structured Disruption JSON
              </span>
              <span
                className={`rounded-md px-2 py-0.5 text-xs font-medium ${
                  lastAnalysis.source === 'gemini'
                    ? 'bg-blue-50 text-[#2563EB]'
                    : 'bg-amber-50 text-amber-800'
                }`}
              >
                {lastAnalysis.source === 'gemini'
                  ? 'Live Gemini API'
                  : 'Local Fallback Parser (Gemini unavailable)'}
              </span>
            </div>
            {lastAnalysis.source === 'local_fallback' && lastAnalysis.fallbackReason && (
              <p className="mb-2 text-xs text-amber-700">
                Fallback note: {lastAnalysis.fallbackReason}
              </p>
            )}
            <pre className="overflow-x-auto rounded-lg bg-[#0B1220] p-4 font-mono text-xs leading-relaxed text-slate-100">
              {JSON.stringify(lastAnalysis.parsed, null, 2)}
            </pre>
          </div>
        )}
      </div>
    </section>
  );
}
