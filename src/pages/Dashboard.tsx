import { useCallback, useMemo, useState, type ComponentType } from 'react';
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  MeasuringStrategy,
  PointerSensor,
  TouchSensor,
  closestCenter,
  type DragOverEvent,
  pointerWithin,
  rectIntersection,
  useSensor,
  useSensors,
  type CollisionDetection,
  type DragEndEvent,
  type DragStartEvent,
} from '@dnd-kit/core';
import { SortableContext, arrayMove } from '@dnd-kit/sortable';
import { GRID_COLS, PanelCell, type PanelBox } from '../components/dashboard/PanelCell';
import { useSignedIn, usePageTitle } from '../lib/app';
import { currentTermLabel, stats, sumCredits } from '../lib/planner';
import { usePlanActions } from '../lib/usePlanActions';
import { CourseBlock, DragState, type DragInfo } from '../components/dashboard/CourseBlock';
import { PlanAhead } from '../components/dashboard/PlanAhead';
import { ElectivePicker } from '../components/dashboard/ElectivePicker';
import {
  DashCtx,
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
  /** Narrowest width (in columns of 6) that still works for this panel. */
  minSpan?: number;
  Component: ComponentType;
}

const Timer = () => <ComingSoon name="Study timer" description="A focus timer with clean, minimal layouts." icon="timer" />;
const Tasks = () => <ComingSoon name="Smart tasks" description="Tasks scheduled around your classes." icon="tasks" />;

export const PANELS: PanelDef[] = [
  { id: 'progress', title: 'Progress ring', description: 'Completed, in progress and planned out of 130', defaultVisible: true, Component: ProgressPanel },
  { id: 'semester', title: 'This semester', description: 'Your current courses and load', defaultVisible: true, Component: ThisSemesterPanel },
  { id: 'plan', title: 'Plan ahead', description: 'Drag-and-drop planner with live checks', defaultVisible: true, wide: true, minSpan: 3, Component: PlanAhead },
  { id: 'electives', title: 'Choose electives', description: 'Search electives with descriptions, then add or drag them into a term', defaultVisible: true, wide: true, minSpan: 3, Component: ElectivePicker },
  { id: 'library', title: 'Course library', description: 'Search every course and drag it into a term', defaultVisible: false, wide: true, minSpan: 3, Component: LibraryPanel },
  { id: 'finals', title: 'Upcoming finals', description: 'Shown once your schedule has exam dates', defaultVisible: true, Component: UpcomingFinalsPanel },
  { id: 'requirements', title: 'Degree requirements', description: 'Progress bars per requirement type', defaultVisible: false, Component: RequirementsPanel },
  { id: 'dates', title: 'Key semester dates', description: 'UoB calendar 2026–27', defaultVisible: false, Component: KeyDatesPanel },
  { id: 'timer', title: 'Study timer', description: 'Coming soon', defaultVisible: true, Component: Timer },
  { id: 'tasks', title: 'Smart tasks', description: 'Coming soon', defaultVisible: true, Component: Tasks },
];
const BY_ID = Object.fromEntries(PANELS.map((p) => [p.id, p]));

const defaultSpan = (def: PanelDef) => (def.wide ? GRID_COLS : 3);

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
  const sizes = user.dashboard.sizes ?? {};
  const save = (o: string[], h: Set<string>, sz = sizes) => update((u) => ({ ...u, dashboard: { order: o, hidden: [...h], sizes: sz } }));
  return {
    order,
    hidden,
    boxOf: (id: string): PanelBox => {
      const b = sizes[id];
      return b && typeof b === 'object' ? b : { span: defaultSpan(BY_ID[id]) };
    },
    setBox: (id: string, b: PanelBox) => save(order, hidden, { ...sizes, [id]: b }),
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
    reset: () => update((u) => ({ ...u, dashboard: { order: [], hidden: [], sizes: {} } })),
  };
}

