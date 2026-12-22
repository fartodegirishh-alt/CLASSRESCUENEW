import { ResourceCatalogEntry, SlotId, TimeSlot, TimetableEntry } from '../types/timetable';

export const COLLEGE_INFO = {
  appName: 'ClassRescue',
  tagline: 'Rescue your timetable. Instantly.',
  date: '22 December 2026',
  department: 'Computer Engineering',
  college: "JSPM's RSCOE, Pune",
};

export const TIME_SLOTS: TimeSlot[] = [
  {
    id: '10-11',
    start: 10,
    end: 11,
    label: '10–11',
    display: '10:00 AM–11:00 AM',
    longDisplay: '10:00 AM to 11:00 AM',
  },
  {
    id: '11-12',
    start: 11,
    end: 12,
    label: '11–12',
    display: '11:00 AM–12:00 PM',
    longDisplay: '11:00 AM to 12:00 PM',
  },
  {
    id: '12-13',
    start: 12,
    end: 13,
    label: '12–1',
    display: '12:00 PM–1:00 PM',
    longDisplay: '12:00 PM to 1:00 PM',
  },
];

export const SLOT_BY_ID: Record<SlotId, TimeSlot> = {
  '10-11': TIME_SLOTS[0],
  '11-12': TIME_SLOTS[1],
  '12-13': TIME_SLOTS[2],
};

export function createInitialTimetable(): TimetableEntry[] {
  return [
    {
      id: 'cls-1',
      slotId: '10-11',
      start: 10,
      end: 11,
      timeLabel: '10–11',
      className: 'SY-A',
      subject: 'DSA',
      faculty: 'Patil',
      room: '301',
      isLab: false,
      status: 'normal',
      originalAssignment: {
        slotId: '10-11',
        start: 10,
        end: 11,
        timeLabel: '10–11',
        faculty: 'Patil',
        room: '301',
      },
    },
    {
      id: 'cls-2',
      slotId: '11-12',
      start: 11,
      end: 12,
      timeLabel: '11–12',
      className: 'SY-A',
      subject: 'DBMS Lab',
      faculty: 'Kulkarni',
      room: 'Lab 2',
      isLab: true,
      status: 'normal',
      originalAssignment: {
        slotId: '11-12',
        start: 11,
        end: 12,
        timeLabel: '11–12',
        faculty: 'Kulkarni',
        room: 'Lab 2',
      },
    },
    {
      id: 'cls-3',
      slotId: '11-12',
      start: 11,
      end: 12,
      timeLabel: '11–12',
      className: 'SY-B',
      subject: 'DSA',
      faculty: 'Patil',
      room: '302',
      isLab: false,
      status: 'normal',
      originalAssignment: {
        slotId: '11-12',
        start: 11,
        end: 12,
        timeLabel: '11–12',
        faculty: 'Patil',
        room: '302',
      },
    },
    {
      id: 'cls-4',
      slotId: '12-13',
      start: 12,
      end: 13,
      timeLabel: '12–1',
      className: 'SY-B',
      subject: 'Maths',
      faculty: 'Joshi',
      room: '302',
      isLab: false,
      status: 'normal',
      originalAssignment: {
        slotId: '12-13',
        start: 12,
        end: 13,
        timeLabel: '12–1',
        faculty: 'Joshi',
        room: '302',
      },
    },
  ];
}

// Exact resource availability catalog — no invented faculty, rooms, or labs.
export const RESOURCE_CATALOG: ResourceCatalogEntry[] = [
  {
    name: 'Patil',
    type: 'faculty',
    declaredFreeSlots: [],
    initialOccupiedSlots: ['10-11', '11-12'],
    notes: 'Scheduled for SY-A DSA (10–11) and SY-B DSA (11–12)',
  },
  {
    name: 'Joshi',
    type: 'faculty',
    declaredFreeSlots: ['10-11', '11-12'],
    initialOccupiedSlots: ['12-13'],
    notes: 'Free 10–12 · Scheduled for SY-B Maths (12–1)',
  },
  {
    name: 'Deshmukh',
    type: 'faculty',
    declaredFreeSlots: ['11-12', '12-13'],
    initialOccupiedSlots: [],
    notes: 'Free 11–1 (substitute pool)',
  },
  {
    name: 'Kulkarni',
    type: 'faculty',
    declaredFreeSlots: ['12-13'],
    initialOccupiedSlots: ['11-12'],
    notes: 'Scheduled for SY-A DBMS Lab (11–12) · Free 12–1',
  },
  {
    name: '301',
    type: 'classroom',
    declaredFreeSlots: [],
    initialOccupiedSlots: ['10-11'],
    notes: 'Scheduled for SY-A DSA (10–11)',
  },
  {
    name: '302',
    type: 'classroom',
    declaredFreeSlots: [],
    initialOccupiedSlots: ['11-12', '12-13'],
    notes: 'Scheduled for SY-B DSA (11–12) and SY-B Maths (12–1)',
  },
  {
    name: '303',
    type: 'classroom',
    declaredFreeSlots: ['10-11', '11-12', '12-13'],
    initialOccupiedSlots: [],
    notes: 'Free 10–1 (reserve classroom)',
  },
  {
    name: 'Lab 1',
    type: 'laboratory',
    declaredFreeSlots: ['12-13'],
    initialOccupiedSlots: [],
    notes: 'Free 12–1 (reserve computer lab)',
  },
  {
    name: 'Lab 2',
    type: 'laboratory',
    declaredFreeSlots: [],
    initialOccupiedSlots: ['11-12'],
    notes: 'Scheduled for SY-A DBMS Lab (11–12)',
  },
];

export const FACULTY_NAMES = RESOURCE_CATALOG.filter((r) => r.type === 'faculty').map((r) => r.name);
export const CLASSROOM_NAMES = RESOURCE_CATALOG.filter((r) => r.type === 'classroom').map((r) => r.name);
export const LAB_NAMES = RESOURCE_CATALOG.filter((r) => r.type === 'laboratory').map((r) => r.name);

export const CLASS_STUDENT_COUNTS: Record<string, number> = {
  'SY-A': 68,
  'SY-B': 64,
};

export const TOTAL_STUDENTS = Object.values(CLASS_STUDENT_COUNTS).reduce(
  (sum, count) => sum + count,
  0
);

export const SPACE_CAPACITY: Record<string, { capacity: number; unit: string }> = {
  '301': { capacity: 72, unit: 'seats' },
  '302': { capacity: 72, unit: 'seats' },
  '303': { capacity: 68, unit: 'seats' },
  'Lab 1': { capacity: 36, unit: 'PCs' },
  'Lab 2': { capacity: 36, unit: 'PCs' },
};

export const DEMO_SCENARIOS = {
  patilLeave: 'Patil sir is on leave after 11',
  lab2Down: 'Lab 2 PCs are down today',
};

export function formatRoomDisplay(room: string): string {
  return /^\d+$/.test(room) ? `Room ${room}` : room;
}
