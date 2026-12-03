import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { loadProgramIndex, useApp, usePageTitle } from '../lib/app';
import { store, StoreError } from '../lib/store';
import { currentTermLabel, derive, generatePlan, sumCredits, termNumber } from '../lib/planner';
import { GRADES, type CurrentTerm, type Grade, type Program, type ProgramIndexEntry, type SlotKind, type StudySemester, type ThemeChoice } from '../lib/types';
import { Brand, useSpecular } from '../components/AppShell';
import { Button, ComingSoon, Modal } from '../components/ui/primitives';
import { Icon } from '../components/ui/Icon';
import { CourseSearch } from '../components/CourseSearch';
import { ThemePicker } from '../components/ThemePicker';
import { useToast } from '../components/ui/Toast';

type PastRow = { code: string; slot?: SlotKind; status: 'passed' | 'failed' | 'none'; grade?: Grade };
type CurRow = { code: string; slot?: SlotKind; checked: boolean };
type Step =
  | { key: 'welcome' | 'uni' | 'major' | 'where' | 'outside' | 'current' | 'name' | 'done' }
  | { key: string; sem: StudySemester };

const OUTSIDE = 'Taken outside the plan';
const OTHER_MAJORS = ['B.Sc. Information Systems', 'B.Sc. Computer Engineering', 'B.Sc. Cyber Security', 'B.Sc. Computer Science (2019 plan)'];

