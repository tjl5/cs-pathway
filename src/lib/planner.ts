import type { Course, CourseType, CurrentTerm, PlanTerm, Program, SlotKind, User } from './types';

export type Status = 'done' | 'cur' | 'plan' | 'fail' | 'avail' | 'lock' | 'slot';
export const STATUS_LABEL: Record<Status, string> = {
  done: 'Completed',
  cur: 'In progress',
  plan: 'Planned',
  fail: 'Failed · needs retake',
  avail: 'Available',
  lock: 'Prerequisites pending',
  slot: 'Placeholder',
};

/** Everything the planner needs, computed once per render from the program and user record. */
export interface Derived {
  program: Program;
  plan: PlanTerm[];
  passed: Set<string>;
  failed: Set<string>; // failed and not (yet) passed
  current: Set<string>;
  passedIn: Map<string, string>;
  failedIn: Map<string, string>;
  where: Map<string, string>; // code -> plan term id
}

export function derive(program: Program, user: Pick<User, 'history' | 'current' | 'plan'>): Derived {
  const passed = new Set<string>();
  const failedAll = new Set<string>();
  const passedIn = new Map<string, string>();
  const failedIn = new Map<string, string>();
  for (const t of user.history) {
    for (const c of t.courses) {
      if (!program.courses[c.code]) continue;
      if (c.status === 'passed') {
        passed.add(c.code);
        passedIn.set(c.code, t.termLabel);
      } else {
        failedAll.add(c.code);
        failedIn.set(c.code, t.termLabel);
      }
    }
  }
  const current = new Set(user.current.filter((c) => program.courses[c]));
  const failed = new Set([...failedAll].filter((c) => !passed.has(c)));
  const where = new Map<string, string>();
  for (const t of user.plan) for (const c of t.courses) where.set(c, t.id);
  return { program, plan: user.plan, passed, failed, current, passedIn, failedIn, where };
}

export const course = (d: Derived, code: string): Course => d.program.courses[code];
export const sumCredits = (program: Program, codes: string[]) =>
  codes.reduce((a, c) => a + (program.courses[c]?.credits ?? 0), 0);

export const capOf = (program: Program, t: Pick<PlanTerm, 'kind' | 'graduating'>) =>
  t.kind === 'summer' ? program.caps.summer : t.graduating ? program.caps.graduating : program.caps.regular;

/** Plan terms are ordered after the current term: plan[0] has index 1. */
export const termIndex = (d: Derived, termId: string) => d.plan.findIndex((t) => t.id === termId) + 1;
export const termById = (d: Derived, id: string | null | undefined) => d.plan.find((t) => t.id === id);

export function slotKindFor(c: Course): SlotKind | null {
  if (c.slot) return null;
  if (c.type === 'ME') return 'ME';
  if (c.group === 'sci') return 'GSE-S';
  if (c.group === 'bus') return 'GSE-B';
  if (c.group === 'hum') return 'GSE-H';
  return null;
}

export function status(d: Derived, code: string): Status {
  const c = course(d, code);
  if (!c) return 'avail';
  if (c.slot) return 'slot';
  if (d.passed.has(code)) return 'done';
  if (d.current.has(code)) return 'cur';
  if (d.where.has(code)) return 'plan';
  if (d.failed.has(code)) return 'fail';
  return missingPrereqs(d, code, 1).length ? 'lock' : 'avail';
}

export function creditsBefore(d: Derived, idx: number) {
  let n = 0;
  d.passed.forEach((c) => (n += course(d, c).credits));
  d.current.forEach((c) => (n += course(d, c).credits));
  for (let i = 0; i < idx - 1 && i < d.plan.length; i++) n += sumCredits(d.program, d.plan[i].courses);
  return n;
}

export interface PrereqState {
  ok: boolean;
  kind: 'dept' | 'cr' | 'co' | 'done' | 'cur' | 'plan' | 'late' | 'fail' | 'missing';
  code?: string;
  have?: number;
  where?: string;
}

export function prereqState(d: Derived, pre: string, idx: number): PrereqState {
  if (pre === 'DEPT') return { ok: true, kind: 'dept' };
  if (pre === '85CR') {
    const have = creditsBefore(d, idx);
    return { ok: have >= 85, kind: 'cr', have };
  }
  const code = pre.replace('*', '');
  if (pre.endsWith('*')) return { ok: true, kind: 'co', code };
  if (d.passed.has(code)) return { ok: true, kind: 'done', code };
  if (d.current.has(code)) return { ok: true, kind: 'cur', code };
  const w = d.where.get(code);
  if (w && termIndex(d, w) < idx) return { ok: true, kind: 'plan', code, where: w };
  return { ok: false, kind: w ? 'late' : d.failed.has(code) ? 'fail' : 'missing', code, where: w };
}

