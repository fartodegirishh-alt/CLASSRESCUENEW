import { CLASSROOM_NAMES, FACULTY_NAMES, LAB_NAMES } from '../data/initialData';
import { AnalysisResponse, ResourceType, TimetableEntry } from '../types/timetable';

function parseHourRange(lowerText: string): { from: string; until: string } {
  // Handle "after 11", "from 11", "11 onwards"
  const afterMatch = lowerText.match(/(?:after|from|since)\s+(\d{1,2})\b/);
  if (afterMatch) {
    const start = Number.parseInt(afterMatch[1], 10);
    if (start >= 10 && start <= 12) {
      return { from: String(start), until: '13' };
    }
    if (start === 1) {
      return { from: '13', until: '13' };
    }
  }

  // Handle explicit range like "11-12", "11 to 1", "10–12", "12-1"
  const rangeMatch = lowerText.match(/(\d{1,2})\s*(?:-|–|to)\s*(\d{1,2})/);
  if (rangeMatch) {
    let start = Number.parseInt(rangeMatch[1], 10);
    let end = Number.parseInt(rangeMatch[2], 10);
    if (start === 1) start = 13;
    if (end === 1) end = 13;
    if (start >= 10 && end <= 13 && end > start) {
      return { from: String(start), until: String(end) };
    }
  }

  // Handle "before 12" or "until 11"
  const beforeMatch = lowerText.match(/(?:before|until|till)\s+(\d{1,2})\b/);
  if (beforeMatch) {
    let end = Number.parseInt(beforeMatch[1], 10);
    if (end === 1) end = 13;
    if (end > 10 && end <= 13) {
      return { from: '10', until: String(end) };
    }
  }

  // Handle "at 11"
  const atMatch = lowerText.match(/(?:at|for)\s+(\d{1,2})\b/);
  if (atMatch) {
    const start = Number.parseInt(atMatch[1], 10);
    if (start >= 10 && start <= 12) {
      return { from: String(start), until: String(start + 1) };
    }
  }

  // Default full morning session if "today" / "down" / "leave" / "absent" / "unavailable"
  return { from: '10', until: '13' };
}

function getAffectedClasses(
  timetable: TimetableEntry[],
  resource: string,
  resourceType: ResourceType,
  from: number,
  until: number
): string[] {
  const norm = resource.trim().toLowerCase().replace(/^room\s+/i, '');
  const classes = timetable
    .filter((entry) => {
      const overlaps = entry.start < until && entry.end > from;
      if (!overlaps) return false;
      if (resourceType === 'faculty') {
        return entry.faculty.trim().toLowerCase() === norm;
      }
      return entry.room.trim().toLowerCase().replace(/^room\s+/i, '') === norm;
    })
    .map((entry) => entry.className);

  return Array.from(new Set(classes));
}

/**
 * Deterministic local fallback parser used ONLY when the live Gemini API is unavailable.
 * Clearly labeled in the UI as Local Fallback Parser.
 */
export function runLocalFallbackParser(
  message: string,
  timetable: TimetableEntry[],
  fallbackReason: string
): AnalysisResponse {
  const cleaned = message.trim();
  const lower = cleaned.toLowerCase();

  if (!cleaned || cleaned.length < 4) {
    return {
      status: 'clarification_needed',
      clarificationQuestion:
        'Please specify which faculty member, classroom, or laboratory is unavailable and during which time period (10–1).',
      source: 'local_fallback',
      fallbackReason,
    };
  }

  // Check laboratories first ("Lab 1", "Lab 2", "lab2")
  for (const lab of LAB_NAMES) {
    const compact = lab.toLowerCase().replace(/\s+/g, '\\s*');
    if (new RegExp(`\\b${compact}\\b`, 'i').test(lower)) {
      const { from, until } = parseHourRange(lower);
      return {
        status: 'parsed',
        parsed: {
          resource: lab,
          resourceType: 'laboratory',
          unavailableFrom: from,
          unavailableUntil: until,
          affectedClasses: getAffectedClasses(
            timetable,
            lab,
            'laboratory',
            Number(from),
            Number(until)
          ),
        },
        summary: `${lab} is unavailable from ${from}:00 to ${until}:00.`,
        source: 'local_fallback',
        fallbackReason,
      };
    }
  }

  // Check faculty names
  for (const fac of FACULTY_NAMES) {
    if (new RegExp(`\\b${fac.toLowerCase()}\\b`, 'i').test(lower)) {
      const { from, until } = parseHourRange(lower);
      return {
        status: 'parsed',
        parsed: {
          resource: fac,
          resourceType: 'faculty',
          unavailableFrom: from,
          unavailableUntil: until,
          affectedClasses: getAffectedClasses(
            timetable,
            fac,
            'faculty',
            Number(from),
            Number(until)
          ),
        },
        summary: `${fac} is unavailable from ${from}:00 to ${until}:00.`,
        source: 'local_fallback',
        fallbackReason,
      };
    }
  }

  // Check classroom numbers ("Room 301", "301", "302", "303")
  for (const room of CLASSROOM_NAMES) {
    if (new RegExp(`\\b(?:room\\s*)?${room}\\b`, 'i').test(lower)) {
      const { from, until } = parseHourRange(lower);
      return {
        status: 'parsed',
        parsed: {
          resource: room,
          resourceType: 'classroom',
          unavailableFrom: from,
          unavailableUntil: until,
          affectedClasses: getAffectedClasses(
            timetable,
            room,
            'classroom',
            Number(from),
            Number(until)
          ),
        },
        summary: `Room ${room} is unavailable from ${from}:00 to ${until}:00.`,
        source: 'local_fallback',
        fallbackReason,
      };
    }
  }

  return {
    status: 'clarification_needed',
    clarificationQuestion:
      'I could not identify a specific faculty member (Patil, Joshi, Deshmukh, Kulkarni), classroom (301, 302, 303), or laboratory (Lab 1, Lab 2). Could you clarify which resource is unavailable and for what time window?',
    source: 'local_fallback',
    fallbackReason,
  };
}
