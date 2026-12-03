import { useCallback, useMemo, useState, type ComponentType } from 'react';
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  MeasuringStrategy,
  PointerSensor,
  TouchSensor,
  closestCenter,
  pointerWithin,
  rectIntersection,
  useSensor,
  useSensors,
  type CollisionDetection,
  type DragEndEvent,
  type DragStartEvent,
} from '@dnd-kit/core';
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { useSignedIn, usePageTitle } from '../lib/app';
import { currentTermLabel, stats, sumCredits } from '../lib/planner';
import { usePlanActions } from '../lib/usePlanActions';
import { CourseBlock, DragState, type DragInfo } from '../components/dashboard/CourseBlock';
import { PlanAhead } from '../components/dashboard/PlanAhead';
import {
  DashCtx,
  ElectivesPanel,
  KeyDatesPanel,
  LibraryPanel,
  ProgressPanel,
  RequirementsPanel,
  ThisSemesterPanel,
  UpcomingFinalsPanel,
  type LibTab,
} from '../components/dashboard/panels';
import { Button, ComingSoon, Switch } from '../components/ui/primitives';
import { Icon } from '../components/ui/Icon';

interface PanelDef {
  id: string;
  title: string;
  description: string;
  defaultVisible: boolean;
  wide?: boolean;
  Component: ComponentType;
}

const Timer = () => <ComingSoon name="Study timer" description="A focus timer with clean, minimal layouts." icon="timer" />;
const Tasks = () => <ComingSoon name="Smart tasks" description="Tasks scheduled around your classes." icon="tasks" />;

export const PANELS: PanelDef[] = [
  { id: 'progress', title: 'Progress ring', description: 'Completed, in progress and planned out of 130', defaultVisible: true, Component: ProgressPanel },
  { id: 'semester', title: 'This semester', description: 'Your current courses and load', defaultVisible: true, Component: ThisSemesterPanel },
  { id: 'plan', title: 'Plan ahead', description: 'Drag-and-drop planner with live checks', defaultVisible: true, wide: true, Component: PlanAhead },
  { id: 'finals', title: 'Upcoming finals', description: 'Shown once your schedule has exam dates', defaultVisible: true, Component: UpcomingFinalsPanel },
  { id: 'requirements', title: 'Degree requirements', description: 'Progress bars per requirement type', defaultVisible: false, Component: RequirementsPanel },
  { id: 'electives', title: 'Electives tracker', description: 'Major and general studies electives', defaultVisible: false, Component: ElectivesPanel },
  { id: 'library', title: 'Course library', description: 'Search every course and drag it into a term', defaultVisible: false, wide: true, Component: LibraryPanel },
  { id: 'dates', title: 'Key semester dates', description: 'UoB calendar 2026–27', defaultVisible: false, Component: KeyDatesPanel },
  { id: 'timer', title: 'Study timer', description: 'Coming soon', defaultVisible: true, Component: Timer },
  { id: 'tasks', title: 'Smart tasks', description: 'Coming soon', defaultVisible: true, Component: Tasks },
];
const BY_ID = Object.fromEntries(PANELS.map((p) => [p.id, p]));

function useLayout() {
  const { user, update } = useSignedIn();
  const customized = user.dashboard.order.length > 0;
  const order = useMemo(() => {
    const saved = user.dashboard.order.filter((id) => BY_ID[id]);
    return [...saved, ...PANELS.map((p) => p.id).filter((id) => !saved.includes(id))];
  }, [user.dashboard.order]);
  const hidden = useMemo(
    () => new Set(customized ? user.dashboard.hidden : PANELS.filter((p) => !p.defaultVisible).map((p) => p.id)),
    [customized, user.dashboard.hidden],
  );
  const save = (o: string[], h: Set<string>) => update((u) => ({ ...u, dashboard: { order: o, hidden: [...h] } }));
  return {
    order,
    hidden,
    setOrder: (o: string[]) => save(o, hidden),
    toggle: (id: string) => {
      const h = new Set(hidden);
      if (h.has(id)) h.delete(id);
      else h.add(id);
      save(order, h);
    },
    show: (id: string) => {
      if (!hidden.has(id)) return;
      const h = new Set(hidden);
      h.delete(id);
      save(order, h);
    },
    reset: () => update((u) => ({ ...u, dashboard: { order: [], hidden: [] } })),
  };
}

function SortableRow({ def, visible, onToggle }: { def: PanelDef; visible: boolean; onToggle: () => void }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: def.id });
  const style = {
    transform: transform ? `translate3d(${transform.x}px, ${transform.y}px, 0)` : undefined,
    transition,
  };
  return (
    <li ref={setNodeRef} style={style} className={`glass custom-row ${isDragging ? 'dragging' : ''} ${visible ? '' : 'off'}`}>
      <button type="button" className="icon-btn handle" aria-label={`Reorder ${def.title}`} {...attributes} {...listeners}>
        <Icon name="drag" stroke={3} />
      </button>
      <div className="custom-info">
        <b>{def.title}</b>
        <span>{def.description}</span>
      </div>
      <Switch checked={visible} onChange={onToggle} label={`Show ${def.title}`} />
    </li>
  );
}

