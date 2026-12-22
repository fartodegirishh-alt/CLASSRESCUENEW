import {
  formatRoomDisplay,
  RESOURCE_CATALOG,
  SLOT_BY_ID,
  TIME_SLOTS,
} from '../data/initialData';
import {
  AnalysisSource,
  DisruptionConstraint,
  ParsedDisruption,
  ResolutionChange,
  ResolutionHistoryItem,
  ResourceCatalogEntry,
  ResourceType,
  SlotId,
  TimetableAssignment,
  TimetableEntry,
} from '../types/timetable';
import { validateTimetable } from './clashDetection';

function normalizeName(value: string): string {
  return value.trim().toLowerCase().replace(/^room\s+/i, '');
}

function normalizeHour(hourStr: string, fallback: number): number {
  const parsed = Number.parseInt(hourStr, 10);
  if (Number.isNaN(parsed)) return fallback;
  // Convert 1 PM -> 13 if user/model returned "1"
  if (parsed === 1 || parsed === 2) return parsed + 12;
  return parsed;
}

function slotOverlaps(slotStart: number, slotEnd: number, from: number, until: number): boolean {
  return slotStart < until && slotEnd > from;
}

export function isResourceBlockedInSlot(
  resourceName: string,
  resourceType: ResourceType | undefined,
  slotId: SlotId,
  constraints: DisruptionConstraint[]
): boolean {
  const slot = SLOT_BY_ID[slotId];
  const target = normalizeName(resourceName);

  return constraints.some((c) => {
    const matchesName = normalizeName(c.resource) === target;
    const matchesType = !resourceType || c.resourceType === resourceType;
    return matchesName && matchesType && slotOverlaps(slot.start, slot.end, c.unavailableFrom, c.unavailableUntil);
  });
}

function getEligibleSlotsForResource(resource: ResourceCatalogEntry): Set<SlotId> {
  return new Set<SlotId>([...resource.declaredFreeSlots, ...resource.initialOccupiedSlots]);
}

function matchesEntryConstraint(entry: TimetableEntry, constraint: DisruptionConstraint): boolean {
  if (!slotOverlaps(entry.start, entry.end, constraint.unavailableFrom, constraint.unavailableUntil)) {
    return false;
  }
  const target = normalizeName(constraint.resource);
  if (constraint.resourceType === 'faculty') {
    return normalizeName(entry.faculty) === target;
  }
  // classroom or laboratory
  return normalizeName(entry.room) === target;
}

function generateNoticeLine(change: ResolutionChange): string {
  if (change.status !== 'resolved' || !change.updated) {
    return `NOTICE: Action required for ${change.className} ${change.subject} (${change.previous.timeLabel}) — no feasible replacement found.`;
  }

  const prevSlot = SLOT_BY_ID[change.previous.slotId];
  const nextSlot = SLOT_BY_ID[change.updated.slotId];
  const roomText = formatRoomDisplay(change.updated.room);

  if (change.isLab && change.previous.slotId !== change.updated.slotId) {
    return `NOTICE: ${change.className} ${change.subject} has been rescheduled to ${nextSlot.display} in ${roomText} under ${change.updated.faculty} Sir.`;
  }

  if (change.previous.slotId !== change.updated.slotId) {
    return `NOTICE: ${change.className} ${change.subject} has been rescheduled from ${prevSlot.longDisplay} to ${nextSlot.longDisplay} in ${roomText} with ${change.updated.faculty} Sir.`;
  }

  if (normalizeName(change.previous.faculty) !== normalizeName(change.updated.faculty)) {
    return `NOTICE: ${change.className} ${change.subject} lecture scheduled from ${nextSlot.longDisplay} will now be conducted by ${change.updated.faculty} Sir in ${roomText}.`;
  }

  return `NOTICE: ${change.className} ${change.subject} scheduled from ${nextSlot.longDisplay} will now be held in ${roomText} under ${change.updated.faculty} Sir.`;
}

function assignmentFromEntry(entry: TimetableEntry): TimetableAssignment {
  return {
    slotId: entry.slotId,
    start: entry.start,
    end: entry.end,
    timeLabel: entry.timeLabel,
    faculty: entry.faculty,
    room: entry.room,
  };
}

function formatTimeStamp(): string {
  return new Date().toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  });
}

