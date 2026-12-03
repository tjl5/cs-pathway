import { useMemo, useState } from 'react';
import { useDraggable } from '@dnd-kit/core';
import { useSignedIn } from '../../lib/app';
import { canPlace, course, diffLabel, missingPrereqs, status, sumCredits, termById, topicsOf, type Derived, type Status } from '../../lib/planner';
import { usePlanActions } from '../../lib/usePlanActions';
import type { SlotKind } from '../../lib/types';
import { useToast } from '../ui/Toast';
import { Chip, Panel, Switch } from '../ui/primitives';
import { Icon } from '../ui/Icon';
import { normText } from '../CourseSearch';
import { DiffDots, useDragState, type DragInfo } from './CourseBlock';

const GROUPS: { kind: SlotKind; label: string; hint: string }[] = [
  { kind: 'ME', label: 'Major electives', hint: 'Pick 4 (12 credit hours). Group them by track to build a specialty.' },
  { kind: 'GSE-S', label: 'Science', hint: 'Pick 1 general-studies science course.' },
  { kind: 'GSE-B', label: 'Business', hint: 'Pick 1 general-studies business course.' },
  { kind: 'GSE-H', label: 'Humanities', hint: 'Pick 1 humanities or social-sciences course.' },
];

type Sort = 'recommended' | 'easiest' | 'code';
const DRAGGABLE: Status[] = ['plan', 'avail', 'lock', 'fail'];
const taken = (d: Derived, c: string) => d.passed.has(c) || d.current.has(c) || d.where.has(c);

/** Progress for one elective group: what's picked and how many picks are still open. */
function groupProgress(d: Derived, kind: SlotKind) {
  const g = d.program.electiveGroups[kind];
  const picked = g.codes.filter((c) => taken(d, c));
  const credits = sumCredits(d.program, picked);
  const target = kind === 'ME' ? (g.credits ?? 12) : 3;
  const left = kind === 'ME' ? Math.max(0, Math.ceil((target - credits) / 3)) : picked.length ? 0 : 1;
  return { picked, credits: Math.min(credits, target), target, left };
}

/** Where the course stands, in words, for the card's status line. */
function readiness(d: Derived, code: string, s: Status): { tone: 'ok' | 'warn' | 'info' | 'done'; text: string } {
  if (s === 'done') return { tone: 'done', text: 'Completed' };
  if (s === 'cur') return { tone: 'done', text: 'Taking it now' };
  if (s === 'plan') return { tone: 'info', text: `Planned · ${termById(d, d.where.get(code))?.name ?? ''}` };
  if (!missingPrereqs(d, code, 1).length) return { tone: 'ok', text: 'Ready to take' };
  const later = missingPrereqs(d, code, d.plan.length + 1);
  if (!later.length) return { tone: 'ok', text: 'Ready after your planned prerequisites' };
  return { tone: 'warn', text: `Needs ${later.join(', ')}` };
}

/** First term the course fits, preferring one with a matching elective placeholder. */
function bestTerm(d: Derived, code: string) {
  const checks = d.plan.map((t) => ({ t, chk: canPlace(d, code, t.id) })).filter((x) => x.chk.ok);
  return (checks.find((x) => x.chk.replacing) ?? checks[0])?.t ?? null;
}