function Customize({ layout, onDone }: { layout: ReturnType<typeof useLayout>; onDone: () => void }) {
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 4 } }), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }));
  const onEnd = (e: DragEndEvent) => {
    if (!e.over || e.active.id === e.over.id) return;
    const o = layout.order;
    layout.setOrder(arrayMove(o, o.indexOf(String(e.active.id)), o.indexOf(String(e.over.id))));
  };
  return (
    <section className="customize">
      <div className="callout blue">Drag the handles to reorder panels, and use the switches to show or hide them. Changes save automatically.</div>
      <DndContext sensors={sensors} collisionDetection={closestCenter} measuring={{ droppable: { strategy: MeasuringStrategy.Always } }} onDragEnd={onEnd}>
        <SortableContext items={layout.order} strategy={verticalListSortingStrategy}>
          <ul className="custom-list">
            {layout.order.map((id) => (
              <SortableRow key={id} def={BY_ID[id]} visible={!layout.hidden.has(id)} onToggle={() => layout.toggle(id)} />
            ))}
          </ul>
        </SortableContext>
      </DndContext>
      <div className="row-end">
        <Button icon="reset" onClick={layout.reset}>
          Reset layout
        </Button>
        <Button variant="solid" icon="check" onClick={onDone}>
          Done
        </Button>
      </div>
    </section>
  );
}

// Prefer the term/library under the pointer; fall back to overlap for keyboard drags.
const collision: CollisionDetection = (args) => {
  const p = pointerWithin(args);
  return p.length ? p : rectIntersection(args);
};

function greeting() {
  const h = new Date().getHours();
  return h < 5 ? 'Up late' : h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
}

export function Dashboard() {
  const { user, derived: d } = useSignedIn();
  usePageTitle('Dashboard');
  const layout = useLayout();
  const { place, remove } = usePlanActions();
  const [customizing, setCustomizing] = useState(false);
  const [active, setActive] = useState<DragInfo | null>(null);
  const [overId, setOverId] = useState<string | null>(null);
  const [libFocus, setLibFocus] = useState<{ tab: LibTab; cat: string | null; n: number }>({ tab: 'all', cat: null, n: 0 });

  const focusLibrary = useCallback(
    (tab: LibTab, cat: string | null = null) => {
      layout.show('library');
      setLibFocus((f) => ({ tab, cat, n: f.n + 1 }));
      setTimeout(() => document.getElementById('library-panel')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60);
    },
    [layout],
  );

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 260, tolerance: 8 } }),
    useSensor(KeyboardSensor, { keyboardCodes: { start: ['Space'], cancel: ['Escape'], end: ['Space', 'Enter'] } }),
  );

  const onStart = (e: DragStartEvent) => setActive(e.active.data.current as DragInfo);
  const onEnd = (e: DragEndEvent) => {
    const info = e.active.data.current as DragInfo;
    const over = e.over?.id ? String(e.over.id) : null;
    setActive(null);
    setOverId(null);
    if (!over || !info) return;
    if (over === 'library') {
      if (info.from) remove(info.code);
      return;
    }
    const termId = over.replace('term:', '');
    if (termId !== info.from) place(info.code, termId);
  };

  const st = stats(d);
  const curCr = sumCredits(d.program, [...d.current]);
  const pct = Math.round((st.done / st.total) * 100);
  const name = user.displayName || user.username;
  const visible = layout.order.filter((id) => !layout.hidden.has(id)).filter((id) => id !== 'finals' || user.schedule.some((s) => s.exam?.date));

  return (
    <main className="page" id="main">
      <section className="hero">
        <div>
          <span className="eyebrow">
            <span className="pulse" />
            {currentTermLabel(user.currentTerm)} in progress
          </span>
          <h1 className="hello">
            {greeting()}, <span className="name">{name}</span>
          </h1>
          <p className="hero-sub">
            {d.current.size ? (
              <>
                You’re carrying <b>{curCr} credit hours</b> across <b>{d.current.size} courses</b> this semester, and <b>{pct}%</b> of your degree is
                done.
              </>
            ) : (
              <>
                <b>{pct}%</b> of your degree is done, with <b>{st.plan} credit hours</b> planned ahead.
              </>
            )}
          </p>
        </div>
        <div className="hero-actions">
          <Button icon={customizing ? 'check' : 'sliders'} variant={customizing ? 'solid' : 'default'} onClick={() => setCustomizing(!customizing)}>
            {customizing ? 'Done' : 'Customize'}
          </Button>
        </div>
      </section>

      {customizing ? (
        <Customize layout={layout} onDone={() => setCustomizing(false)} />
      ) : (
        <DashCtx.Provider value={{ focusLibrary, libFocus }}>
          <DragState.Provider value={{ active, overId }}>
            <DndContext
              sensors={sensors}
              collisionDetection={collision}
              onDragStart={onStart}
              onDragOver={(e) => setOverId(e.over ? String(e.over.id) : null)}
              onDragEnd={onEnd}
              onDragCancel={() => {
                setActive(null);
                setOverId(null);
              }}
              accessibility={{
                announcements: {
                  onDragStart: ({ active: a }) => `Picked up ${(a.data.current as DragInfo).code}. Move over a term and press Space to drop.`,
                  onDragOver: ({ over }) => (over ? `Over ${String(over.id).replace('term:', '')}` : 'Not over a term'),
                  onDragEnd: ({ over }) => (over ? 'Dropped.' : 'Dropped outside any term.'),
                  onDragCancel: () => 'Cancelled.',
                },
              }}
            >
              {visible.length === 0 ? (
                <div className="glass empty-state" style={{ padding: 40 }}>
                  <Icon name="grid" />
                  <b>Every panel is hidden</b>
                  <span>Use Customize to bring some back.</span>
                </div>
              ) : (
                <div className="dash-grid">
                  {visible.map((id) => {
                    const def = BY_ID[id];
                    return (
                      <div key={id} className={`dash-cell ${def.wide ? 'wide' : ''}`}>
                        <def.Component />
                      </div>
                    );
                  })}
                </div>
              )}
              <DragOverlay dropAnimation={null}>{active ? <CourseBlock code={active.code} overlay /> : null}</DragOverlay>
            </DndContext>
          </DragState.Provider>
        </DashCtx.Provider>
      )}
    </main>
  );
}