export function Onboarding() {
  const { user: maybeUser, program, update, previewTheme } = useApp();
  const user = maybeUser!;
  const toast = useToast();
  const navigate = useNavigate();
  useSpecular();

  const curN = user.currentTerm ? termNumber(user.currentTerm) : 0;
  const steps: Step[] = useMemo(() => {
    const s: Step[] = [{ key: 'welcome' }, { key: 'uni' }, { key: 'major' }, { key: 'where' }];
    if (program && curN > 0) {
      for (const sem of program.semesters) if (sem.number < curN) s.push({ key: 'past-' + sem.id, sem });
      if (curN > 1) s.push({ key: 'outside' });
    }
    s.push({ key: 'current' }, { key: 'name' }, { key: 'done' });
    return s;
  }, [program, curN]);

  const idx = Math.min(user.onboarding.step, steps.length - 1);
  const step = steps[idx];
  usePageTitle(`Set up · step ${idx + 1} of ${steps.length}`);

  // ---- drafts (committed to the user record on Next, so progress survives a refresh) ----
  const [past, setPast] = useState<Record<string, PastRow[]>>({});
  const [outside, setOutside] = useState<PastRow[] | null>(null);
  const [cur, setCur] = useState<CurRow[] | null>(null);
  const [name, setName] = useState(user.displayName);
  const [theme, setTheme] = useState<ThemeChoice>(user.theme);
  const [where, setWhere] = useState<CurrentTerm>(user.currentTerm ?? { year: 1, semester: 1 });

  useEffect(() => () => previewTheme(null), [previewTheme]);
  useEffect(() => {
    previewTheme(step.key === 'name' ? theme : null);
  }, [step.key, theme, previewTheme]);

  const historyRows = (label: string): PastRow[] | null => {
    const h = user.history.find((t) => t.termLabel === label);
    return h ? h.courses.map((c) => ({ code: c.code, status: c.status, grade: c.grade })) : null;
  };
  const pastRows = (sem: StudySemester): PastRow[] =>
    past[sem.id] ??
    historyRows(sem.label) ??
    sem.courses.map((c) => {
      const slot = program!.courses[c].slot;
      return slot ? { code: '', slot, status: 'passed' as const } : { code: c, status: 'passed' as const };
    });
  const outsideRows = outside ?? historyRows(OUTSIDE) ?? [];
  const curRows = (): CurRow[] => {
    if (cur) return cur;
    if (user.current.length) return user.current.map((code) => ({ code, checked: true }));
    if (!program) return [];
    const d = derive(program, { history: user.history, current: [], plan: [] });
    const sem = program.semesters.find((s) => s.number === curN && s.kind === 'regular');
    const rows: CurRow[] = (sem?.courses ?? [])
      .filter((c) => !d.passed.has(c))
      .map((c) => {
        const slot = program.courses[c].slot;
        return slot ? { code: '', slot, checked: true } : { code: c, checked: true };
      });
    d.failed.forEach((c) => rows.push({ code: c, checked: false }));
    return rows;
  };

  const go = (to: number) => update((u) => ({ ...u, onboarding: { ...u.onboarding, step: Math.max(0, Math.min(to, steps.length - 1)) } }));

  const commitHistory = (label: string, rows: PastRow[]) =>
    update((u) => {
      const courses = rows.filter((r) => r.code && r.status !== 'none').map((r) => ({ code: r.code, status: r.status as 'passed' | 'failed', ...(r.grade ? { grade: r.grade } : {}) }));
      const others = u.history.filter((t) => t.termLabel !== label);
      const history = courses.length ? [...others, { termLabel: label, courses }] : others;
      // keep the official order: plan terms first in study-plan order, the outside bucket last
      const order = (l: string) => (l === OUTSIDE ? 999 : (program?.semesters.findIndex((s) => s.label === l) ?? 500));
      history.sort((a, b) => order(a.termLabel) - order(b.termLabel));
      return { ...u, history };
    });

  const canNext = (() => {
    if (step.key === 'uni') return user.university === 'University of Bahrain';
    if (step.key === 'major') return !!user.programId && !!program;
    if (step.key === 'name') return !!name.trim();
    return true;
  })();

  const next = () => {
    if (!canNext) return;
    if (step.key === 'where') {
      // changing the current term can change which past steps exist
      update((u) => ({ ...u, currentTerm: where }));
    } else if ('sem' in step) commitHistory(step.sem.label, pastRows(step.sem));
    else if (step.key === 'outside') commitHistory(OUTSIDE, outsideRows);
    else if (step.key === 'current') update((u) => ({ ...u, current: [...new Set(curRows().filter((r) => r.checked && r.code).map((r) => r.code))] }));
    else if (step.key === 'name') update((u) => ({ ...u, displayName: name.trim(), theme }));
    go(idx + 1);
  };

  const finish = () => {
    if (!program || !user.currentTerm) return;
    const d = derive(program, { history: user.history, current: user.current, plan: [] });
    const plan = generatePlan(program, d.passed, d.current, d.failed, user.currentTerm);
    update((u) => ({ ...u, plan, onboarding: { done: true, step: 0 } }));
    navigate('/', { replace: true });
    toast(`Plan built: ${plan.length} term${plan.length === 1 ? '' : 's'} ahead`, 'ok', 'Drag courses between terms any time.');
  };

  const pct = Math.round((idx / (steps.length - 1)) * 100);

  return (
    <main className="onboard" id="main">
      <div className="onboard-top">
        <Brand sub="Setting up" />
        <span className="faint" style={{ fontSize: 12.5 }}>
          Step {idx + 1} of {steps.length} · saved as you go
        </span>
      </div>
      <div className="progress" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Setup progress">
        <i style={{ width: `${pct}%` }} />
      </div>

      <section className="glass onboard-card" key={step.key}>
        {step.key === 'welcome' && (
          <>
            <div className="ob-orb">👋</div>
            <h1>Welcome to CS Pathway</h1>
            <p className="muted">
              A few quick questions and you’ll have your whole degree mapped out: what you’ve done, what you’re taking now, and every term
              ahead.
            </p>
            <div className="callout blue">
              <b>Tip:</b> Keep your academic transcript next to you to tick courses accurately.
            </div>
            <ComingSoon name="Import transcript" description="Upload once, details extracted, document discarded." icon="upload" />
          </>
        )}

        {step.key === 'uni' && <UniversityStep />}
        {step.key === 'major' && <MajorStep />}

        {step.key === 'where' && (
          <>
            <h1>Where are you now?</h1>
            <p className="muted">Pick the year and semester you’re in right now.</p>
            <div className="field">
              <span>Year</span>
              <div className="seg big">
                {[1, 2, 3, 4, 5, 6].map((y) => (
                  <button type="button" key={y} aria-pressed={where.year === y} onClick={() => setWhere({ ...where, year: y })}>
                    Year {y}
                  </button>
                ))}
              </div>
            </div>
            <div className="field">
              <span>Semester</span>
              <div className="seg big">
                {([1, 2] as const).map((s) => (
                  <button type="button" key={s} aria-pressed={where.semester === s} onClick={() => setWhere({ ...where, semester: s })}>
                    {s === 1 ? 'First semester' : 'Second semester'}
                  </button>
                ))}
              </div>
            </div>
            <div className="callout">
              You’re in <b>{currentTermLabel(where)}</b> of the study plan.
              {termNumber(where) > 1 && ` Next we’ll go through your ${termNumber(where) - 1} past semester${termNumber(where) > 2 ? 's' : ''}.`}
            </div>
          </>
        )}

        {'sem' in step && program && (
          <PastStep
            title={step.sem.label}
            hint={step.sem.kind === 'summer' ? 'Only tick it if you’ve already done your training.' : 'Pre-filled from the study plan. Change anything that doesn’t match your transcript.'}
            program={program}
            rows={pastRows(step.sem)}
            onChange={(rows) => setPast((p) => ({ ...p, [step.sem.id]: rows }))}
          />
        )}

        {step.key === 'outside' && program && (
          <PastStep
            title="Taken outside the plan"
            hint="Courses you took earlier or later than the study plan suggests, or retakes you passed. Leave it empty if there are none."
            program={program}
            rows={outsideRows}
            onChange={setOutside}
          />
        )}

        {step.key === 'current' && program && <CurrentStep program={program} rows={curRows()} onChange={setCur} label={currentTermLabel(user.currentTerm)} />}

        {step.key === 'name' && (
          <>
            <h1>What would you like us to call you?</h1>
            <label className="field">
              <span>Your name</span>
              <input
                className="input lg"
                value={name}
                maxLength={32}
                placeholder="First name"
                autoFocus
                onChange={(e) => setName(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && next()}
              />
            </label>
            <div className="field">
              <span>Pick a theme (the whole page previews it live)</span>
              <ThemePicker value={theme} onChange={setTheme} />
            </div>
            <div className="theme-preview glass">
              <div className="tp-head">
                <span className="avatar">{(name || '?').charAt(0).toUpperCase()}</span>
                <b>Good morning, {name || 'there'}</b>
              </div>
              <div className="tp-blocks">
                <span className="tp b-done">ITCS 106</span>
                <span className="tp b-cur">ITCS 214</span>
                <span className="tp b-plan">ITCS 347</span>
                <span className="tp b-fail">MATHS 211</span>
              </div>
            </div>
          </>
        )}

        {step.key === 'done' && program && <DoneStep program={program} onFinish={finish} />}

        <div className="onboard-nav">
          {idx > 0 && (
            <Button icon="arrowLeft" onClick={() => go(idx - 1)}>
              Back
            </Button>
          )}
          {step.key !== 'done' && (
            <Button variant="solid" onClick={next} disabled={!canNext} style={{ marginLeft: 'auto' }}>
              {step.key === 'welcome' ? 'Let’s start' : 'Next'} <Icon name="arrowRight" size={15} />
            </Button>
          )}
        </div>
      </section>
    </main>
  );
}

// ---------------------------------------------------------------------------------------

function UniversityStep() {
  const { user, update } = useApp();
  const toast = useToast();
  const [form, setForm] = useState(false);
  const u = user!;
  const selected = u.university === 'University of Bahrain';
  return (
    <>
      <h1>Which university are you at?</h1>
      <div className="choice-list">
        <button type="button" className={`choice glass ${selected ? 'on' : ''}`} aria-pressed={selected} onClick={() => update((x) => ({ ...x, university: 'University of Bahrain' }))}>
          <span className="choice-ic">
            <Icon name="school" />
          </span>
          <span>
            <b>University of Bahrain</b>
            <small>UoB · Sakhir</small>
          </span>
          {selected && <Icon name="check" className="choice-check" />}
        </button>
      </div>
      {u.universityRequest ? (
        <Button disabled>
          Request recorded ✓
        </Button>
      ) : (
        <Button variant="ghost" onClick={() => setForm(true)}>
          My university isn’t listed
        </Button>
      )}
      {form && (
        <UniversityRequestModal
          onClose={() => setForm(false)}
          onSubmit={async (req) => {
            try {
              await store.recordUniversityRequest(u.id, req);
              update((x) => ({ ...x, universityRequest: req }));
              toast('Request recorded', 'ok', 'Thanks! It helps us decide which university comes next.');
              setForm(false);
            } catch (e) {
              toast(e instanceof StoreError ? e.message : 'Could not save the request', 'bad');
            }
          }}
        />
      )}
    </>
  );
}

function UniversityRequestModal({ onClose, onSubmit }: { onClose: () => void; onSubmit: (r: { name: string; email: string; newsletter: boolean; at: string }) => void }) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [newsletter, setNewsletter] = useState(false);
  return (
    <Modal title="Request your university" onClose={onClose} size="sm">
      <form
        style={{ display: 'flex', flexDirection: 'column', gap: 14 }}
        onSubmit={(e) => {
          e.preventDefault();
          if (!name.trim() || !email.trim()) return;
          onSubmit({ name: name.trim(), email: email.trim(), newsletter, at: new Date().toISOString() });
        }}
      >
        <p className="muted" style={{ fontSize: 13 }}>
          Each account can send one request. In v0.1 it’s saved in this browser only.
        </p>
        <label className="field">
          <span>University name</span>
          <input className="input" value={name} onChange={(e) => setName(e.target.value)} autoFocus />
        </label>
        <label className="field">
          <span>Email</span>
          <input className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
        </label>
        <label className="check">
          <input type="checkbox" checked={newsletter} onChange={(e) => setNewsletter(e.target.checked)} /> Send me the occasional update
        </label>
        <div className="modal-foot">
          <Button onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="primary" disabled={!name.trim() || !email.trim()}>
            Send request
          </Button>
        </div>
      </form>
    </Modal>
  );
}

