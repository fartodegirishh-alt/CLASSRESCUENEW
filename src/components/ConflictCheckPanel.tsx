import { AlertCircle, CheckCircle2, ShieldCheck } from 'lucide-react';
import { ConflictValidationResult } from '../types/timetable';

interface ConflictCheckPanelProps {
  validation: ConflictValidationResult;
}

export function ConflictCheckPanel({ validation }: ConflictCheckPanelProps) {
  const checks = [
    {
      label: 'Faculty clash',
      clashes: validation.facultyClashes,
    },
    {
      label: 'Class clash',
      clashes: validation.classClashes,
    },
    {
      label: 'Room clash',
      clashes: validation.roomClashes,
    },
  ];

  return (
    <section className="rounded-xl border border-slate-200 bg-white">
      <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
        <div className="flex items-center gap-2.5">
          <ShieldCheck
            className={`h-4 w-4 ${
              validation.isValid ? 'text-emerald-600' : 'text-red-600'
            }`}
          />
          <h2 className="text-sm font-semibold text-slate-900">
            Constraint Verification
          </h2>
        </div>
        <span
          className={`inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-xs font-medium whitespace-nowrap ${
            validation.isValid
              ? 'bg-emerald-50 text-emerald-700'
              : 'bg-red-50 text-red-700'
          }`}
        >
          {validation.isValid ? 'Zero clashes' : `${validation.totalClashes} clash(es)`}
        </span>
      </div>

      <div className="divide-y divide-slate-100 px-5">
        {checks.map((check) => {
          const passed = check.clashes.length === 0;
          return (
            <div key={check.label} className="py-3.5">
              <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-2.5 text-sm font-medium text-slate-700">
                  {passed ? (
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                  ) : (
                    <AlertCircle className="h-4 w-4 shrink-0 text-red-600" />
                  )}
                  <span>{check.label}</span>
                </div>
                <span
                  className={`text-sm font-semibold tabular-nums ${
                    passed ? 'text-emerald-700' : 'text-red-700'
                  }`}
                >
                  {passed ? 'None' : `${check.clashes.length} detected`}
                </span>
              </div>
              {!passed && (
                <ul className="mt-2 space-y-1 pl-6 text-xs text-red-700">
                  {check.clashes.map((c, idx) => (
                    <li key={`${c.type}-${c.slotId}-${idx}`}>{c.message}</li>
                  ))}
                </ul>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
