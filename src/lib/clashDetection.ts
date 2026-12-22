import { ClashDetail, ConflictValidationResult, SlotId, TimetableEntry } from '../types/timetable';

function normalizeKey(value: string): string {
  return value.trim().toLowerCase().replace(/^room\s+/i, '');
}

/**
 * Constraint 1: No faculty member can teach two classes at the same time.
 */
export function checkFacultyClashes(timetable: TimetableEntry[]): ClashDetail[] {
  const clashes: ClashDetail[] = [];
  const buckets = new Map<string, TimetableEntry[]>();

  for (const entry of timetable) {
    const key = `${entry.slotId}::${normalizeKey(entry.faculty)}`;
    const group = buckets.get(key) ?? [];
    group.push(entry);
    buckets.set(key, group);
  }

  for (const [, entries] of buckets) {
    if (entries.length > 1) {
      clashes.push({
        type: 'faculty',
        resource: entries[0].faculty,
        slotId: entries[0].slotId as SlotId,
        timeLabel: entries[0].timeLabel,
        entries: entries.map((e) => `${e.className} ${e.subject}`),
        message: `${entries[0].faculty} is assigned to ${entries.length} classes during ${entries[0].timeLabel}.`,
      });
    }
  }

  return clashes;
}

/**
 * Constraint 2: No student class can attend two lectures at the same time.
 */
export function checkClassClashes(timetable: TimetableEntry[]): ClashDetail[] {
  const clashes: ClashDetail[] = [];
  const buckets = new Map<string, TimetableEntry[]>();

  for (const entry of timetable) {
    const key = `${entry.slotId}::${normalizeKey(entry.className)}`;
    const group = buckets.get(key) ?? [];
    group.push(entry);
    buckets.set(key, group);
  }

  for (const [, entries] of buckets) {
    if (entries.length > 1) {
      clashes.push({
        type: 'class',
        resource: entries[0].className,
        slotId: entries[0].slotId as SlotId,
        timeLabel: entries[0].timeLabel,
        entries: entries.map((e) => `${e.subject} (${e.faculty})`),
        message: `${entries[0].className} has ${entries.length} overlapping classes during ${entries[0].timeLabel}.`,
      });
    }
  }

  return clashes;
}

/**
 * Constraint 3: No room or laboratory can host two classes at the same time.
 */
export function checkRoomClashes(timetable: TimetableEntry[]): ClashDetail[] {
  const clashes: ClashDetail[] = [];
  const buckets = new Map<string, TimetableEntry[]>();

  for (const entry of timetable) {
    const key = `${entry.slotId}::${normalizeKey(entry.room)}`;
    const group = buckets.get(key) ?? [];
    group.push(entry);
    buckets.set(key, group);
  }

  for (const [, entries] of buckets) {
    if (entries.length > 1) {
      clashes.push({
        type: 'room',
        resource: entries[0].room,
        slotId: entries[0].slotId as SlotId,
        timeLabel: entries[0].timeLabel,
        entries: entries.map((e) => `${e.className} ${e.subject}`),
        message: `${entries[0].room} is double-booked during ${entries[0].timeLabel}.`,
      });
    }
  }

  return clashes;
}

/**
 * Run all three independent constraint validators against the entire timetable.
 */
export function validateTimetable(timetable: TimetableEntry[]): ConflictValidationResult {
  const facultyClashes = checkFacultyClashes(timetable);
  const classClashes = checkClassClashes(timetable);
  const roomClashes = checkRoomClashes(timetable);
  const totalClashes = facultyClashes.length + classClashes.length + roomClashes.length;

  return {
    facultyClashes,
    classClashes,
    roomClashes,
    totalClashes,
    isValid: totalClashes === 0,
  };
}
