import { Fragment } from 'react';
import { formatRoomDisplay, RESOURCE_CATALOG, TIME_SLOTS } from '../data/initialData';
import { getResourceSlotStatus } from '../lib/resolutionEngine';
import { DisruptionConstraint, ResourceType, TimetableEntry } from '../types/timetable';

interface ResourceMatrixProps {
  timetable: TimetableEntry[];
  constraints: DisruptionConstraint[];
}

const GROUPS: Array<{ type: ResourceType; title: string }> = [
  { type: 'faculty', title: 'Faculty' },
  { type: 'classroom', title: 'Classrooms' },
  { type: 'laboratory', title: 'Laboratories' },
];

export function ResourceMatrix({ timetable, constraints }: ResourceMatrixProps) {
  return (
    <section className="rounded-xl border border-slate-200 bg-white">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-4">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">
            Live Resource Availability Matrix
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Reflects real-time occupancy and declared availability across 10–1.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500">
          <span className="flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-2.5 rounded-sm bg-emerald-100 ring-1 ring-emerald-300" />
            Available
          </span>
          <span className="flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-2.5 rounded-sm bg-blue-100 ring-1 ring-blue-300" />
            Occupied
          </span>
          <span className="flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-2.5 rounded-sm bg-red-100 ring-1 ring-red-300" />
            Unavailable
          </span>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[600px] border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold text-slate-500">
              <th className="py-3 pl-5 pr-3">Resource</th>
              {TIME_SLOTS.map((slot) => (
                <th key={slot.id} className="px-3 py-3 font-mono tabular-nums">
                  {slot.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {GROUPS.map((group) => {
              const items = RESOURCE_CATALOG.filter((r) => r.type === group.type);
              return (
                <Fragment key={group.type}>
                  <tr className="bg-slate-50/50">
                    <td
                      colSpan={4}
                      className="px-5 py-2 text-xs font-semibold text-slate-500"
                    >
                      {group.title}
                    </td>
                  </tr>
                  {items.map((resource) => (
                    <tr key={`${resource.type}-${resource.name}`} className="bg-white">
                      <td className="py-3 pl-5 pr-3">
                        <div className="font-medium text-slate-900">
                          {formatRoomDisplay(resource.name)}
                        </div>
                        <div className="text-xs text-slate-500">{resource.notes}</div>
                      </td>
                      {TIME_SLOTS.map((slot) => {
                        const status = getResourceSlotStatus(
                          resource,
                          slot.id,
                          timetable,
                          constraints
                        );
                        const styles =
                          status.state === 'unavailable'
                            ? 'bg-red-50 text-red-700 ring-1 ring-inset ring-red-200'
                            : status.state === 'occupied'
                              ? 'bg-blue-50 text-blue-800 ring-1 ring-inset ring-blue-200'
                              : status.state === 'free'
                                ? 'bg-emerald-50 text-emerald-800 ring-1 ring-inset ring-emerald-200'
                                : 'text-slate-400';

                        return (
                          <td key={slot.id} className="px-3 py-3 align-middle">
                            {status.state === 'unscheduled' ? (
                              <span className="text-xs text-slate-400">—</span>
                            ) : (
                              <span
                                className={`inline-block rounded-md px-2.5 py-1 text-xs font-medium whitespace-nowrap ${styles}`}
                              >
                                {status.detail}
                              </span>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