function MajorStep() {
  const { user, update } = useApp();
  const [list, setList] = useState<ProgramIndexEntry[]>([]);
  useEffect(() => {
    loadProgramIndex().then(setList);
  }, []);
  return (
    <>
      <h1>What’s your major?</h1>
      <div className="choice-list">
        {list.map((p) => {
          const on = user!.programId === p.id;
          return (
            <button
              type="button"
              key={p.id}
              className={`choice glass ${on ? 'on' : ''}`}
              aria-pressed={on}
              onClick={() => update((x) => ({ ...x, programId: p.id, history: x.programId === p.id ? x.history : [], current: x.programId === p.id ? x.current : [] }))}
            >
              <span className="choice-ic">
                <Icon name="book" />
              </span>
              <span>
                <b>{p.name}</b>
                <small>{p.university} · 130 credit hours</small>
              </span>
              {on && <Icon name="check" className="choice-check" />}
            </button>
          );
        })}
        {OTHER_MAJORS.map((m) => (
          <div key={m} className="choice glass disabled" aria-disabled="true">
            <span className="choice-ic">
              <Icon name="lock" />
            </span>
            <span>
              <b>{m}</b>
              <small>Coming soon</small>
            </span>
          </div>
        ))}
      </div>
    </>
  );
}

function SlotSelect({ program, slot, value, onChange }: { program: Program; slot: SlotKind; value: string; onChange: (code: string) => void }) {
  const g = program.electiveGroups[slot];
  return (
    <select className="select" value={value} onChange={(e) => onChange(e.target.value)} aria-label={`Which ${g.label}?`}>
      <option value="">Choose your {g.label.replace('General studies · ', '').toLowerCase()} course…</option>
      {g.codes.map((c) => (
        <option key={c} value={c}>
          {c} · {program.courses[c].title}
        </option>
      ))}
    </select>
  );
}

