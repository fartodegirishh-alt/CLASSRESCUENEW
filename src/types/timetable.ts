export type ResourceType = 'faculty' | 'classroom' | 'laboratory';

export type SlotId = '10-11' | '11-12' | '12-13';

export interface TimeSlot {
  id: SlotId;
  start: number;
  end: number;
  label: string; // e.g., "10–11"
  display: string; // e.g., "10:00 AM–11:00 AM"
  longDisplay: string; // e.g., "10:00 AM to 11:00 AM"
}

export interface TimetableAssignment {
  slotId: SlotId;
  start: number;
  end: number;
  timeLabel: string;
  faculty: string;
  room: string;
}

export interface TimetableEntry {
  id: string;
  slotId: SlotId;
  start: number;
  end: number;
  timeLabel: string;
  className: string; // e.g., "SY-A" | "SY-B"
  subject: string; // e.g., "DSA" | "DBMS Lab" | "Maths"
  faculty: string;
  room: string;
  isLab: boolean;
  status: 'normal' | 'modified' | 'unresolved';
  originalAssignment: TimetableAssignment;
  lastModifiedReason?: string;
  lastModifiedAt?: string;
  lastDisruptionMessage?: string;
}

export interface ResourceCatalogEntry {
  name: string;
  type: ResourceType;
  declaredFreeSlots: SlotId[]; // Explicitly listed free slots from resource availability spec
  initialOccupiedSlots: SlotId[]; // Implicitly known slots from original timetable
  notes: string;
}

export interface DisruptionConstraint {
  id: string;
  resource: string;
  resourceType: ResourceType;
  unavailableFrom: number; // 10, 11, 12
  unavailableUntil: number; // 11, 12, 13
  message: string;
  source: AnalysisSource;
  createdAt: string;
}

export type AnalysisSource = 'gemini' | 'local_fallback';

export interface ParsedDisruption {
  resource: string;
  resourceType: ResourceType;
  unavailableFrom: string; // e.g. "11"
  unavailableUntil: string; // e.g. "13"
  affectedClasses: string[];
}

export interface AnalysisResponse {
  status: 'parsed' | 'clarification_needed';
  clarificationQuestion?: string;
  parsed?: ParsedDisruption;
  summary?: string;
  source: AnalysisSource;
  fallbackReason?: string;
}

export interface ClashDetail {
  type: 'faculty' | 'class' | 'room';
  resource: string;
  slotId: SlotId;
  timeLabel: string;
  entries: string[]; // e.g., ["SY-A DSA", "SY-B DSA"]
  message: string;
}

export interface ConflictValidationResult {
  facultyClashes: ClashDetail[];
  classClashes: ClashDetail[];
  roomClashes: ClashDetail[];
  totalClashes: number;
  isValid: boolean;
}

export interface ResolutionChange {
  entryId: string;
  className: string;
  subject: string;
  isLab: boolean;
  status: 'resolved' | 'unresolved';
  original: TimetableAssignment;
  previous: TimetableAssignment;
  updated?: TimetableAssignment;
  reason: string;
  notice?: string;
  validationSnapshot?: ConflictValidationResult;
}

export interface ResolutionHistoryItem {
  id: string;
  disruptionMessage: string;
  source: AnalysisSource;
  fallbackReason?: string;
  parsed: ParsedDisruption;
  resolvedAt: string;
  changes: ResolutionChange[];
  noticeText: string;
  validationAfter: ConflictValidationResult;
}

export type NavSection =
  | 'menu'
  | 'dashboard'
  | 'timetable'
  | 'disruption'
  | 'leaves'
  | 'history'
  | 'settings';

export type UserRole = 'admin' | 'faculty' | 'teacher';

export interface AdminUser {
  name: string;
  email: string;
  role: UserRole;
  facultyName?: string;
}

export interface AuthStatusResponse {
  mode: 'env_passcode' | 'setup_required' | 'login';
  session: AdminUser | null;
}

export type LeaveStatus = 'pending' | 'approved' | 'rejected';

export interface LeaveResolutionSummaryItem {
  className: string;
  subject: string;
  timeLabel: string;
  substituteFaculty?: string;
  room: string;
  reason: string;
  hasSubstitute: boolean;
}

export interface LeaveRequest {
  id: string;
  submittedByName: string;
  submittedByEmail: string;
  submittedByRole: UserRole;
  facultyName: string;
  date: string;
  fromHour: number;
  untilHour: number;
  timeLabel: string;
  reason: string;
  status: LeaveStatus;
  createdAt: string;
  decidedAt?: string;
  decidedBy?: string;
  adminNote?: string;
  isCrucialDay?: boolean;
  resolutionSummary?: LeaveResolutionSummaryItem[];
}

export interface LeaveImpactAnalysis {
  facultyName: string;
  affectedCount: number;
  isCrucialDay: boolean;
  proposals: LeaveResolutionSummaryItem[];
  simulationResult?: {
    resolvedCount: number;
    unresolvedCount: number;
  };
}