export function missingPrereqs(d: Derived, code: string, idx: number): string[] {
  return (course(d, code)?.prereqs ?? [])
    .map((p) => prereqState(d, p, idx))
    .filter((r) => !r.ok)
    .map((r) => {
      if (r.kind === 'cr') return `85 passed credits (you'd have ${r.have})`;
      if (r.kind === 'late') return `${r.code} (planned in ${termById(d, r.where)?.name}, too late)`;
      if (r.kind === 'fail') return `${r.code} (failed, retake it first)`;
      return r.code!;
    });
}

export interface PlaceCheck {
  ok: boolean;
  reasons: string[];
  warns: string[];
  cr: number;
  cap: number;
  replacing: string | null;
}

export function canPlace(d: Derived, code: string, termId: string): PlaceCheck {
  const term = termById(d, termId);
  const c = course(d, code);
  const reasons: string[] = [];
  const warns: string[] = [];
  if (!term || !c) return { ok: false, reasons: ['This term is locked'], warns, cr: 0, cap: 0, replacing: null };
  if (d.passed.has(code)) reasons.push('Already completed');
  if (d.current.has(code)) reasons.push("You're taking this right now");
  let list = term.courses.filter((x) => x !== code);
  let replacing: string | null = null;
  const sk = slotKindFor(c);
  if (sk) {
    const s = list.find((x) => course(d, x)?.slot === sk);
    if (s) {
      replacing = s;
      list = list.filter((x) => x !== s);
    }
  }
  const cr = sumCredits(d.program, list) + c.credits;
  const cap = capOf(d.program, term);
  if (cr > cap) reasons.push(`Would be ${cr}/${cap} credit hours, over the ${cap}-hour ${term.kind === 'summer' ? 'summer ' : ''}limit`);
  if (term.kind === 'summer' && list.length + 1 > d.program.caps.summerMaxCourses)
    reasons.push(`Summer terms allow at most ${d.program.caps.summerMaxCourses} courses`);
  if (!c.slot) {
    const miss = missingPrereqs(d, code, termIndex(d, termId));
    if (miss.length) reasons.push('Missing prerequisite: ' + miss.join(', '));
    if (c.prereqs.includes('DEPT')) warns.push('Needs department approval');
    if (c.coreq) warns.push(`Co-requisite: ${c.coreq} must be taken alongside`);
  }
  return { ok: reasons.length === 0, reasons, warns, cr, cap, replacing };
}

/** Returns the new plan (pure) and a note to show in the toast. Assumes canPlace(...).ok. */
export function placeCourse(d: Derived, code: string, termId: string): { plan: PlanTerm[]; note: string } {
  const chk = canPlace(d, code, termId);
  const from = d.where.get(code) ?? null;
  let plan = d.plan.map((t) => ({ ...t, courses: t.courses.filter((x) => x !== code) }));
  let note = '';
  const target = plan.find((t) => t.id === termId)!;
  if (chk.replacing) {
    const i = d.plan.find((t) => t.id === termId)!.courses.indexOf(chk.replacing);
    target.courses = target.courses.filter((x) => x !== chk.replacing);
    target.courses.splice(Math.min(i, target.courses.length), 0, code);
    note = `Replaced the "${course(d, chk.replacing).title}" placeholder.`;
  } else {
    target.courses.push(code);
    const sk = slotKindFor(course(d, code));
    if (sk && !from) {
      // Picking a real elective uses up one placeholder elsewhere in the plan.
      const other = [...plan].reverse().find((t) => t.id !== termId && t.courses.some((x) => course(d, x)?.slot === sk));
      if (other) {
        const sl = other.courses.find((x) => course(d, x)?.slot === sk)!;
        other.courses = other.courses.filter((x) => x !== sl);
        note = `Removed the "${course(d, sl).title}" placeholder from ${other.name}.`;
      }
    }
  }
  plan = plan.map((t) => ({ ...t }));
  return { plan, note };
}

export const removeFromPlan = (plan: PlanTerm[], code: string) =>
  plan.map((t) => ({ ...t, courses: t.courses.filter((c) => c !== code) }));