export interface EngineResult {
  timetable: TimetableEntry[];
  constraints: DisruptionConstraint[];
  historyItem: ResolutionHistoryItem;
  resolvedCount: number;
  unresolvedCount: number;
}

/**
 * Resolve a newly parsed disruption against the CURRENT updated timetable
 * and cumulative active constraints. Preserves all unaffected prior changes.
 */
export function resolveDisruption(
  currentTimetable: TimetableEntry[],
  existingConstraints: DisruptionConstraint[],
  parsed: ParsedDisruption,
  message: string,
  source: AnalysisSource,
  fallbackReason?: string
): EngineResult {
  const fromHour = Math.max(10, Math.min(12, normalizeHour(parsed.unavailableFrom, 10)));
  const rawUntil = normalizeHour(parsed.unavailableUntil, 13);
  const untilHour = Math.max(fromHour + 1, Math.min(13, rawUntil));

  // Normalize canonical resource name from catalog if matched
  const matchedCatalog = RESOURCE_CATALOG.find(
    (r) => normalizeName(r.name) === normalizeName(parsed.resource)
  );
  const canonicalResource = matchedCatalog ? matchedCatalog.name : parsed.resource.trim();
  const canonicalType: ResourceType = matchedCatalog ? matchedCatalog.type : parsed.resourceType;

  const timestamp = formatTimeStamp();
  const newConstraint: DisruptionConstraint = {
    id: `dis-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    resource: canonicalResource,
    resourceType: canonicalType,
    unavailableFrom: fromHour,
    unavailableUntil: untilHour,
    message,
    source,
    createdAt: timestamp,
  };

  // Avoid duplicate identical constraints while keeping history clear
  const allConstraints: DisruptionConstraint[] = [
    ...existingConstraints.filter(
      (c) =>
        !(
          normalizeName(c.resource) === normalizeName(newConstraint.resource) &&
          c.resourceType === newConstraint.resourceType &&
          c.unavailableFrom === newConstraint.unavailableFrom &&
          c.unavailableUntil === newConstraint.unavailableUntil
        )
    ),
    newConstraint,
  ];

  const workingTimetable: TimetableEntry[] = currentTimetable.map((entry) => ({
    ...entry,
    originalAssignment: { ...entry.originalAssignment },
  }));

  // Identify every class in the CURRENT timetable impacted by the new constraint
  // (plus any previously unresolved class that might now be checked).
  const affectedIds = workingTimetable
    .filter((entry) => matchesEntryConstraint(entry, newConstraint))
    .map((entry) => entry.id);

  const facultyPool = RESOURCE_CATALOG.filter((r) => r.type === 'faculty');
  const roomPool = RESOURCE_CATALOG.filter((r) => r.type === 'classroom');
  const labPool = RESOURCE_CATALOG.filter((r) => r.type === 'laboratory');

  const changes: ResolutionChange[] = [];

  for (const entryId of affectedIds) {
    const idx = workingTimetable.findIndex((e) => e.id === entryId);
    if (idx === -1) continue;

    const entry = workingTimetable[idx];
    const previous = assignmentFromEntry(entry);
    const otherEntries = workingTimetable.filter((e) => e.id !== entry.id);

    // Candidate slots ordered: keep original slot first, then chronological alternatives
    const candidateSlots = [
      SLOT_BY_ID[entry.slotId],
      ...TIME_SLOTS.filter((s) => s.id !== entry.slotId),
    ];

    let bestCandidate: {
      slotId: SlotId;
      faculty: string;
      room: string;
      reason: string;
    } | null = null;

    for (const slot of candidateSlots) {
      // Class must be free during the candidate slot
      const classBusy = otherEntries.some(
        (e) => e.slotId === slot.id && normalizeName(e.className) === normalizeName(entry.className)
      );
      if (classBusy) continue;

      // Eligible rooms strictly enforce Lab -> Laboratories only, Lecture -> Classrooms only
      const allowedPool = entry.isLab ? labPool : roomPool;
      const eligibleRooms = allowedPool
        .filter((roomEntry) => {
          if (isResourceBlockedInSlot(roomEntry.name, roomEntry.type, slot.id, allConstraints)) {
            return false;
          }
          const knownSlots = getEligibleSlotsForResource(roomEntry);
          const isCurrentRoomSameSlot =
            slot.id === entry.slotId && normalizeName(roomEntry.name) === normalizeName(entry.room);
          if (!knownSlots.has(slot.id) && !isCurrentRoomSameSlot) {
            return false;
          }
          const occupied = otherEntries.some(
            (e) => e.slotId === slot.id && normalizeName(e.room) === normalizeName(roomEntry.name)
          );
          return !occupied;
        })
        .sort((a, b) => {
          // Prefer keeping the original room
          const aIsOrig = normalizeName(a.name) === normalizeName(entry.room) ? 0 : 1;
          const bIsOrig = normalizeName(b.name) === normalizeName(entry.room) ? 0 : 1;
          if (aIsOrig !== bIsOrig) return aIsOrig - bIsOrig;
          return a.name.localeCompare(b.name);
        });

      if (eligibleRooms.length === 0) continue;

      // Eligible faculty: not blocked by any active constraint, within known availability, not busy in slot
      const eligibleFaculty = facultyPool
        .filter((facEntry) => {
          if (isResourceBlockedInSlot(facEntry.name, 'faculty', slot.id, allConstraints)) {
            return false;
          }
          const knownSlots = getEligibleSlotsForResource(facEntry);
          const isCurrentFacSameSlot =
            slot.id === entry.slotId && normalizeName(facEntry.name) === normalizeName(entry.faculty);
          if (!knownSlots.has(slot.id) && !isCurrentFacSameSlot) {
            return false;
          }
          const busy = otherEntries.some(
            (e) => e.slotId === slot.id && normalizeName(e.faculty) === normalizeName(facEntry.name)
          );
          return !busy;
        })
        .sort((a, b) => {
          // 1. Keep original faculty when moving slots (e.g., Kulkarni follows SY-A DBMS Lab to 12–1)
          const aIsOrig = normalizeName(a.name) === normalizeName(entry.faculty) ? 0 : 1;
          const bIsOrig = normalizeName(b.name) === normalizeName(entry.faculty) ? 0 : 1;
          if (aIsOrig !== bIsOrig) return aIsOrig - bIsOrig;

          // 2. Balance load: prefer faculty with fewer currently assigned classes (Deshmukh: 0 vs Joshi: 1)
          const aLoad = otherEntries.filter((e) => normalizeName(e.faculty) === normalizeName(a.name)).length;
          const bLoad = otherEntries.filter((e) => normalizeName(e.faculty) === normalizeName(b.name)).length;
          if (aLoad !== bLoad) return aLoad - bLoad;

          // 3. Alphabetical deterministic tie-breaker
          return a.name.localeCompare(b.name);
        });

      if (eligibleFaculty.length === 0) continue;

      // Test candidate pairs against the 3 independent constraint validators
      for (const room of eligibleRooms) {
        for (const faculty of eligibleFaculty) {
          const proposedEntry: TimetableEntry = {
            ...entry,
            slotId: slot.id,
            start: slot.start,
            end: slot.end,
            timeLabel: slot.label,
            faculty: faculty.name,
            room: room.name,
            status: 'modified',
          };

          const proposedTimetable = workingTimetable.map((item) =>
            item.id === entry.id ? proposedEntry : item
          );
          const check = validateTimetable(proposedTimetable);

          if (check.isValid) {
            const roomDisplay = formatRoomDisplay(room.name);
            let reason = '';

            if (slot.id === entry.slotId && normalizeName(room.name) === normalizeName(entry.room)) {
              reason = `${faculty.name} is available during this period, and ${roomDisplay} is available for the affected class.`;
            } else if (slot.id !== entry.slotId && normalizeName(faculty.name) === normalizeName(entry.faculty)) {
              reason = `${roomDisplay} and ${faculty.name} are both available during ${slot.label}, and ${entry.className} has no other scheduled class in that period.`;
            } else if (slot.id !== entry.slotId) {
              reason = `Moved ${entry.className} ${entry.subject} to ${slot.label} with ${faculty.name} in ${roomDisplay}; no clashes across faculty, class, or rooms.`;
            } else {
              reason = `Retained ${slot.label} for ${entry.className} ${entry.subject} by reassigning to ${roomDisplay} with ${faculty.name}.`;
            }

            bestCandidate = {
              slotId: slot.id,
              faculty: faculty.name,
              room: room.name,
              reason,
            };
            break;
          }
        }
        if (bestCandidate) break;
      }

      if (bestCandidate) break;
    }

    if (bestCandidate) {
      const targetSlot = SLOT_BY_ID[bestCandidate.slotId];
      const updatedAssignment: TimetableAssignment = {
        slotId: targetSlot.id,
        start: targetSlot.start,
        end: targetSlot.end,
        timeLabel: targetSlot.label,
        faculty: bestCandidate.faculty,
        room: bestCandidate.room,
      };

      workingTimetable[idx] = {
        ...entry,
        slotId: targetSlot.id,
        start: targetSlot.start,
        end: targetSlot.end,
        timeLabel: targetSlot.label,
        faculty: bestCandidate.faculty,
        room: bestCandidate.room,
        status: 'modified',
        lastModifiedReason: bestCandidate.reason,
        lastModifiedAt: timestamp,
        lastDisruptionMessage: message,
      };

      const validationSnapshot = validateTimetable(workingTimetable);
      const change: ResolutionChange = {
        entryId: entry.id,
        className: entry.className,
        subject: entry.subject,
        isLab: entry.isLab,
        status: 'resolved',
        original: entry.originalAssignment,
        previous,
        updated: updatedAssignment,
        reason: bestCandidate.reason,
        validationSnapshot,
      };
      change.notice = generateNoticeLine(change);
      changes.push(change);
    } else {
      const reason = `No feasible solution found for ${entry.className} ${entry.subject}. No changes were applied to this class.`;
      workingTimetable[idx] = {
        ...entry,
        status: 'unresolved',
        lastModifiedReason: reason,
        lastModifiedAt: timestamp,
        lastDisruptionMessage: message,
      };

      const change: ResolutionChange = {
        entryId: entry.id,
        className: entry.className,
        subject: entry.subject,
        isLab: entry.isLab,
        status: 'unresolved',
        original: entry.originalAssignment,
        previous,
        reason,
      };
      change.notice = generateNoticeLine(change);
      changes.push(change);
    }
  }

  const validationAfter = validateTimetable(workingTimetable);
  const resolvedCount = changes.filter((c) => c.status === 'resolved').length;
  const unresolvedCount = changes.filter((c) => c.status === 'unresolved').length;

  const affectedClassNames = Array.from(
    new Set(
      affectedIds
        .map((id) => workingTimetable.find((e) => e.id === id)?.className)
        .filter((v): v is string => Boolean(v))
    )
  );

  const noticeText =
    changes.length > 0
      ? changes
          .filter((c) => c.status === 'resolved' && c.notice)
          .map((c) => c.notice)
          .join('\n') ||
        changes
          .map((c) => c.notice)
          .filter(Boolean)
          .join('\n')
      : `No currently scheduled classes were impacted by ${canonicalResource} being unavailable from ${fromHour}:00 to ${untilHour}:00.`;

  const historyItem: ResolutionHistoryItem = {
    id: `hist-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    disruptionMessage: message,
    source,
    fallbackReason,
    parsed: {
      resource: canonicalResource,
      resourceType: canonicalType,
      unavailableFrom: String(fromHour),
      unavailableUntil: String(untilHour),
      affectedClasses: affectedClassNames.length > 0 ? affectedClassNames : parsed.affectedClasses,
    },
    resolvedAt: timestamp,
    changes,
    noticeText,
    validationAfter,
  };

  return {
    timetable: workingTimetable,
    constraints: allConstraints,
    historyItem,
    resolvedCount,
    unresolvedCount,
  };
}

/**
 * Compute live status of a resource in a specific slot based on current timetable and constraints.
 */
export function getResourceSlotStatus(
  resource: ResourceCatalogEntry,
  slotId: SlotId,
  timetable: TimetableEntry[],
  constraints: DisruptionConstraint[]
): { state: 'occupied' | 'free' | 'unavailable' | 'unscheduled'; detail: string } {
  if (isResourceBlockedInSlot(resource.name, resource.type, slotId, constraints)) {
    return { state: 'unavailable', detail: 'Unavailable' };
  }

  const assigned = timetable.find((entry) => {
    if (entry.slotId !== slotId) return false;
    if (resource.type === 'faculty') {
      return normalizeName(entry.faculty) === normalizeName(resource.name);
    }
    return normalizeName(entry.room) === normalizeName(resource.name);
  });

  if (assigned) {
    return { state: 'occupied', detail: `${assigned.className} ${assigned.subject}` };
  }

  if (getEligibleSlotsForResource(resource).has(slotId)) {
    return { state: 'free', detail: 'Available' };
  }

  return { state: 'unscheduled', detail: '—' };
}
