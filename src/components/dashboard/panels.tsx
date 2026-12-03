import { createContext, useContext, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useDroppable } from '@dnd-kit/core';
import { useSignedIn } from '../../lib/app';
import { course, currentTermLabel, requirementBreakdown, scanIssues, stats, status, sumCredits, termById, type Status } from '../../lib/planner';
import { dayDiff, finalsTimeline, fmtDate, fmtRange, parseDate, prepLabel, todayISO } from '../../lib/schedule';
import type { CourseType } from '../../lib/types';
import { CourseBlock, useDragState } from './CourseBlock';
import { Chip, Panel } from '../ui/primitives';
import { Icon } from '../ui/Icon';
import { normText } from '../CourseSearch';

// ---------- shared dashboard context (library focus from the electives tracker) ----------
export type LibTab = 'all' | 'core' | 'me' | 'gse';
export const DashCtx = createContext<{ focusLibrary: (tab: LibTab, cat?: string | null) => void; libFocus: { tab: LibTab; cat: string | null; n: number } }>({
  focusLibrary: () => {},
  libFocus: { tab: 'all', cat: null, n: 0 },
});

// ---------- Progress ring ----------
type Metric = 'done' | 'cur' | 'plan' | 'avail';
export function ProgressPanel() {
  const { derived: d } = useSignedIn();
  const st = stats(d);
  const [focus, setFocus] = useState<Metric | null>(null);
  const R = 72, L = 2 * Math.PI * R;
  const planned = Math.min(st.plan, st.total - st.done - st.cur);
  const metrics: { k: Metric; label: string; v: number; varName: string; explain: string }[] = [
    { k: 'done', label: 'Completed', v: st.done, varName: '--done', explain: 'credit hours from courses you have passed' },
    { k: 'cur', label: 'In progress', v: st.cur, varName: '--cur', explain: 'credit hours you are taking this semester' },
    { k: 'plan', label: 'Planned', v: planned, varName: '--plan', explain: 'credit hours placed in future terms in Plan ahead' },
    { k: 'avail', label: 'Unplanned', v: st.unplanned, varName: '--avail', explain: 'credit hours that still need a term' },
  ];
  let acc = 0;
  const seg = (m: (typeof metrics)[number]) => {
    const len = (m.v / st.total) * L;
    const gap = len > 4 ? 3 : 0;
    const on = focus === m.k;
    const el = (
      <circle
        key={m.k}
        r={R}
        cx={85}
        cy={85}
        className={`seg-${m.k} ${focus && !on ? 'dim' : ''} ${on ? 'on' : ''}`}
        style={{ stroke: `rgb(var(${m.varName}))`, filter: `drop-shadow(0 0 ${on ? 12 : 6}px rgba(var(${m.varName}),${on ? 0.9 : 0.6}))` }}
        strokeDasharray={`${Math.max(0, len - gap)} ${L}`}
        strokeDashoffset={-acc}
      />
    );
    acc += len;
    return el;
  };
  const pctOf = (v: number) => Math.round((v / st.total) * 100);
  const f = metrics.find((m) => m.k === focus);
  const last = [...d.plan].reverse().find((t) => t.courses.length);
  return (
    <Panel title="Progress" sub={`${st.total} credit hours total`}>
      <div className="ring-wrap">
        <div className="ring" role="img" aria-label={`${pctOf(st.done)}% of the degree completed`}>
          <svg viewBox="0 0 170 170">
            <circle r={R} cx={85} cy={85} className="ring-track" />
            {metrics.filter((m) => m.k !== 'avail').map(seg)}
          </svg>
          <div className="center">
            <div>
              <div className="pct" style={f ? { color: `rgb(var(${f.varName}))` } : undefined}>{pctOf(f ? f.v : st.done)}%</div>
              <div className="pct-s">
                {f ? f.label.toLowerCase() : 'of ' + st.total + ' credits'}
                <br />
                {f ? `${f.v} of ${st.total} credits` : 'completed'}
              </div>
            </div>
          </div>
        </div>
        <ul className="metric-list" onMouseLeave={() => setFocus(null)}>
          {metrics.map((m) => (
            <li
              key={m.k}
              tabIndex={0}
              className={`metric m-${m.k} ${focus === m.k ? 'on' : ''} ${focus && focus !== m.k ? 'dim' : ''}`}
              style={{ '--m': `var(${m.varName})` } as React.CSSProperties}
              onMouseEnter={() => setFocus(m.k)}
              onFocus={() => setFocus(m.k)}
              onBlur={() => setFocus(null)}
              aria-describedby={`metric-tip-${m.k}`}
            >
              <div className="m-top">
                <i className={`dot d-${m.k}`} />
                <span>{m.label}</span>
                <b>{m.v}</b>
              </div>
              <div className="m-bar">
                <i style={{ width: `${pctOf(m.v)}%` }} />
              </div>
              <div className="m-tip" role="tooltip" id={`metric-tip-${m.k}`}>
                <b>
                  {m.v} of {st.total} · {pctOf(m.v)}%
                </b>{' '}
                {m.explain}.
              </div>
            </li>
          ))}
        </ul>
      </div>
      {st.unplanned === 0 && last ? (
        <div className="callout green">
          <b>On track:</b> every required credit is placed. You finish after <b>{last.name}</b>.
        </div>
      ) : (
        <div className="callout yellow">
          <b>{st.unplanned} credit hours</b> still need a term. Drag courses from the course library into Plan ahead.
        </div>
      )}
    </Panel>
  );
}