/**
 * Remove a course from the plan. A real elective leaves its placeholder slot behind in the same
 * spot (e.g. "ITXX Elective 2"), as long as that elective group still needs a pick.
 */
export function removeCourse(d: Derived, code: string): { plan: PlanTerm[]; restored: string | null } {
  const termId = d.where.get(code);
  const plan = removeFromPlan(d.plan, code);
  const sk = slotKindFor(course(d, code));
  if (!termId || !sk) return { plan, restored: null };
  const g = d.program.electiveGroups[sk];
  const inPlan = new Set(plan.flatMap((t) => t.courses));
  const has = (c: string) => d.passed.has(c) || d.current.has(c) || inPlan.has(c);
  const picked = g.codes.filter(has).length;
  const slots = Object.entries(d.program.courses).filter(([, c]) => c.slot === sk).map(([k]) => k);
  const openSlots = slots.filter((k) => inPlan.has(k)).length;
  if (picked + openSlots >= g.count) return { plan, restored: null };
  const slot = slots.find((k) => !inPlan.has(k));
  if (!slot) return { plan, restored: null };
  const i = d.plan.find((t) => t.id === termId)!.courses.indexOf(code);
  return {
    plan: plan.map((t) => (t.id === termId ? { ...t, courses: [...t.courses.slice(0, i), slot, ...t.courses.slice(i)] } : t)),
    restored: slot,
  };
}

export function scanIssues(d: Derived) {
  const issues: Record<string, string[]> = {};
  for (const t of d.plan)
    for (const c of t.courses) {
      if (course(d, c)?.slot) continue;
      const m = missingPrereqs(d, c, termIndex(d, t.id));
      if (m.length) issues[c] = m;
    }
  const over = d.plan
    .filter((t) => sumCredits(d.program, t.courses) > capOf(d.program, t) || (t.kind === 'summer' && t.courses.length > d.program.caps.summerMaxCourses))
    .map((t) => t.id);
  return { issues, over };
}

export function stats(d: Derived) {
  let done = 0, cur = 0, plan = 0;
  d.passed.forEach((c) => (done += course(d, c).credits));
  d.current.forEach((c) => (cur += course(d, c).credits));
  d.plan.forEach((t) => (plan += sumCredits(d.program, t.courses)));
  const total = d.program.totalCredits;
  return { done, cur, plan, total, unplanned: Math.max(0, total - done - cur - plan) };
}

export function requirementBreakdown(d: Derived) {
  const by = {} as Record<CourseType, { done: number; cur: number; plan: number }>;
  (Object.keys(d.program.requirementTargets) as CourseType[]).forEach((k) => (by[k] = { done: 0, cur: 0, plan: 0 }));
  const add = (code: string, key: 'done' | 'cur' | 'plan') => {
    const c = course(d, code);
    if (c && by[c.type]) by[c.type][key] += c.credits;
  };
  d.passed.forEach((c) => add(c, 'done'));
  d.current.forEach((c) => add(c, 'cur'));
  d.plan.forEach((t) => t.courses.forEach((c) => add(c, 'plan')));
  return by;
}

export function unlocks(program: Program, code: string) {
  return Object.entries(program.courses)
    .filter(([, c]) => c.prereqs.some((p) => p.replace('*', '') === code))
    .map(([k]) => k);
}

export function topicsOf(c: Course): string[] {
  if (c.topics) return c.topics;
  const m = c.description.match(/Topics include (.*)/i);
  if (!m) return [];
  return m[1]
    .replace(/\.$/, '')
    .split(/,\s*(?![^()]*\))/)
    .map((s) => s.replace(/^and\s+/, '').trim())
    .filter(Boolean)
    .map((s) => s.charAt(0).toUpperCase() + s.slice(1))
    .slice(0, 14);
}

export const diffLabel = (n: number) => (n <= 1.5 ? 'Light' : n <= 2.5 ? 'Manageable' : n <= 3.5 ? 'Challenging' : n <= 4.25 ? 'Hard' : 'Very hard');
export const diffColor = (n: number) => (n <= 1.5 ? '#4ade80' : n <= 2.5 ? '#a3e635' : n <= 3.5 ? '#fbbf24' : n <= 4.25 ? '#fb923c' : '#f87171');

