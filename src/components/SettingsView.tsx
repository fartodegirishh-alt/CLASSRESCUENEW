import { RotateCcw, Server } from 'lucide-react';
import {
  COLLEGE_INFO,
  formatRoomDisplay,
  RESOURCE_CATALOG,
} from '../data/initialData';

interface SettingsViewProps {
  geminiConfigured: boolean | null;
  onReset: () => void;
}

export function SettingsView({ geminiConfigured, onReset }: SettingsViewProps) {
  return (
    <div className="space-y-6">
      <section className="rounded-xl border border-slate-200 bg-white">
        <div className="border-b border-slate-100 px-5 py-4">
          <h2 className="text-sm font-semibold text-slate-900">
            Institution Configuration
          </h2>
        </div>
        <dl className="grid gap-5 p-5 sm:grid-cols-2 lg:grid-cols-4 text-sm">
          <div>
            <dt className="text-xs text-slate-500">Application</dt>
            <dd className="mt-1 font-semibold text-slate-900">{COLLEGE_INFO.appName}</dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500">College</dt>
            <dd className="mt-1 font-semibold text-slate-900">{COLLEGE_INFO.college}</dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500">Department</dt>
            <dd className="mt-1 font-semibold text-slate-900">{COLLEGE_INFO.department}</dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500">Active Date</dt>
            <dd className="mt-1 font-mono font-medium text-slate-900 tabular-nums">
              {COLLEGE_INFO.date}
            </dd>
          </div>
        </dl>
      </section>

      <section className="rounded-xl border border-slate-200 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <Server className="h-4 w-4 text-slate-500" />
            <h2 className="text-sm font-semibold text-slate-900">
              AI Parsing Service
            </h2>
          </div>
          <span
            className={`rounded-md px-2.5 py-1 text-xs font-medium ${
              geminiConfigured === true
                ? 'bg-emerald-50 text-emerald-700'
                : geminiConfigured === false
                  ? 'bg-amber-50 text-amber-800'
                  : 'bg-slate-100 text-slate-600'
            }`}
          >
            {geminiConfigured === true
              ? 'Gemini API connected (server-side)'
              : geminiConfigured === false
                ? 'Using local fallback parser'
                : 'Checking server…'}
          </span>
        </div>
        <div className="p-5 text-sm leading-relaxed text-slate-600">
          Natural-language disruption messages are sent to the server endpoint{' '}
          <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-xs text-slate-800">
            /api/analyze-disruption
          </code>
          , where the Gemini API parses unavailable resources into structured JSON.
          If the Gemini service is unavailable, ClassRescue transparently switches to
          the deterministic local fallback parser and labels the source in every result.
          All timetable conflict checks and replacements always run deterministically
          in TypeScript.
        </div>
      </section>

      <section className="rounded-xl border border-slate-200 bg-white">
        <div className="border-b border-slate-100 px-5 py-4">
          <h2 className="text-sm font-semibold text-slate-900">
            Registered Resource Pool
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            The resolution engine strictly uses only these declared faculty, classrooms, and laboratories.
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold text-slate-500">
                <th className="py-3 pl-5 pr-3">Name</th>
                <th className="px-3 py-3">Type</th>
                <th className="px-3 py-3">Declared Free</th>
                <th className="py-3 pl-3 pr-5">Notes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {RESOURCE_CATALOG.map((res) => (
                <tr key={`${res.type}-${res.name}`}>
                  <td className="py-3 pl-5 pr-3 font-medium text-slate-900">
                    {formatRoomDisplay(res.name)}
                  </td>
                  <td className="px-3 py-3 capitalize text-slate-600">{res.type}</td>
                  <td className="px-3 py-3 font-mono text-xs text-slate-700 tabular-nums">
                    {res.declaredFreeSlots.length > 0
                      ? res.declaredFreeSlots
                          .map((s) => s.replace('12-13', '12–1').replace('-', '–'))
                          .join(', ')
                      : 'None declared'}
                  </td>
                  <td className="py-3 pl-3 pr-5 text-xs text-slate-500">{res.notes}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white px-5 py-4">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">Reset Demo Workspace</h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Restore the initial 4-class timetable, clear all active disruptions, and erase resolution history.
          </p>
        </div>
        <button
          type="button"
          onClick={onReset}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50"
        >
          <RotateCcw className="h-4 w-4" />
          Reset Demo
        </button>
      </section>
    </div>
  );
}