function ElectiveCard({ code }: { code: string }) {
  const { derived: d, openCourse } = useSignedIn();
  const { place } = usePlanActions();
  const toast = useToast();
  const c = course(d, code);
  const s = status(d, code);
  const from = d.where.get(code) ?? null;
  const canDrag = DRAGGABLE.includes(s);
  const { setNodeRef, listeners, attributes, isDragging } = useDraggable({
    id: `elec|${code}`,
    data: { code, from } satisfies DragInfo,
    disabled: !canDrag,
  });
  const r = readiness(d, code, s);
  const topics = topicsOf(c).slice(0, 3);
  const summary = c.description.replace(/^Short summary \(not in the programme booklet\):\s*/i, '').replace(/\s*Topics include.*$/i, '');
  const track = d.program.categories[c.category];

  const add = () => {
    const t = bestTerm(d, code);
    if (!t) {
      toast(`No planned term fits ${code} yet`, 'bad', 'Add a term in Plan ahead, or drag it in to see why.');
      return;
    }
    place(code, t.id);
  };

  return (
    <article
      ref={canDrag ? setNodeRef : undefined}
      className={`ecard s-${s} ${isDragging ? 'src' : ''} ${canDrag ? 'draggable' : ''}`}
      {...(canDrag ? listeners : {})}
      {...(canDrag ? attributes : {})}
      role="button"
      tabIndex={0}
      aria-roledescription={canDrag ? 'draggable course' : undefined}
      aria-label={`${code} ${c.title}. ${r.text}. Press Enter for details${canDrag ? ', Space to pick up and drag into a term' : ''}.`}
      onClick={() => openCourse(code)}
      onKeyDown={(e) => {
        if (e.target !== e.currentTarget) return;
        if (e.key === 'Enter') {
          e.preventDefault();
          openCourse(code);
        }
        if (canDrag) (listeners?.onKeyDown as ((ev: React.KeyboardEvent) => void) | undefined)?.(e);
      }}
    >
      <div className="ec-top">
        <span className="mono ec-code">{code}</span>
        {track && <span className="ec-track">{track}</span>}
        <span className="ec-cr">{c.credits} cr</span>
      </div>
      <h3 className="ec-title">{c.title}</h3>
      <p className="ec-desc">{summary}</p>
      {topics.length > 0 && (
        <div className="ec-topics">
          {topics.map((t) => (
            <span key={t}>{t}</span>
          ))}
        </div>
      )}
      <div className="ec-meta">
        <span className="ec-diff" title={c.difficultyReason}>
          <DiffDots d={c.difficulty} /> {diffLabel(c.difficulty)}
        </span>
        <span className={`ec-ready ${r.tone}`}>
          {r.tone === 'warn' ? <Icon name="lock" size={12} /> : r.tone === 'info' ? <Icon name="calendar" size={12} /> : <Icon name="check" size={12} />}
          {r.text}
        </span>
      </div>
      <div className="ec-actions">
        <button
          type="button"
          className="btn sm"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            openCourse(code);
          }}
        >
          <Icon name="info" /> Details
        </button>
        {(s === 'avail' || s === 'lock' || s === 'fail') && (
          <button
            type="button"
            className="btn sm primary"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              add();
            }}
          >
            <Icon name="plus" /> Add to plan
          </button>
        )}
        {canDrag && (
          <span className="ec-drag" aria-hidden>
            <Icon name="drag" size={14} /> drag
          </span>
        )}
      </div>
    </article>
  );
}