// ---------- This semester ----------
export function ThisSemesterPanel() {
  const { derived: d, user } = useSignedIn();
  const codes = [...d.current];
  const cr = sumCredits(d.program, codes);
  const cap = d.program.caps.regular;
  return (
    <Panel
      title="This semester"
      sub={currentTermLabel(user.currentTerm)}
      actions={
        <Link to="/schedule" className="btn sm">
          <Icon name="calendar" /> {user.schedule.length ? 'Timetable' : 'Add timetable'}
        </Link>
      }
    >
      {codes.length ? (
        <>
          <div className="load-line">
            <span>
              <b>{cr}</b> credit hours · {codes.length} course{codes.length > 1 ? 's' : ''}
            </span>
            <span className="faint">{Math.max(0, cap - cr)} under the {cap}-hour cap</span>
          </div>
          <div className="meter cur">
            <i style={{ width: `${Math.min(100, (cr / cap) * 100)}%` }} />
          </div>
          <div className="block-grid">
            {codes.map((c) => (
              <CourseBlock key={c} code={c} st="cur" dnd={false} />
            ))}
          </div>
        </>
      ) : (
        <div className="empty-state">
          <Icon name="book" />
          <b>No courses this semester</b>
          <span>Between terms? Your next planned term is in Plan ahead.</span>
        </div>
      )}
    </Panel>
  );
}

// ---------- Upcoming finals ----------
export function UpcomingFinalsPanel() {
  const { user, derived: d } = useSignedIn();
  const today = todayISO();
  const all = finalsTimeline(user.schedule);
  const upcoming = all.filter((f) => f.date >= today);
  return (
    <Panel
      title="Upcoming finals"
      sub={upcoming.length ? `${upcoming.length} to go` : undefined}
      actions={
        <Link to="/schedule" className="btn sm">
          Schedule <Icon name="arrowRight" />
        </Link>
      }
    >
      {upcoming.length ? (
        <ul className="finals-list">
          {upcoming.map((f) => {
            const days = dayDiff(parseDate(today), parseDate(f.date));
            const tight = f.prepDays !== null && f.prepDays <= 1;
            return (
              <li key={f.code}>
                <div className="final-date">
                  <span>{fmtDate(f.date, { weekday: 'short' })}</span>
                  <b>{parseDate(f.date).getDate()}</b>
                  <span>{fmtDate(f.date, { month: 'short' })}</span>
                </div>
                <div className="final-info">
                  <div>
                    <span className="mono">{f.code}</span> {course(d, f.code)?.title}
                  </div>
                  <div className="faint">
                    {f.start && f.end ? fmtRange(f.start, f.end) : 'Time not set'} · {days === 0 ? 'today' : days === 1 ? 'tomorrow' : `in ${days} days`}
                  </div>
                </div>
                <span className={`prep ${tight ? 'bad' : 'ok'}`}>
                  {tight ? '⚠' : '✓'} {prepLabel(f.prepDays)}
                </span>
              </li>
            );
          })}
        </ul>
      ) : (
        <div className="empty-state">
          <Icon name="check" />
          <b>No upcoming finals</b>
          <span>{all.length ? 'All your finals are behind you.' : 'Add exam dates on the Schedule page.'}</span>
        </div>
      )}
    </Panel>
  );
}

