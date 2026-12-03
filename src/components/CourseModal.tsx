import { useApp } from '../lib/app';
import {
  STATUS_LABEL,
  canPlace,
  diffColor,
  diffLabel,
  missingPrereqs,
  prereqState,
  slotKindFor,
  status,
  termById,
  termIndex,
  topicsOf,
  unlocks,
  type Derived,
} from '../lib/planner';
import { usePlanActions } from '../lib/usePlanActions';
import { Button, Modal } from './ui/primitives';
import { Icon } from './ui/Icon';
import { DiffDots } from './dashboard/CourseBlock';

const TINT: Record<string, string> = { done: '--done', cur: '--cur', plan: '--plan', fail: '--fail', avail: '--avail', lock: '--avail', slot: '--avail' };

export function CourseModal() {
  const { courseOpen, closeCourse, derived } = useApp();
  if (!courseOpen || !derived || !derived.program.courses[courseOpen]) return null;
  return <CourseCard code={courseOpen} d={derived} onClose={closeCourse} />;
}

function CourseCard({ code, d, onClose }: { code: string; d: Derived; onClose: () => void }) {
  const { openCourse } = useApp();
  const { place, remove } = usePlanActions();
  const c = d.program.courses[code];
  const st = status(d, code);
  const where = d.where.get(code) ?? null;
  const term = termById(d, where);

  if (c.slot) return <SlotCard code={code} d={d} onClose={onClose} />;

  const refIdx = where ? termIndex(d, where) : 1;
  const issue = where ? missingPrereqs(d, code, refIdx) : [];
  const ul = unlocks(d.program, code).filter((u) => !d.program.courses[u].slot);
  const topics = topicsOf(c);
  const dc = diffColor(c.difficulty);
  const placeable = ['avail', 'lock', 'fail', 'plan'].includes(st);
  const stLine =
    st === 'done'
      ? `Completed in ${d.passedIn.get(code)}`
      : st === 'cur'
        ? 'You’re taking this now'
        : st === 'plan'
          ? `Planned for ${term?.name}`
          : st === 'fail'
            ? `Failed in ${d.failedIn.get(code)}. It needs a retake.`
            : st === 'lock'
              ? 'Prerequisites not met yet'
              : 'Ready to plan';

  const header = (
    <div className="m-hero" style={{ ['--t' as string]: `var(${TINT[st]})` }}>
      <button className="icon-btn m-close" onClick={onClose} aria-label="Close">
        <Icon name="close" />
      </button>
      <div className="m-code">
        <span className="mono">{code}</span> <span className="pill2 st">{STATUS_LABEL[st]}</span>
      </div>
      <h2 className="m-title" id="modal-title">
        {c.title}
      </h2>
      <div className="m-pills">
        <span className="pill2">{d.program.typeNames[c.type]}</span>
        <span className="pill2">{d.program.categories[c.category]}</span>
        <span className="pill2 muted">{stLine}</span>
      </div>
    </div>
  );

  return (
    <Modal onClose={onClose} header={header}>
      {issue.length > 0 && <div className="callout red">⚠ In its current term this course is missing: {issue.join(', ')}. Move it later, or plan the prerequisite earlier.</div>}
      {st === 'fail' && <div className="callout red">You need to pass this course again. {where ? `It’s planned for ${term?.name}.` : 'Add it to a term below to schedule the retake.'}</div>}

      <div className="m-stats">
        <div className="m-stat">
          <div className="v">{c.lec}</div>
          <div className="k">Lecture hrs / wk</div>
        </div>
        <div className="m-stat">
          <div className="v">{c.prac}</div>
          <div className="k">Practical hrs / wk</div>
        </div>
        <div className="m-stat">
          <div className="v">{c.credits}</div>
          <div className="k">Credit hours</div>
        </div>
        <div className="m-stat">
          <div className="v">{c.majorGpa ? 'Yes' : 'No'}</div>
          <div className="k">Counts in major GPA</div>
        </div>
      </div>

      <div className="m-sec">
        <h4>Difficulty</h4>
        <div className="diff-card">
          <div className="diff-num" style={{ color: dc }}>
            {c.difficulty}
            <small>/5</small>
          </div>
          <div>
            <div className="diff-lbl" style={{ color: dc }}>
              {diffLabel(c.difficulty)}
            </div>
            <div className="diff-bar" aria-hidden="true">
              {[0, 1, 2, 3, 4].map((i) => (
                <i key={i}>
                  <b style={{ transform: `scaleX(${Math.max(0, Math.min(1, c.difficulty - i))})`, background: dc, animationDelay: `${i * 0.08}s` }} />
                </i>
              ))}
            </div>
            <p className="diff-why">{c.difficultyReason}</p>
            <p className="diff-note">An estimate based on the course content and workload, not an official rating.</p>
          </div>
        </div>
      </div>

      <div className="m-sec">
        <h4>About this course</h4>
        <p>{c.description}</p>
      </div>

      {topics.length > 0 && (
        <div className="m-sec">
          <h4>What you’ll cover</h4>
          <div className="chips">
            {topics.map((t) => (
              <span key={t} className="chip">
                {t}
              </span>
            ))}
          </div>
        </div>
      )}
      {c.tip && <div className="callout blue">💡 {c.tip}</div>}

      <div className="m-sec">
        <h4>Prerequisites</h4>
        <div className="chips">
          {c.prereqs.length === 0 && <span className="chip">No prerequisites</span>}
          {c.prereqs.map((p) => {
            const r = prereqState(d, p, refIdx);
            if (r.kind === 'dept') return <span key={p} className="chip">🏛 Department approval</span>;
            if (r.kind === 'cr')
              return (
                <span key={p} className={`chip ${r.ok ? 'ok' : 'no'}`}>
                  {r.ok ? '✓' : '✕'} 85 credits passed <span className="faint">({r.have} by then)</span>
                </span>
              );
            if (r.kind === 'co')
              return (
                <button key={p} className="chip" onClick={() => openCourse(r.code!)}>
                  ⇄ <span className="mono">{r.code}</span> co-requisite
                </button>
              );
            const cls = r.kind === 'done' ? 'ok' : r.kind === 'cur' ? 'cu' : r.kind === 'plan' ? 'pl' : 'no';
            const ic = r.kind === 'done' ? '✓' : r.kind === 'cur' ? '◐' : r.kind === 'plan' ? '◷' : '✕';
            return (
              <button key={p} className={`chip ${cls}`} onClick={() => openCourse(r.code!)} title={r.kind === 'late' ? 'Planned too late' : undefined}>
                {ic} <span className="mono">{r.code}</span> <span className="t">{d.program.courses[r.code!]?.title}</span>
              </button>
            );
          })}
        </div>
      </div>

      {ul.length > 0 && (
        <div className="m-sec">
          <h4>
            Unlocks {ul.length} course{ul.length > 1 ? 's' : ''}
          </h4>
          <div className="chips">
            {ul.map((u) => (
              <button key={u} className="chip" onClick={() => openCourse(u)}>
                <i className={`dot d-${status(d, u)}`} />
                <span className="mono">{u}</span> <span className="t">{d.program.courses[u].title}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {placeable && (
        <div className="m-sec">
          <h4>{where ? 'Move to another term' : 'Add to term'}</h4>
          {d.plan.length === 0 && <p className="faint">No terms planned yet. Add one in Plan ahead.</p>}
          <div className="addto">
            {d.plan.map((t) => {
              if (t.id === where)
                return (
                  <button key={t.id} className="here" disabled>
                    <span className="n">
                      <span>{t.name}</span>
                      <span>●</span>
                    </span>
                    <span className="r">Currently planned here</span>
                  </button>
                );
              const chk = canPlace(d, code, t.id);
              return (
                <button key={t.id} disabled={!chk.ok} className={chk.ok ? 'ok' : ''} onClick={() => place(code, t.id)}>
                  <span className="n">
                    <span>Add to {t.name}</span>
                    <span>{chk.ok ? '✓' : '✕'}</span>
                  </span>
                  <span className="r">{chk.ok ? `Fits ${chk.cr}/${chk.cap} hrs${chk.replacing ? ' · replaces placeholder' : ''}` : chk.reasons[0]}</span>
                </button>
              );
            })}
          </div>
          {where && (
            <div>
              <Button icon="trash" onClick={() => remove(code)}>
                Remove from plan
              </Button>
            </div>
          )}
        </div>
      )}
    </Modal>
  );
}

function SlotCard({ code, d, onClose }: { code: string; d: Derived; onClose: () => void }) {
  const { place, remove } = usePlanActions();
  const { openCourse } = useApp();
  const c = d.program.courses[code];
  const where = d.where.get(code) ?? null;
  const term = termById(d, where);
  const kind = c.slot!;
  const options = Object.keys(d.program.courses).filter((k) => {
    const x = d.program.courses[k];
    return slotKindFor(x) === kind && !d.passed.has(k) && !d.current.has(k) && !d.where.has(k);
  });
  const fit = term ? options.filter((k) => canPlace(d, k, term.id).ok) : [];
  const header = (
    <div className="m-hero" style={{ ['--t' as string]: 'var(--avail)' }}>
      <button className="icon-btn m-close" onClick={onClose} aria-label="Close">
        <Icon name="close" />
      </button>
      <div className="m-code">
        <span className="mono">{kind === 'ME' ? 'ITXX 4XX' : 'GSE XXX'}</span> <span className="pill2 st">Placeholder</span>
      </div>
      <h2 className="m-title" id="modal-title">
        {c.title}
      </h2>
      <div className="m-pills">
        <span className="pill2">{d.program.typeNames[c.type]}</span>
        {term && <span className="pill2">In {term.name}</span>}
      </div>
    </div>
  );
  return (
    <Modal onClose={onClose} header={header}>
      <p className="muted">{c.description}</p>
      {term && (
        <div className="m-sec">
          <h4>
            {fit.length} option{fit.length !== 1 ? 's' : ''} fit {term.name} right now
          </h4>
          <div className="chips">
            {fit.length === 0 && <span className="chip">None fit yet. Check the prerequisites.</span>}
            {fit.map((k) => (
              <span key={k} className="chip ok swap">
                <button
                  type="button"
                  onClick={() => {
                    if (place(k, term.id)) onClose();
                  }}
                  aria-label={`Use ${k} ${d.program.courses[k].title} for this placeholder`}
                >
                  ＋ <span className="mono">{k}</span> <span className="t">{d.program.courses[k].title}</span>
                </button>
                <DiffDots d={d.program.courses[k].difficulty} />
                <button type="button" className="info" onClick={() => openCourse(k)} aria-label={`Details for ${k}`}>
                  <Icon name="info" size={13} />
                </button>
              </span>
            ))}
          </div>
          <p className="faint" style={{ fontSize: 12 }}>
            You can also drag any elective from the course library onto this term to replace the placeholder.
          </p>
        </div>
      )}
      {where && (
        <div>
          <Button icon="trash" onClick={() => (remove(code), onClose())}>
            Remove placeholder
          </Button>
        </div>
      )}
    </Modal>
  );
}
