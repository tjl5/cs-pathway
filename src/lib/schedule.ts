import { DAY_NAMES, DAYS, type Day, type ScheduleEntry } from './types';

export const toMin = (t: string) => {
  const [h, m] = t.split(':').map(Number);
  return h * 60 + (m || 0);
};
export const fmt12 = (min: number) => {
  const h = Math.floor(min / 60), m = min % 60;
  return `${h > 12 ? h - 12 : h === 0 ? 12 : h}:${String(m).padStart(2, '0')}`;
};
export const ampm = (min: number) => (min < 720 ? 'AM' : 'PM');
export const fmtTime = (t: string) => `${fmt12(toMin(t))} ${ampm(toMin(t))}`;
export const fmtRange = (s: string, e: string) => {
  const a = toMin(s), b = toMin(e);
  return ampm(a) === ampm(b) ? `${fmt12(a)} – ${fmt12(b)} ${ampm(b)}` : `${fmt12(a)} ${ampm(a)} – ${fmt12(b)} ${ampm(b)}`;
};
export const fmtDuration = (min: number) => (min >= 60 ? `${Math.floor(min / 60)} h${min % 60 ? ` ${min % 60} m` : ''}` : `${min} min`);

export const parseDate = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
};
export const dayDiff = (a: Date, b: Date) => Math.round((b.getTime() - a.getTime()) / 86400000);
export const fmtDate = (iso: string, opts: Intl.DateTimeFormatOptions = { weekday: 'short', day: 'numeric', month: 'short' }) =>
  parseDate(iso).toLocaleDateString('en-GB', opts);
export const todayISO = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

export interface Clash {
  a: string;
  b: string;
  day: Day;
  label: string;
}
/** Two meetings on the same day whose times overlap. */
export function findClashes(entries: ScheduleEntry[]): Clash[] {
  const slots: { code: string; day: Day; s: number; e: number }[] = [];
  for (const en of entries)
    for (const m of en.meetings) for (const day of m.days) slots.push({ code: en.code, day, s: toMin(m.start), e: toMin(m.end) });
  const out: Clash[] = [];
  for (let i = 0; i < slots.length; i++)
    for (let j = i + 1; j < slots.length; j++) {
      const x = slots[i], y = slots[j];
      if (x.day === y.day && x.s < y.e && y.s < x.e && x.code !== y.code) {
        const os = Math.max(x.s, y.s), oe = Math.min(x.e, y.e);
        out.push({ a: x.code, b: y.code, day: x.day, label: `${x.code} and ${y.code} overlap on ${DAY_NAMES[x.day]}, ${fmt12(os)}–${fmt12(oe)} ${ampm(oe)}` });
      }
    }
  return out;
}

/** Two finals on the same date whose times overlap. */
export function findExamClashes(entries: ScheduleEntry[]): string[] {
  const ex = entries.filter((e) => e.exam?.date && e.exam.start && e.exam.end);
  const out: string[] = [];
  for (let i = 0; i < ex.length; i++)
    for (let j = i + 1; j < ex.length; j++) {
      const a = ex[i].exam!, b = ex[j].exam!;
      if (a.date === b.date && toMin(a.start) < toMin(b.end) && toMin(b.start) < toMin(a.end))
        out.push(`${ex[i].code} and ${ex[j].code} finals overlap on ${fmtDate(a.date)}`);
    }
  return out;
}

export interface FinalItem {
  code: string;
  date: string;
  start: string;
  end: string;
  prepDays: number | null; // free days since the previous final; null for the first one
}
export function finalsTimeline(entries: ScheduleEntry[]): FinalItem[] {
  const list = entries
    .filter((e) => e.exam?.date)
    .map((e) => ({ code: e.code, date: e.exam!.date, start: e.exam!.start, end: e.exam!.end }))
    .sort((a, b) => a.date.localeCompare(b.date) || a.start.localeCompare(b.start));
  return list.map((f, i) => {
    if (i === 0) return { ...f, prepDays: null };
    const gap = dayDiff(parseDate(list[i - 1].date), parseDate(f.date)) - 1;
    return { ...f, prepDays: Math.max(0, gap) };
  });
}
export const prepLabel = (n: number | null) =>
  n === null ? 'first final' : n === 0 ? 'no prep day' : `${n} prep day${n > 1 ? 's' : ''}`;

export function daySummary(entries: ScheduleEntry[], day: Day) {
  const ms = entries.flatMap((e) => e.meetings.filter((m) => m.days.includes(day) && !m.online).map((m) => ({ s: toMin(m.start), e: toMin(m.end) })));
  if (!ms.length) return null;
  const mins = ms.reduce((a, m) => a + (m.e - m.s), 0);
  const s = Math.min(...ms.map((m) => m.s)), e = Math.max(...ms.map((m) => m.e));
  return { count: ms.length, mins, start: s, end: e };
}

/** Each scheduled course gets a stable colour index in the user's order. */
export const colourIndex = (entries: ScheduleEntry[], code: string) => {
  const codes = [...new Set(entries.map((e) => e.code))];
  return Math.max(0, codes.indexOf(code));
};

export const ALL_DAYS = DAYS;