// ---------- Degree requirements ----------
export function RequirementsPanel() {
  const { derived: d } = useSignedIn();
  const by = requirementBreakdown(d);
  return (
    <Panel title="Degree requirements" sub={`${d.program.totalCredits} credit hours total`}>
      <div className="req-rows">
        {(Object.entries(d.program.requirementTargets) as [CourseType, { label: string; target: number }][]).map(([k, { label, target }]) => {
          const b = by[k];
          const pct = (v: number) => Math.min(100, (v / target) * 100);
          const pd = pct(b.done), pc = Math.min(pct(b.cur), 100 - pd), pp = Math.max(0, Math.min(pct(b.plan), 100 - pd - pc));
          return (
            <div className="req" key={k}>
              <div className="top">
                <span>
                  {label} <span className="mono faint">{k}</span>
                </span>
                <b>
                  {b.done}
                  <span className="faint"> / {target}</span>
                </b>
              </div>
              <div className="stack" role="img" aria-label={`${label}: ${b.done} done, ${b.cur} in progress, ${b.plan} planned of ${target}`}>
                <i className="i-done" style={{ width: `${pd}%` }} />
                <i className="i-cur" style={{ width: `${pc}%` }} />
                <i className="i-plan" style={{ width: `${pp}%` }} />
              </div>
            </div>
          );
        })}
      </div>
    </Panel>
  );
}

