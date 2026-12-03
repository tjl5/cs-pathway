import { useContext, useState } from 'react';
import { useDroppable } from '@dnd-kit/core';
import { useSignedIn } from '../../lib/app';
import { canPlace, capOf, course, nextTermName, scanIssues, sumCredits } from '../../lib/planner';
import { usePlanActions } from '../../lib/usePlanActions';
import type { PlanTerm } from '../../lib/types';
import { CourseBlock, useDragState } from './CourseBlock';
import { DashCtx } from './panels';
import { Button, ConfirmModal, Panel } from '../ui/primitives';
import { Icon } from '../ui/Icon';
import { useToast } from '../ui/Toast';

function TermCard({ term, first, issues, onAsk }: { term: PlanTerm; first: boolean; issues: Record<string, string[]>; onAsk: (t: PlanTerm, kind: 'clear' | 'delete') => void }) {
  const { derived: d, update } = useSignedIn();
  const toast = useToast();
  const { remove } = usePlanActions();
  const { active, overId } = useDragState();
  const { setNodeRef } = useDroppable({ id: `term:${term.id}`, data: { termId: term.id } });
  const cr = sumCredits(d.program, term.courses);
  const cap = capOf(d.program, term);
  const over = cr > cap || (term.kind === 'summer' && term.courses.length > d.program.caps.summerMaxCourses);
  const state = over ? 'over' : cr >= cap - 1 ? 'full' : '';
  const hovering = !!active && overId === `term:${term.id}` && active.from !== term.id;
  const chk = hovering ? canPlace(d, active!.code, term.id) : null;

  return (
    <div className={`glass sem ${hovering ? (chk!.ok ? 'drop-ok' : 'drop-bad') : ''}`} data-term={term.id}>
      <div className="sem-head">
        <div>
          <div className={`sem-kicker ${term.kind === 'summer' ? 'summer' : ''}`}>
            {term.kind === 'summer' ? '☀ Summer term' : 'Regular term'}
            {first && <span className="next"> · up next</span>}
          </div>
          <h3>{term.name}</h3>
        </div>
        <div className={`sem-load ${state}`}>
          <div className="n">
            {cr}
            <small>/{cap}</small>
          </div>
          <div className="u">credit hrs</div>
        </div>
      </div>
      <div className={`meter ${state}`}>
        <i style={{ width: `${Math.min(100, (cr / cap) * 100)}%` }} />
      </div>
      <div className="sem-tools">
        {term.kind === 'regular' ? (
          <button
            type="button"
            className={`mini ${term.graduating ? 'on' : ''}`}
            aria-pressed={term.graduating}
            title={`Graduating students may take up to ${d.program.caps.graduating} hours in their final semester`}
            onClick={() => {
              update((u) => ({ ...u, plan: u.plan.map((t) => (t.id === term.id ? { ...t, graduating: !t.graduating } : t)) }));
              toast(
                term.graduating ? `${term.name} back to the ${d.program.caps.regular}-hour cap` : `${term.name} marked as your graduating term`,
                'info',
                term.graduating ? '' : `UoB allows up to ${d.program.caps.graduating} credit hours in the semester you graduate.`,
              );
            }}
          >
            🎓 Graduating term{term.graduating ? ` · ${d.program.caps.graduating}h` : ''}
          </button>
        ) : (
          <span>
            {term.courses.length}/{d.program.caps.summerMaxCourses} courses · max {d.program.caps.summer} hrs
          </span>
        )}
        <span>
          {term.courses.length} course{term.courses.length !== 1 ? 's' : ''}
        </span>
        <span className="right">
          {term.courses.length > 0 && (
            <button type="button" className="mini" onClick={() => onAsk(term, 'clear')}>
              Clear
            </button>
          )}
          <button type="button" className="mini" aria-label={`Remove ${term.name}`} onClick={() => (term.courses.length ? onAsk(term, 'delete') : update((u) => ({ ...u, plan: u.plan.filter((t) => t.id !== term.id) })))}>
            <Icon name="trash" size={12} />
          </button>
        </span>
      </div>
      <div className="zone" ref={setNodeRef}>
        {term.courses.length ? (
          term.courses.map((c) => <CourseBlock key={c} code={c} from={term.id} issue={!!issues[c]} onRemove={() => remove(c)} />)
        ) : (
          <div className="empty-z">
            <Icon name="plus" size={20} />
            Drop courses here
          </div>
        )}
        {hovering && (
          <div className={`drop-hint ${chk!.ok ? 'ok' : 'bad'}`} role="status">
            {chk!.ok ? (
              <>
                ✓ Fits {chk!.cr}/{chk!.cap}
                {chk!.replacing && ` · replaces ${course(d, chk!.replacing).title}`}
                {chk!.warns[0] && <small>⚠ {chk!.warns[0]}</small>}
              </>
            ) : (
              <>✕ {chk!.reasons[0]}</>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export function PlanAhead() {
  const { derived: d, update, user } = useSignedIn();
  const toast = useToast();
  const { rebuild } = usePlanActions();
  const { focusLibrary } = useContext(DashCtx);
  const [ask, setAsk] = useState<{ term: PlanTerm; kind: 'clear' | 'delete' } | null>(null);
  const [askRebuild, setAskRebuild] = useState(false);
  const { issues, over } = scanIssues(d);
  const nIssues = Object.keys(issues).length + over.length;

  const addTerm = (kind: 'regular' | 'summer') => {
    const name = nextTermName(d.plan, kind, user.currentTerm);
    update((u) => ({ ...u, plan: [...u.plan, { id: 'x' + Date.now().toString(36), name, kind, graduating: false, courses: [] }] }));
    toast(`${name} added`, 'ok', kind === 'summer' ? `Summer cap: ${d.program.caps.summer} hours, max ${d.program.caps.summerMaxCourses} courses.` : `Regular cap: ${d.program.caps.regular} hours.`);
  };

  return (
    <Panel
      title="Plan ahead"
      sub={nIssues ? <span className="bad-text">⚠ {nIssues} issue{nIssues > 1 ? 's' : ''}: check the red markers</span> : 'Drag courses between terms. Caps and prerequisites are checked as you drag.'}
      actions={
        <>
          <Button size="sm" icon="book" onClick={() => focusLibrary('all')}>
            Course library
          </Button>
          <Button size="sm" icon="reset" onClick={() => setAskRebuild(true)}>
            Rebuild plan
          </Button>
        </>
      }
    >
      {d.plan.length === 0 && (
        <div className="empty-state">
          <Icon name="calendar" />
          <b>No terms planned yet</b>
          <span>Add a term, or rebuild the plan from the study-plan order.</span>
        </div>
      )}
      <div className="sem-grid">
        {d.plan.map((t, i) => (
          <TermCard key={t.id} term={t} first={i === 0} issues={issues} onAsk={(term, kind) => setAsk({ term, kind })} />
        ))}
        <div className="add-term">
          <div>Need another term?</div>
          <div className="row">
            <Button size="sm" icon="plus" onClick={() => addTerm('regular')}>
              Regular term
            </Button>
            <Button size="sm" icon="sun" onClick={() => addTerm('summer')}>
              Summer term
            </Button>
          </div>
        </div>
      </div>
      {ask && (
        <ConfirmModal
          title={ask.kind === 'clear' ? `Clear ${ask.term.name}?` : `Remove ${ask.term.name}?`}
          body={`Its ${ask.term.courses.length} course${ask.term.courses.length > 1 ? 's go' : ' goes'} back to the course library.`}
          cta={ask.kind === 'clear' ? 'Clear term' : 'Remove term'}
          danger={ask.kind === 'delete'}
          onClose={() => setAsk(null)}
          onConfirm={() => {
            update((u) => ({
              ...u,
              plan: ask.kind === 'clear' ? u.plan.map((t) => (t.id === ask.term.id ? { ...t, courses: [] } : t)) : u.plan.filter((t) => t.id !== ask.term.id),
            }));
            toast(ask.kind === 'clear' ? `${ask.term.name} cleared` : `${ask.term.name} removed`, 'info');
          }}
        />
      )}
      {askRebuild && (
        <ConfirmModal
          title="Rebuild your plan?"
          body="This replaces every planned term with a fresh plan built from the official study-plan order. Your history and current courses stay."
          cta="Rebuild"
          onClose={() => setAskRebuild(false)}
          onConfirm={rebuild}
        />
      )}
    </Panel>
  );
}
