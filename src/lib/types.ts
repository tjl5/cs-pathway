// ---------- Program (static JSON in public/programs) ----------
export type CourseType = 'MR' | 'CR' | 'MSR' | 'UR' | 'ME' | 'GSE' | 'TR';
export type SlotKind = 'ME' | 'GSE-S' | 'GSE-B' | 'GSE-H';

export interface Course {
  title: string;
  lec: number;
  prac: number;
  credits: number;
  type: CourseType;
  prereqs: string[];
  majorGpa: boolean;
  category: string;
  description: string;
  difficulty: number;
  difficultyReason: string;
  topics?: string[];
  tip?: string;
  coreq?: string;
  group?: 'sci' | 'bus' | 'hum';
  brief?: boolean;
  slot?: SlotKind;
}

export interface StudySemester {
  id: string;
  label: string;
  number: number;
  kind: 'regular' | 'summer';
  courses: string[];
}

export interface ElectiveGroup {
  label: string;
  slot: SlotKind;
  count: number;
  credits?: number;
  codes: string[];
}

export interface Program {
  id: string;
  university: string;
  universityShort: string;
  name: string;
  version: string;
  totalCredits: number;
  caps: { regular: number; graduating: number; summer: number; summerMaxCourses: number };
  requirementTargets: Record<CourseType, { label: string; target: number }>;
  typeNames: Record<CourseType, string>;
  categories: Record<string, string>;
  semesters: StudySemester[];
  electiveGroups: Record<SlotKind, ElectiveGroup>;
  courses: Record<string, Course>;
}

export interface ProgramIndexEntry {
  id: string;
  university: string;
  universityShort: string;
  name: string;
  file: string;
  available: boolean;
}

// ---------- User record ----------
export type Grade = 'A' | 'A-' | 'B+' | 'B' | 'B-' | 'C+' | 'C' | 'C-' | 'D+' | 'D' | 'F';
export const GRADES: Grade[] = ['A', 'A-', 'B+', 'B', 'B-', 'C+', 'C', 'C-', 'D+', 'D', 'F'];

export interface HistoryCourse {
  code: string;
  status: 'passed' | 'failed';
  grade?: Grade;
}
export interface HistoryTerm {
  termLabel: string;
  courses: HistoryCourse[];
}
export interface PlanTerm {
  id: string;
  name: string;
  kind: 'regular' | 'summer';
  graduating: boolean;
  courses: string[];
}
export type Day = 'U' | 'M' | 'T' | 'W' | 'H';
export const DAYS: Day[] = ['U', 'M', 'T', 'W', 'H'];
export const DAY_NAMES: Record<Day, string> = { U: 'Sunday', M: 'Monday', T: 'Tuesday', W: 'Wednesday', H: 'Thursday' };
export const DAY_SHORT: Record<Day, string> = { U: 'Sun', M: 'Mon', T: 'Tue', W: 'Wed', H: 'Thu' };

export interface Meeting {
  days: Day[];
  start: string; // "HH:MM" 24h
  end: string;
  building: string;
  room: string;
  online: boolean;
}
export interface ScheduleEntry {
  code: string;
  section: string;
  instructor: string;
  meetings: Meeting[];
  exam: { date: string; start: string; end: string } | null;
}

export type PaletteId = 'midnight' | 'rose' | 'ocean' | 'forest' | 'sunset' | 'mono';
export type Mode = 'light' | 'dark';
export interface ThemeChoice {
  palette: PaletteId;
  mode: Mode;
  /** 'glass' (default): frosted panels, blobs and highlights. 'static': plain solid panels, no effects. */
  style?: 'glass' | 'static';
}

export interface UniversityRequest {
  name: string;
  email: string;
  newsletter: boolean;
  at: string;
}

export interface CurrentTerm {
  year: number;
  semester: 1 | 2;
}

export interface User {
  id: string;
  username: string;
  passwordHash: string;
  displayName: string;
  university: string;
  programId: string;
  currentTerm: CurrentTerm | null;
  history: HistoryTerm[];
  current: string[];
  plan: PlanTerm[];
  schedule: ScheduleEntry[];
  theme: ThemeChoice;
  dashboard: { order: string[]; hidden: string[]; sizes?: Record<string, { span: number; h?: number }> };
  universityRequest?: UniversityRequest;
  onboarding: { done: boolean; step: number };
  createdAt: string;
}
