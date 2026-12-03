import { useEffect, useState } from 'react';
import { Icon } from '../ui/Icon';
import { ElectivePicker } from './ElectivePicker';
import { LibraryPanel } from './panels';
import { useDragState } from './CourseBlock';

export type DrawerTab = 'electives' | 'library';

const TABS: { id: DrawerTab; label: string; icon: 'sparkle' | 'book' }[] = [
  { id: 'electives', label: 'Choose electives', icon: 'sparkle' },
  { id: 'library', label: 'Course library', icon: 'book' },
];

/**
 * Side drawer holding the elective picker and course library, so courses can be dragged a short
 * way into Plan ahead. A small tab peeks from the right edge while Plan ahead is on screen.
 */
export function CourseDrawer({
  open,
  tab,
  onOpen,
  onClose,
}: {
  open: boolean;
  tab: DrawerTab;
  onOpen: (t: DrawerTab) => void;
  onClose: () => void;
}) {
  const { active } = useDragState();
  const [planInView, setPlanInView] = useState(true);

  // Show the peeking tabs only around the Plan ahead panel (or always, if it's hidden).
  useEffect(() => {
    const el = document.querySelector('[data-panel="plan"]');
    if (!el) {
      setPlanInView(true);
      return;
    }
    const io = new IntersectionObserver(([e]) => setPlanInView(e.isIntersecting), { rootMargin: '-80px 0px -120px 0px' });
    io.observe(el);
    return () => io.disconnect();
  });

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && !active && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, active, onClose]);

  const draggingFromDrawer = !!active && open;

  return (
    <>
      <div className={`drawer-tabs ${planInView && !open ? 'show' : ''}`} aria-hidden={open}>
        {TABS.map((t) => (
          <button key={t.id} type="button" className="drawer-tab" onClick={() => onOpen(t.id)} tabIndex={planInView && !open ? 0 : -1}>
            <Icon name={t.icon} size={16} />
            <span>{t.label}</span>
          </button>
        ))}
      </div>

      <aside
        className={`glass course-drawer ${open ? 'open' : ''} ${draggingFromDrawer ? 'dragging' : ''}`}
        aria-label="Courses"
        aria-hidden={!open}
        inert={!open}
      >
        <div className="drawer-head">
          <div className="seg" role="tablist" aria-label="Drawer section">
            {TABS.map((t) => (
              <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} aria-pressed={tab === t.id} onClick={() => onOpen(t.id)}>
                <Icon name={t.icon} size={13} /> {t.label}
              </button>
            ))}
          </div>
          <button type="button" className="icon-btn" aria-label="Close courses panel" onClick={onClose}>
            <Icon name="close" />
          </button>
        </div>
        <p className="drawer-hint">Drag a course onto a term in Plan ahead, or use Add to plan.</p>
        <div className="drawer-body">{open && (tab === 'electives' ? <ElectivePicker /> : <LibraryPanel />)}</div>
      </aside>
    </>
  );
}
