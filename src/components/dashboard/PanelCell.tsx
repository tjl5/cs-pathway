import { useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react';
import { useSortable } from '@dnd-kit/sortable';

export const GRID_COLS = 6;
const GAP = 16;
const MIN_H = 140;

export interface PanelBox {
  span: number;
  h?: number;
}

type Edge = 'x' | 'y' | 'xy';

/**
 * One dashboard panel. Drag its title bar (or the grip on top) to move it; drag its right edge,
 * bottom edge or corner to resize it. Double-click an edge to reset that dimension.
 */
export function PanelCell({
  id,
  title,
  box,
  minSpan,
  defaultSpan,
  onResize,
  onMove,
  children,
}: {
  id: string;
  title: string;
  box: PanelBox;
  minSpan: number;
  defaultSpan: number;
  onResize: (b: PanelBox) => void;
  onMove: (dir: -1 | 1) => void;
  children: ReactNode;
}) {
  const { setNodeRef, listeners, attributes, transform, transition, isDragging } = useSortable({
    id: `panel:${id}`,
    data: { type: 'panel', id },
    animateLayoutChanges: () => true,
    transition: { duration: 320, easing: 'cubic-bezier(.2,.8,.2,1)' },
  });
  const cellRef = useRef<HTMLDivElement | null>(null);
  const [live, setLive] = useState<{ w?: number; h?: number; span: number } | null>(null);

  const startResize = (edge: Edge) => (e: ReactPointerEvent) => {
    if (e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    const cell = cellRef.current!;
    const panel = cell.firstElementChild as HTMLElement;
    const grid = cell.parentElement!.getBoundingClientRect();
    const r = panel.getBoundingClientRect();
    const col = (grid.width - GAP * (GRID_COLS - 1)) / GRID_COLS;
    const minW = minSpan * col + (minSpan - 1) * GAP;
    const maxW = grid.right - r.left;
    const x0 = e.clientX, y0 = e.clientY;
    let next: { w?: number; h?: number; span: number } = { span: box.span };
    const move = (ev: PointerEvent) => {
      next = { span: box.span };
      if (edge !== 'y') {
        const w = Math.min(maxW, Math.max(minW, r.width + ev.clientX - x0));
        next.w = w;
        next.span = Math.min(GRID_COLS, Math.max(minSpan, Math.round((w + GAP) / (col + GAP))));
      }
      if (edge !== 'x') next.h = Math.max(MIN_H, r.height + ev.clientY - y0);
      setLive({ ...next });
    };
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      document.body.classList.remove('resizing-x', 'resizing-y', 'resizing-xy');
      setLive(null);
      const out: PanelBox = { span: next.span, h: next.h !== undefined ? Math.round(next.h) : box.h };
      if (out.span !== box.span || out.h !== box.h) onResize(out);
    };
    document.body.classList.add(`resizing-${edge}`);
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  };

  const resizeKeys = (e: KeyboardEvent) => {
    const step: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -40], ArrowDown: [0, 40] };
    const s = step[e.key];
    if (!s) return;
    e.preventDefault();
    const panel = cellRef.current?.firstElementChild as HTMLElement | undefined;
    const span = Math.min(GRID_COLS, Math.max(minSpan, box.span + s[0]));
    const h = s[1] ? Math.max(MIN_H, (box.h ?? panel?.offsetHeight ?? 300) + s[1]) : box.h;
    onResize({ span, h });
  };

  // Grab the panel by its title bar (or a Coming soon card anywhere), but never through a control.
  const onPointerDown = (e: ReactPointerEvent) => {
    const t = e.target as Element;
    if (t.closest('button, a, input, select, textarea, label, [role="switch"]')) return;
    if (!t.closest('.panel-head, .coming-soon, .move-grip')) return;
    listeners?.onPointerDown?.(e);
  };

  const span = live?.span ?? box.span;
  const style = {
    '--span': box.span,
    ...(box.h ? { '--h': `${box.h}px` } : {}),
    ...(live?.w ? { '--live-w': `${live.w}px` } : {}),
    ...(live?.h ? { '--h': `${live.h}px` } : {}),
    transform: !isDragging && transform ? `translate3d(${Math.round(transform.x)}px, ${Math.round(transform.y)}px, 0)` : undefined,
    transition: isDragging ? undefined : transition,
  } as CSSProperties;

  return (
    <div
      ref={(n) => {
        setNodeRef(n);
        cellRef.current = n;
      }}
      className={`dash-cell ${isDragging ? 'moving' : ''} ${live ? 'live' : ''} ${box.h || live?.h ? 'fixed-h' : ''} ${live?.w ? 'live-w' : ''}`}
      style={style}
      data-panel={id}
      onPointerDown={onPointerDown}
    >
      {children}
      <button
        type="button"
        className="move-grip"
        aria-label={`Move ${title}. Use the arrow keys to move it earlier or later.`}
        title="Drag to move"
        {...attributes}
        onPointerDown={(e) => listeners?.onPointerDown?.(e)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
            e.preventDefault();
            onMove(-1);
          } else if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
            e.preventDefault();
            onMove(1);
          }
        }}
      >
        <i />
        <i />
        <i />
        <i />
        <i />
        <i />
      </button>
      <div className="rz rz-x" onPointerDown={startResize('x')} onDoubleClick={() => onResize({ ...box, span: defaultSpan })} aria-hidden />
      <div className="rz rz-y" onPointerDown={startResize('y')} onDoubleClick={() => onResize({ span: box.span })} aria-hidden />
      <button
        type="button"
        className="rz rz-xy"
        title="Drag to resize · double-click to reset"
        aria-label={`Resize ${title}. Left and right arrows change the width, up and down change the height.`}
        onPointerDown={startResize('xy')}
        onDoubleClick={() => onResize({ span: defaultSpan })}
        onKeyDown={resizeKeys}
      >
        <svg viewBox="0 0 12 12" aria-hidden>
          <path d="M11 4 4 11M11 8 8 11" />
        </svg>
      </button>
      {live?.w !== undefined && <div className="snap-guide" style={{ '--to': span, '--from': box.span } as CSSProperties} aria-hidden />}
    </div>
  );
}