function PastStep({ title, hint, program, rows, onChange }: { title: string; hint: string; program: Program; rows: PastRow[]; onChange: (r: PastRow[]) => void }) {
  const set = (i: number, patch: Partial<PastRow>) => onChange(rows.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  const exclude = useMemo(() => new Set(rows.map((r) => r.code).filter(Boolean)), [rows]);
  const credits = sumCredits(program, rows.filter((r) => r.status === 'passed' && r.code).map((r) => r.code));
  return (
    <>
      <h1>{title}</h1>
      <p className="muted">{hint}</p>
      <div className="tick-list">
        {rows.length === 0 && <p className="faint">Nothing here yet.</p>}
        {rows.map((r, i) => {
          const c = r.code ? program.courses[r.code] : null;
          return (
            <div key={i} className={`tick-row s-${r.status}`}>
              <div className="tick-name">
                {r.slot ? (
                  <SlotSelect program={program} slot={r.slot} value={r.code} onChange={(code) => set(i, { code })} />
                ) : (
                  <>
                    <span className="mono">{r.code}</span>
                    <span>{c?.title}</span>
                    <span className="faint">{c?.credits} cr</span>
                  </>
                )}
              </div>
              <div className="tick-ctrl">
                <div className="seg sm" role="group" aria-label={`Result for ${r.code || 'elective'}`}>
                  <button type="button" aria-pressed={r.status === 'passed'} onClick={() => set(i, { status: 'passed', grade: r.grade === 'F' ? undefined : r.grade })}>
                    Passed
                  </button>
                  <button type="button" aria-pressed={r.status === 'failed'} onClick={() => set(i, { status: 'failed', grade: 'F' })}>
                    Failed
                  </button>
                  <button type="button" aria-pressed={r.status === 'none'} onClick={() => set(i, { status: 'none', grade: undefined })}>
                    Not taken
                  </button>
                </div>
                <select
                  className="select sm"
                  value={r.grade ?? ''}
                  disabled={r.status === 'none'}
                  aria-label="Grade (optional)"
                  onChange={(e) => {
                    const g = (e.target.value || undefined) as Grade | undefined;
                    set(i, { grade: g, status: g === 'F' ? 'failed' : g ? 'passed' : r.status });
                  }}
                >
                  <option value="">Grade</option>
                  {GRADES.map((g) => (
                    <option key={g}>{g}</option>
                  ))}
                </select>
                {!program.semesters.some((s) => s.label === title && s.courses.includes(r.code)) && !r.slot && (
                  <button type="button" className="icon-btn" aria-label={`Remove ${r.code}`} onClick={() => onChange(rows.filter((_, j) => j !== i))}>
                    <Icon name="close" />
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
      <CourseSearch program={program} exclude={exclude} onPick={(code) => onChange([...rows, { code, status: 'passed' }])} />
      <p className="faint" style={{ fontSize: 12.5 }}>
        {credits} credit hours passed in this step.
      </p>
    </>
  );
}

function CurrentStep({ program, rows, onChange, label }: { program: Program; rows: CurRow[]; onChange: (r: CurRow[]) => void; label: string }) {
  const set = (i: number, patch: Partial<CurRow>) => onChange(rows.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  const exclude = useMemo(() => new Set(rows.map((r) => r.code).filter(Boolean)), [rows]);
  const credits = sumCredits(program, rows.filter((r) => r.checked && r.code).map((r) => r.code));
  return (
    <>
      <h1>This semester</h1>
      <p className="muted">Tick the courses you’re taking in {label}.</p>
      <div className="tick-list">
        {rows.length === 0 && <p className="faint">No courses suggested. Add the ones you’re taking below.</p>}
        {rows.map((r, i) => {
          const c = r.code ? program.courses[r.code] : null;
          return (
            <label key={i} className={`tick-row check-row ${r.checked ? 's-cur' : ''}`}>
              <input type="checkbox" checked={r.checked} onChange={(e) => set(i, { checked: e.target.checked })} />
              <div className="tick-name">
                {r.slot ? (
                  <SlotSelect program={program} slot={r.slot} value={r.code} onChange={(code) => set(i, { code, checked: true })} />
                ) : (
                  <>
                    <span className="mono">{r.code}</span>
                    <span>{c?.title}</span>
                    <span className="faint">{c?.credits} cr</span>
                  </>
                )}
              </div>
            </label>
          );
        })}
      </div>
      <CourseSearch program={program} exclude={exclude} onPick={(code) => onChange([...rows, { code, checked: true }])} />
      <p className={credits > program.caps.regular ? 'form-error' : 'faint'} style={{ fontSize: 12.5 }}>
        {credits} credit hours this semester{credits > program.caps.regular ? `, which is over the ${program.caps.regular}-hour cap` : ''}.
      </p>
    </>
  );
}

function DoneStep({ program, onFinish }: { program: Program; onFinish: () => void }) {
  const { user } = useApp();
  const u = user!;
  const d = derive(program, { history: u.history, current: u.current, plan: [] });
  let done = 0;
  d.passed.forEach((c) => (done += program.courses[c].credits));
  const cur = sumCredits(program, u.current);
  return (
    <>
      <div className="ob-orb">🎓</div>
      <h1>All set{u.displayName ? `, ${u.displayName}` : ''}!</h1>
      <p className="muted">
        You’ve passed <b>{done}</b> of {program.totalCredits} credit hours and you’re taking <b>{cur}</b> this semester
        {d.failed.size ? `, with ${d.failed.size} course${d.failed.size > 1 ? 's' : ''} to retake` : ''}. We’ll build the rest of your plan from the
        study-plan order, keeping every term under its credit cap and every course after its prerequisites.
      </p>
      <Button variant="solid" size="lg" icon="sparkle" onClick={onFinish}>
        Build my plan and open the dashboard
      </Button>
    </>
  );
}