export function ElectivePicker() {
  const { derived: d } = useSignedIn();
  const { active } = useDragState();
  const [kind, setKind] = useState<SlotKind>(() => GROUPS.find((g) => groupProgress(d, g.kind).left > 0)?.kind ?? 'ME');
  const [q, setQ] = useState('');
  const [track, setTrack] = useState<string | null>(null);
  const [readyOnly, setReadyOnly] = useState(false);
  const [sort, setSort] = useState<Sort>('recommended');

  const group = d.program.electiveGroups[kind];
  const prog = groupProgress(d, kind);
  const tracks = useMemo(() => [...new Set(group.codes.map((c) => course(d, c).category))], [group, d]);
  const qn = normText(q);

  const list = group.codes
    .filter((code) => !prog.picked.includes(code))
    .filter((code) => !track || course(d, code).category === track)
    .filter((code) => {
      if (!qn) return true;
      const c = course(d, code);
      return [code, c.title, c.description, d.program.categories[c.category] ?? ''].some((t) => normText(t).includes(qn));
    })
    .map((code) => ({ code, s: status(d, code), c: course(d, code), r: readiness(d, code, status(d, code)) }))
    .filter((x) => !readyOnly || x.r.tone === 'ok')
    .sort((a, b) => {
      if (sort === 'code') return a.code.localeCompare(b.code);
      if (sort === 'easiest') return a.c.difficulty - b.c.difficulty || a.code.localeCompare(b.code);
      const rank = (x: typeof a) => (x.r.tone === 'ok' ? 0 : 1);
      return rank(a) - rank(b) || a.c.difficulty - b.c.difficulty || a.code.localeCompare(b.code);
    });

  const meta = GROUPS.find((g) => g.kind === kind)!;
  const { place } = usePlanActions();
  const toast = useToast();
  const slotCodes = Object.entries(d.program.courses).filter(([, c]) => c.slot === kind).map(([k]) => k);
  const openSlots = slotCodes.filter((k) => d.where.has(k));
  const missingSlots = Math.max(0, prog.left - openSlots.length);
  const putBackSlot = () => {
    const slot = slotCodes.find((k) => !d.where.has(k));
    const t = slot && [...d.plan].reverse().find((t) => canPlace(d, slot, t.id).ok);
    if (!slot || !t) {
      toast('No planned term has room for a placeholder', 'bad', 'Add a term in Plan ahead, or add an elective from the list.');
      return;
    }
    place(slot, t.id);
  };

  return (
    <Panel
      title="Choose electives"
      sub={active ? 'Drop it on a term in Plan ahead' : 'Read what each one covers, then add it or drag it into a term'}
      id="electives-panel"
    >
      <div className="epick">
        <div className="seg ep-groups" role="group" aria-label="Elective group">
          {GROUPS.map((g) => {
            const p = groupProgress(d, g.kind);
            return (
              <button
                key={g.kind}
                type="button"
                aria-pressed={kind === g.kind}
                onClick={() => {
                  setKind(g.kind);
                  setTrack(null);
                }}
              >
                {g.label}
                <span className={`ep-count ${p.left === 0 ? 'ok' : ''}`}>{p.left === 0 ? '✓' : g.kind === 'ME' ? `${p.credits}/${p.target}` : '0/1'}</span>
              </button>
            );
          })}
        </div>

        <div className="ep-status">
          <span className="muted">{meta.hint}</span>
          <div className="meter">
            <i style={{ width: `${(prog.credits / prog.target) * 100}%` }} />
          </div>
        </div>

        {missingSlots > 0 && (
          <div className="callout yellow ep-missing">
            <span>
              <b>
                {missingSlots} {meta.label.toLowerCase()} pick{missingSlots > 1 ? 's' : ''}
              </b>{' '}
              {missingSlots > 1 ? 'have' : 'has'} no spot in your plan. Add one from the list below, or put a placeholder back to decide later.
            </span>
            <button type="button" className="btn sm" onClick={putBackSlot}>
              <Icon name="plus" /> Put back a placeholder
            </button>
          </div>
        )}

        {prog.picked.length > 0 && (
          <div className="ep-picked">
            <span className="ep-label">Your picks</span>
            <div className="chips">
              {prog.picked.map((c) => (
                <PickedChip key={c} code={c} />
              ))}
            </div>
          </div>
        )}

        <div className="ep-tools">
          <label className="search-box">
            <Icon name="search" size={15} />
            <input
              className="input"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={kind === 'ME' ? 'Search e.g. “security”, “AI” or “ITCS 449”' : 'Search by name or topic'}
              aria-label={`Search ${meta.label.toLowerCase()}`}
            />
          </label>
          <label className="ep-sort">
            <span>Sort</span>
            <select className="input" value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
              <option value="recommended">Ready first</option>
              <option value="easiest">Easiest first</option>
              <option value="code">Course code</option>
            </select>
          </label>
          <span className="ep-ready">
            <Switch checked={readyOnly} onChange={setReadyOnly} label="Only show courses I can take" />
            <span>Only ones I can take</span>
          </span>
        </div>

        {tracks.length > 1 && (
          <div className="chips" role="group" aria-label="Track">
            <Chip tone={!track ? 'on' : undefined} onClick={() => setTrack(null)}>
              All tracks
            </Chip>
            {tracks.map((t) => (
              <Chip key={t} tone={track === t ? 'on' : undefined} onClick={() => setTrack(t)}>
                {d.program.categories[t]}
              </Chip>
            ))}
          </div>
        )}

        <div className="ep-count-line faint">
          {list.length} option{list.length !== 1 ? 's' : ''}
          {prog.left > 0 ? ` · ${prog.left} more to pick` : ' · this group is done'}
        </div>

        {list.length ? (
          <div className="ep-grid">
            {list.map((x) => (
              <ElectiveCard key={x.code} code={x.code} />
            ))}
          </div>
        ) : (
          <div className="empty-state">
            <Icon name="search" />
            <b>No electives match</b>
            <span>Try another word, clear the track filter, or turn off “Only ones I can take”.</span>
          </div>
        )}
      </div>
    </Panel>
  );
}

function PickedChip({ code }: { code: string }) {
  const { derived: d, openCourse } = useSignedIn();
  const s = status(d, code);
  return (
    <Chip dot={s} onClick={() => openCourse(code)}>
      <span className="mono">{code}</span>
      <span className="t">{course(d, code).title}</span>
    </Chip>
  );
}