function Customize({ layout, onDone }: { layout: ReturnType<typeof useLayout>; onDone: () => void }) {
  return (
    <section className="customize">
      <div className="callout blue">
        Choose which panels show. To arrange them, close this and work on the dashboard itself: drag a panel by its title to move it, and drag its right
        edge, bottom edge or corner to resize it. Double-click an edge to reset. Changes save automatically.
      </div>
      <ul className="custom-list">
        {layout.order.map((id) => {
          const def = BY_ID[id];
          const visible = !layout.hidden.has(id);
          return (
            <li key={id} className={`glass custom-row ${visible ? '' : 'off'}`}>
              <div className="custom-info">
                <b>{def.title}</b>
                <span>{def.description}</span>
              </div>
              <Switch checked={visible} onChange={() => layout.toggle(id)} label={`Show ${def.title}`} />
            </li>
          );
        })}
      </ul>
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
// Panels only collide with panels, courses only with terms and the library.
const collision: CollisionDetection = (args) => {
  const isPanel = String(args.active.id).startsWith('panel:');
  const scoped = { ...args, droppableContainers: args.droppableContainers.filter((c) => String(c.id).startsWith('panel:') === isPanel) };
  const p = pointerWithin(scoped);
  if (p.length) return p;
  return isPanel ? closestCenter(scoped) : rectIntersection(scoped);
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
  const [panelDrag, setPanelDrag] = useState<{ id: string; order: string[] } | null>(null);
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

  const isPanel = (id: unknown) => String(id).startsWith('panel:');
  const pid = (id: unknown) => String(id).slice(6);

  const onStart = (e: DragStartEvent) => {
    if (isPanel(e.active.id)) setPanelDrag({ id: pid(e.active.id), order: visible });
    else setActive(e.active.data.current as DragInfo);
  };
  const onOver = (e: DragOverEvent) => {
    if (!isPanel(e.active.id)) {
      setOverId(e.over ? String(e.over.id) : null);
      return;
    }
    if (!e.over || !isPanel(e.over.id) || e.over.id === e.active.id) return;
    const target = pid(e.over.id);
    setPanelDrag((p) => {
      if (!p) return p;
      const from = p.order.indexOf(p.id), to = p.order.indexOf(target);
      return from < 0 || to < 0 ? p : { ...p, order: arrayMove(p.order, from, to) };
    });
  };
  /** Write a new order of the visible panels back into the full order (hidden ones keep their spots). */
  const commitOrder = (vis: string[]) => {
    const set = new Set(vis);
    let i = 0;
    layout.setOrder(layout.order.map((id) => (set.has(id) ? vis[i++] : id)));
  };
  const movePanel = (id: string, dir: -1 | 1) => {
    const i = visible.indexOf(id), j = i + dir;
    if (i < 0 || j < 0 || j >= visible.length) return;
    commitOrder(arrayMove(visible, i, j));
  };
  const onEnd = (e: DragEndEvent) => {
    if (isPanel(e.active.id)) {
      if (panelDrag && panelDrag.order.join() !== visible.join()) commitOrder(panelDrag.order);
      setPanelDrag(null);
      return;
    }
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
  const shown = panelDrag?.order ?? visible;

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
          {!customizing && <span className="arrange-tip">Drag a panel’s title to move it · drag its edges to resize</span>}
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
              measuring={{ droppable: { strategy: MeasuringStrategy.Always } }}
              onDragOver={onOver}
              onDragEnd={onEnd}
              onDragCancel={() => {
                setActive(null);
                setOverId(null);
                setPanelDrag(null);
              }}
              accessibility={{
                announcements: {
                  onDragStart: ({ active: a }) =>
                    isPanel(a.id) ? `Picked up the ${BY_ID[pid(a.id)]?.title} panel.` : `Picked up ${(a.data.current as DragInfo).code}. Move over a term and press Space to drop.`,
                  onDragOver: ({ active: a, over }) =>
                    isPanel(a.id) ? (over ? `Over the ${BY_ID[pid(over.id)]?.title} panel` : '') : over ? `Over ${String(over.id).replace('term:', '')}` : 'Not over a term',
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
                <SortableContext items={shown.map((id) => `panel:${id}`)} strategy={() => null}>
                  <div className={`dash-grid ${panelDrag ? 'arranging' : ''}`}>
                    {shown.map((id) => {
                      const def = BY_ID[id];
                      return (
                        <PanelCell
                          key={id}
                          id={id}
                          title={def.title}
                          box={layout.boxOf(id)}
                          minSpan={def.minSpan ?? 2}
                          defaultSpan={defaultSpan(def)}
                          onResize={(b) => layout.setBox(id, b)}
                          onMove={(dir) => movePanel(id, dir)}
                        >
                          <def.Component />
                        </PanelCell>
                      );
                    })}
                  </div>
                </SortableContext>
              )}
              <DragOverlay dropAnimation={null}>
                {active ? (
                  <CourseBlock code={active.code} overlay />
                ) : panelDrag ? (
                  <div className="glass panel-ghost">
                    <Icon name="drag" size={15} />
                    <b>{BY_ID[panelDrag.id]?.title}</b>
                    <span>Drop to place it here</span>
                  </div>
                ) : null}
              </DragOverlay>
            </DndContext>
          </DragState.Provider>
        </DashCtx.Provider>
      )}
    </main>
  );
}
