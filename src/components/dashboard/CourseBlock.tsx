import { createContext, useContext } from 'react';
import { useDraggable } from '@dnd-kit/core';
import { useSignedIn } from '../../lib/app';
import { status as statusOf, type Status } from '../../lib/planner';

export interface DragInfo {
  code: string;
  from: string | null;
}
export const DragState = createContext<{ active: DragInfo | null; overId: string | null }>({ active: null, overId: null });
export const useDragState = () => useContext(DragState);

export function DiffDots({ d }: { d: number }) {
  return (
    <span className="diffd" title={`Difficulty ${d}/5`} aria-label={`Difficulty ${d} of 5`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <i key={i} className={d >= i - 0.25 ? 'on' : ''} />
      ))}
    </span>
  );
}

const DRAGGABLE: Status[] = ['plan', 'avail', 'lock', 'fail', 'slot'];

export function CourseBlock({
  code,
  from = null,
  st,
  small,
  issue,
  tag,
  onRemove,
  dnd = true,
  overlay,
}: {
  code: string;
  from?: string | null;
  st?: Status;
  small?: boolean;
  issue?: boolean;
  tag?: string;
  onRemove?: () => void;
  dnd?: boolean;
  overlay?: boolean;
}) {
  const { derived: d, openCourse } = useSignedIn();
  const c = d.program.courses[code];
  const s = st ?? statusOf(d, code);
  const canDrag = dnd && !overlay && DRAGGABLE.includes(s);
  const { setNodeRef, listeners, attributes, isDragging } = useDraggable({
    id: `${from ?? 'lib'}|${code}`,
    data: { code, from } satisfies DragInfo,
    disabled: !canDrag,
  });
  if (!c) return null;
  const label = c.slot ? (c.slot === 'ME' ? 'ITXX 4XX' : 'GSE XXX') : code;
  return (
    <div
      ref={canDrag ? setNodeRef : undefined}
      className={`block s-${s} ${small ? 'small' : ''} ${isDragging ? 'src' : ''} ${overlay ? 'ghost' : ''} ${canDrag ? 'draggable' : ''} ${onRemove ? 'removable' : ''}`}
      {...(canDrag ? listeners : {})}
      {...(canDrag ? attributes : {})}
      role="button"
      tabIndex={0}
      aria-roledescription={canDrag ? 'draggable course' : undefined}
      aria-label={`${code} ${c.title}, ${c.credits} credits. Press Enter for details${canDrag ? ', Space to pick up' : ''}.`}
      onClick={() => !overlay && openCourse(code)}
      onKeyDown={(e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          openCourse(code);
        }
        if (canDrag) {
          // Space picks the block up via the keyboard drag sensor
          (listeners?.onKeyDown as ((ev: React.KeyboardEvent) => void) | undefined)?.(e);
        } else if (e.key === ' ') {
          e.preventDefault();
          openCourse(code);
        }
      }}
    >
      {issue && <span className="issue-dot" title="Prerequisite issue" />}
      <div className="b-top">
        <span className="b-code">{label}</span>
        <span className="b-cr">{c.credits} cr</span>
      </div>
      <div className="b-title">{c.title}</div>
      {!small && (
        <div className="b-foot">
          {c.slot ? <span>Choose one ↗</span> : <DiffDots d={c.difficulty} />}
          {!c.slot && <span>{c.type}</span>}
          {tag && <span className="tag">{tag}</span>}
          {issue && <span className="tag warn">⚠ prereq</span>}
        </div>
      )}
      {onRemove && !overlay && (
        <button
          type="button"
          className="x"
          aria-label={`Remove ${code} from plan`}
          onPointerDown={(e) => e.stopPropagation()}
          onKeyDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            onRemove();
          }}
        >
          ×
        </button>
      )}
    </div>
  );
}
