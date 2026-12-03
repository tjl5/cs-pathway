import type { HistoryTerm, Meeting, PlanTerm, ScheduleEntry, User } from './types';

/** The demo account mirrors the legacy planner's record: Years 1–2 done, Year 3 Semester 5 in progress. */
const passed = (codes: string[], failed: string[] = []) =>
  codes.map((code) => ({ code, status: failed.includes(code) ? ('failed' as const) : ('passed' as const) }));

export const DEMO_HISTORY: HistoryTerm[] = [
  { termLabel: 'Year 1 · Semester 1', courses: passed(['ITCE 101', 'ITCS 106', 'ENGL 157', 'MATHS 101', 'PHYCS 101']) },
  { termLabel: 'Year 1 · Semester 2', courses: passed(['ITCS 107', 'PHYCS 102', 'ARAB 110', 'MATHS 102'], ['PHYCS 102']) },
  { termLabel: 'Year 2 · Semester 3', courses: passed(['ITCS 214', 'STAT 273', 'ITNE 233', 'ITCS 258']) },
  { termLabel: 'Year 2 · Semester 4', courses: passed(['ITCC 240', 'ITCS 223', 'ITCS 285', 'ENGL 219', 'MATHS 211'], ['MATHS 211']) },
  { termLabel: 'Taken outside the plan', courses: passed(['HIST 122', 'HRLC 107']) },
];

export const DEMO_CURRENT = ['ITCS 347', 'ITCS 316', 'ITCS 333', 'ITCS 396', 'MKT 261'];

export const DEMO_PLAN: PlanTerm[] = [
  { id: 'y3s6', name: 'Year 3 · Semester 6', kind: 'regular', graduating: false, courses: ['ITSE 389', 'ITCS 317', 'ITCS 325', 'ITCS 303', 'ITCS 355', 'ISLM 101'] },
  { id: 'y3su', name: 'Year 3 · Summer', kind: 'summer', graduating: false, courses: ['PHYCS 102', 'MATHS 211'] },
  { id: 'y4s7', name: 'Year 4 · Semester 7', kind: 'regular', graduating: false, courses: ['ITCS 428', 'ITCS 433', 'ME-1', 'ME-2', 'ITCS 498'] },
  { id: 'y4s8', name: 'Year 4 · Semester 8', kind: 'regular', graduating: false, courses: ['ME-3', 'ME-4', 'GSE-H', 'ITCS 441', 'ITSE 489'] },
  { id: 'y4su', name: 'Year 4 · Summer', kind: 'summer', graduating: false, courses: ['ITCS 483'] },
];

const m = (days: Meeting['days'], start: string, end: string, room: string): Meeting => ({
  days,
  start,
  end,
  building: room === 'Online' ? '' : 'S40',
  room: room === 'Online' ? '' : room,
  online: room === 'Online',
});

/** A sample timetable for the demo's current courses (times and rooms are illustrative). */
export const DEMO_SCHEDULE: ScheduleEntry[] = [
  { code: 'ITCS 347', section: '1', instructor: 'Sample instructor', meetings: [m(['U', 'T', 'H'], '09:00', '09:50', '2045')], exam: { date: '2027-01-09', start: '08:30', end: '10:30' } },
  { code: 'ITCS 316', section: '2', instructor: 'Sample instructor', meetings: [m(['U', 'T', 'H'], '10:00', '10:50', '2048')], exam: { date: '2027-01-10', start: '11:30', end: '13:30' } },
  { code: 'ITCS 333', section: '1', instructor: 'Sample instructor', meetings: [m(['M', 'W'], '13:00', '14:15', '1047')], exam: { date: '2027-01-13', start: '08:30', end: '10:30' } },
  { code: 'ITCS 396', section: '3', instructor: 'Sample instructor', meetings: [m(['M', 'W'], '14:30', '15:45', '2046')], exam: { date: '2027-01-17', start: '14:30', end: '16:30' } },
  { code: 'MKT 261', section: '1', instructor: 'Sample instructor', meetings: [m(['U', 'T', 'H'], '21:00', '21:50', 'Online')], exam: { date: '2027-01-14', start: '11:30', end: '13:30' } },
];

export const demoInit = (): Partial<User> => ({
  displayName: 'Demo student',
  university: 'University of Bahrain',
  programId: 'uob-bsc-cs-2024',
  currentTerm: { year: 3, semester: 1 },
  history: DEMO_HISTORY,
  current: DEMO_CURRENT,
  plan: DEMO_PLAN,
  schedule: DEMO_SCHEDULE,
  theme: { palette: 'midnight', mode: 'dark' },
  onboarding: { done: true, step: 0 },
});
