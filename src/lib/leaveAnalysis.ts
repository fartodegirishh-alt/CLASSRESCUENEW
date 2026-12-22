import { RESOURCE_CATALOG, SLOT_BY_ID } from '../data/initialData';
import {
  DisruptionConstraint,
  LeaveImpactAnalysis,
  LeaveRequest,
  LeaveResolutionSummaryItem,
  TimetableEntry,
} from '../types/timetable';
import { isResourceBlockedInSlot, resolveDisruption } from './resolutionEngine';

/**
 * Simulate a teacher's leave request against the CURRENT timetable and active constraints
 * without mutating state. Clearly explains WHY each substitute teacher was chosen, or
 * flags a Crucial Day when no substitute teacher is available.
 */
export function analyzeLeaveImpact(
  timetable: TimetableEntry[],
  constraints: DisruptionConstraint[],
  request: LeaveRequest
): LeaveImpactAnalysis {
  const simulated = resolveDisruption(
    timetable,
    constraints,
    {
      resource: request.facultyName,
      resourceType: 'faculty',
      unavailableFrom: String(request.fromHour),
      unavailableUntil: String(request.untilHour),
      affectedClasses: [],
    },
    `${request.facultyName} leave request (${request.timeLabel}): ${request.reason}`,
    'local_fallback'
  );

  const otherFaculty = RESOURCE_CATALOG.filter(
    (r) => r.type === 'faculty' && r.name.toLowerCase() !== request.facultyName.toLowerCase()
  );

  const proposals: LeaveResolutionSummaryItem[] = simulated.historyItem.changes.map((change) => {
    if (change.status === 'resolved' && change.updated) {
      const subName = change.updated.faculty;
      const slot = SLOT_BY_ID[change.updated.slotId];
      const subLoad = timetable.filter(
        (e) => e.faculty.toLowerCase() === subName.toLowerCase()
      ).length;

      // Build explicit explanation of WHY this substitute was selected over other faculty
      const alternativeNotes = otherFaculty
        .filter((f) => f.name.toLowerCase() !== subName.toLowerCase())
        .map((f) => {
          const blocked = isResourceBlockedInSlot(f.name, 'faculty', slot.id, constraints);
          if (blocked) return `${f.name} is unavailable`;
          const busyClass = timetable.find(
            (e) => e.slotId === slot.id && e.faculty.toLowerCase() === f.name.toLowerCase()
          );
          if (busyClass) return `${f.name} teaches ${busyClass.className} ${busyClass.subject}`;
          const knownFree =
            f.declaredFreeSlots.includes(slot.id) || f.initialOccupiedSlots.includes(slot.id);
          if (!knownFree) return `${f.name} has no declared availability in ${slot.label}`;
          const otherLoad = timetable.filter(
            (e) => e.faculty.toLowerCase() === f.name.toLowerCase()
          ).length;
          if (otherLoad > subLoad) return `${f.name} already has a heavier load (${otherLoad} class)`;
          return null;
        })
        .filter((v): v is string => Boolean(v));

      const altText =
        alternativeNotes.length > 0 ? ` Other staff: ${alternativeNotes.join('; ')}.` : '';

      return {
        className: change.className,
        subject: change.subject,
        timeLabel: change.updated.timeLabel,
        substituteFaculty: subName,
        room: change.updated.room,
        reason: `Chosen because ${subName} is free during ${slot.label} with ${subLoad} class(es) already assigned today and zero timetable clashes.${altText}`,
        hasSubstitute: true,
      };
    }

    // Crucial day — explain clearly why NO substitute teacher could cover this class
    const slotId = change.previous.slotId;
    const blockingReasons = otherFaculty.map((f) => {
      if (isResourceBlockedInSlot(f.name, 'faculty', slotId, constraints)) {
        return `${f.name} is already unavailable`;
      }
      const busy = timetable.find(
        (e) => e.slotId === slotId && e.faculty.toLowerCase() === f.name.toLowerCase()
      );
      if (busy) return `${f.name} is busy teaching ${busy.className} ${busy.subject}`;
      const known =
        f.declaredFreeSlots.includes(slotId) || f.initialOccupiedSlots.includes(slotId);
      if (!known) return `${f.name} is not available in ${change.previous.timeLabel}`;
      return `${f.name} has a clash in ${change.previous.timeLabel}`;
    });

    return {
      className: change.className,
      subject: change.subject,
      timeLabel: change.previous.timeLabel,
      room: change.previous.room,
      reason: `Crucial day — no substitute teacher is available for ${change.className} ${change.subject} (${change.previous.timeLabel}). ${blockingReasons.join('; ')}.`,
      hasSubstitute: false,
    };
  });

  return {
    facultyName: request.facultyName,
    affectedCount: proposals.length,
    isCrucialDay: proposals.some((p) => !p.hasSubstitute),
    proposals,
    simulationResult: {
      resolvedCount: simulated.resolvedCount,
      unresolvedCount: simulated.unresolvedCount,
    },
  };
}