// ---------- Terms ----------
export const termNumber = (t: CurrentTerm) => (t.year - 1) * 2 + t.semester;
export const termLabel = (n: number) => `Year ${Math.ceil(n / 2)} · Semester ${n}`;
export const currentTermLabel = (t: CurrentTerm | null) => (t ? termLabel(termNumber(t)) : 'Current semester');

export function nextTermName(plan: PlanTerm[], kind: 'regular' | 'summer', current: CurrentTerm | null) {
  const nums = plan
    .map((t) => /Semester (\d+)/.exec(t.name))
    .filter(Boolean)
    .map((m) => Number(m![1]));
  const last = Math.max(current ? termNumber(current) : 0, ...nums, 0);
  if (kind === 'regular') return termLabel(last + 1);
  const n = plan.filter((t) => t.kind === 'summer').length + 1;
  return `Year ${Math.max(1, Math.ceil(last / 2))} · Summer${n > 1 ? ' ' + n : ''}`;
}

/**
 * Builds the remaining plan from the official study-plan order, respecting caps and prerequisites.
 * Courses keep their study-plan pace; behind-schedule courses and retakes go first, and a light
 * term pulls in courses from the following semester.
 */
export function generatePlan(
  program: Program,
  passed: Set<string>,
  current: Set<string>,
  failed: Set<string>,
  cur: CurrentTerm,
): PlanTerm[] {
  const C = program.courses;
  const taken = (c: string) => passed.has(c) || current.has(c);
  type Item = { code: string; n: number; summer: boolean };
  let remaining: Item[] = [];
  for (const s of program.semesters)
    for (const c of s.courses) if (!taken(c)) remaining.push({ code: c, n: s.number, summer: s.kind === 'summer' });

  // Electives already covered remove their placeholders; failed electives take a placeholder's spot.
  for (const kind of ['ME', 'GSE-S', 'GSE-B', 'GSE-H'] as SlotKind[]) {
    const real = Object.keys(C).filter((k) => slotKindFor(C[k]) === kind);
    let covered = 0;
    for (const k of real) if (taken(k)) covered += kind === 'ME' ? Math.round(C[k].credits / 3) : 1;
    for (let i = 0; i < covered; i++) {
      const idx = remaining.findIndex((r) => C[r.code].slot === kind);
      if (idx >= 0) remaining.splice(idx, 1);
    }
    for (const f of real.filter((k) => failed.has(k) && !taken(k))) {
      const idx = remaining.findIndex((r) => C[r.code].slot === kind);
      if (idx >= 0) remaining[idx] = { ...remaining[idx], code: f };
    }
  }
  remaining = remaining.sort((a, b) => a.n - b.n);

  const placed = new Set<string>();
  let credits = 0;
  passed.forEach((c) => (credits += C[c]?.credits ?? 0));
  current.forEach((c) => (credits += C[c]?.credits ?? 0));
  const prereqsOk = (code: string) =>
    C[code].prereqs.every((p) => {
      if (p === 'DEPT' || p.endsWith('*')) return true;
      if (p === '85CR') return credits >= 85;
      return taken(p) || placed.has(p);
    });

  const plan: PlanTerm[] = [];
  const start = termNumber(cur) + 1;
  for (let n = start; remaining.length && n < start + 12; n++) {
    const term: PlanTerm = { id: `t${n}`, name: termLabel(n), kind: 'regular', graduating: false, courses: [] };
    let cr = 0;
    for (const pass of [0, 1]) {
      for (const it of remaining) {
        if (it.summer || term.courses.includes(it.code)) continue;
        if (pass === 0 && it.n > n) continue;
        if (pass === 1 && (it.n > n + 1 || cr >= 12)) continue;
        const c = C[it.code];
        if (cr + c.credits > program.caps.regular || !prereqsOk(it.code)) continue;
        term.courses.push(it.code);
        cr += c.credits;
      }
    }
    remaining = remaining.filter((r) => !term.courses.includes(r.code));
    term.courses.forEach((c) => placed.add(c));
    credits += cr;
    if (term.courses.length) plan.push(term);
    if (n % 2 === 0) {
      const tr = remaining.find((r) => r.summer);
      if (tr && tr.n <= n && prereqsOk(tr.code)) {
        plan.push({ id: `s${n}`, name: `Year ${n / 2} · Summer`, kind: 'summer', graduating: false, courses: [tr.code] });
        remaining = remaining.filter((r) => r !== tr);
        placed.add(tr.code);
        credits += C[tr.code].credits;
      }
    }
  }
  return plan;
}