// ---------- Course library ----------
const RANK: Record<Status, number> = { fail: 0, avail: 1, lock: 2, plan: 3, cur: 4, done: 5, slot: 6 };
export function LibraryPanel() {
  const { derived: d } = useSignedIn();
  const { libFocus } = useContext(DashCtx);
  const [tab, setTab] = useState<LibTab>(libFocus.tab);
  const [cat, setCat] = useState<string | null>(libFocus.cat);
  const [seen, setSeen] = useState(libFocus.n);
  const [q, setQ] = useState('');
  if (seen !== libFocus.n) {
    setSeen(libFocus.n);
    setTab(libFocus.tab);
    setCat(libFocus.cat);
  }
  const { active } = useDragState();
  const { setNodeRef, isOver } = useDroppable({ id: 'library' });
  const { issues } = useMemo(() => scanIssues(d), [d]);
  const cats = Object.keys(d.program.categories).filter((k) => (tab === 'all' ? true : tab === 'core' ? k.startsWith('core') : k.startsWith(tab)));
  const useCats = cat ? [cat] : cats;
  const qn = normText(q);
  let total = 0;
  const groups = useCats
    .map((k) => {
      const items = Object.entries(d.program.courses)
        .filter(([code, c]) => c.category === k && (!qn || normText(code).includes(qn) || normText(c.title).includes(qn)))
        .map(([code]) => ({ code, s: status(d, code) }))
        .sort((a, b) => RANK[a.s] - RANK[b.s] || a.code.localeCompare(b.code));
      total += items.length;
      return { k, items };
    })
    .filter((g) => g.items.length);

  return (
    <Panel title="Course library" sub={`${total} course${total !== 1 ? 's' : ''}`} id="library-panel">
      <div ref={setNodeRef} className={`library ${active?.from ? 'can-drop' : ''} ${isOver && active?.from ? 'over' : ''}`}>
        <label className="search-box">
          <Icon name="search" size={15} />
          <input className="input" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search e.g. “ITCS 449” or “cloud”" aria-label="Search courses" />
        </label>
        <div className="lib-tabs">
          <div className="seg" role="group" aria-label="Category">
            {(
              [
                ['all', 'All'],
                ['core', 'Program'],
                ['me', 'Major electives'],
                ['gse', 'Gen. studies'],
              ] as [LibTab, string][]
            ).map(([k, l]) => (
              <button
                key={k}
                type="button"
                aria-pressed={tab === k}
                onClick={() => {
                  setTab(k);
                  setCat(null);
                }}
              >
                {l}
              </button>
            ))}
          </div>
        </div>
        {tab !== 'all' && (
          <div className="chips">
            <Chip tone={!cat ? 'on' : undefined} onClick={() => setCat(null)}>
              All
            </Chip>
            {cats.map((k) => (
              <Chip key={k} tone={cat === k ? 'on' : undefined} onClick={() => setCat(k)}>
                {d.program.categories[k]}
              </Chip>
            ))}
          </div>
        )}
        {active?.from && <div className="lib-drop">Drop here to remove from your plan</div>}
        <div className="lib-list">
          {groups.length ? (
            groups.map((g) => (
              <div key={g.k}>
                <div className="grp">
                  {d.program.categories[g.k]} <span>{g.items.length}</span>
                </div>
                <div className="lib-items">
                  {g.items.map(({ code, s }) => (
                    <CourseBlock
                      key={code}
                      code={code}
                      st={s}
                      from={d.where.get(code) ?? null}
                      issue={!!issues[code]}
                      tag={s === 'plan' ? termById(d, d.where.get(code))?.name.replace('Year ', 'Y').replace(' · Semester ', ' · S') : s === 'lock' ? '🔒 prereqs' : s === 'fail' ? 'Retake' : undefined}
                    />
                  ))}
                </div>
              </div>
            ))
          ) : (
            <div className="empty-state">
              <Icon name="search" />
              <b>No courses match “{q}”</b>
              <span>
                Try a code like <span className="mono">ITCS 449</span> or a word like “security”.
              </span>
            </div>
          )}
        </div>
        <div className="legend-row">
          <span>
            <i className="dot d-done" />
            Completed
          </span>
          <span>
            <i className="dot d-cur" />
            In progress
          </span>
          <span>
            <i className="dot d-plan" />
            Planned
          </span>
          <span>
            <i className="dot d-fail" />
            Retake
          </span>
          <span>
            <i className="dot d-avail" />
            Available
          </span>
        </div>
      </div>
    </Panel>
  );
}

// ---------- Key semester dates (UoB 2026–27, from reference/schedule-svg-generator.py) ----------
export const KEY_DATES: [string, string, string][] = [
  ['31 Jan – 2 Feb', 'Registration and add/drop', '--c2'],
  ['8 Feb', 'Classes start (Ramadan hours)', '--c1'],
  ['14 Feb', 'Last day to drop with a refund', '--c4'],
  ['28 Feb – 29 Apr', 'Withdrawal period (grade W)', '--c6'],
  ['9 – 11 Mar', 'Eid Al-Fitr holiday', '--c5'],
  ['18 – 24 Apr', 'Summer pre-registration', '--c2'],
  ['27 May', 'Last day of classes', '--c3'],
  ['29 May – 8 Jun', 'Final exams', '--c8'],
  ['13 Jun', 'Results announced', '--c5'],
];
export function KeyDatesPanel() {
  return (
    <Panel title="Key semester dates" sub="UoB calendar 2026–27 · second semester">
      <ol className="dates">
        {KEY_DATES.map(([d, l, c]) => (
          <li key={l}>
            <i style={{ background: `var(${c})` }} />
            <b>{d}</b>
            <span>{l}</span>
          </li>
        ))}
      </ol>
      <p className="faint" style={{ fontSize: 12 }}>
        Holidays depend on moon sighting. Check the official UoB calendar for changes.
      </p>
    </Panel>
  );
}

