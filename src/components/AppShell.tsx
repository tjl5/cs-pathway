import { useEffect, useRef, useState, type ReactNode } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { useApp } from '../lib/app';
import { Icon, type IconName } from './ui/Icon';
import { Button, Modal } from './ui/primitives';
import { ThemePicker } from './ThemePicker';
import { useToast } from './ui/Toast';
import { CourseModal } from './CourseModal';

export function Ambient() {
  return (
    <div className="ambient" aria-hidden="true">
      <div className="blob b1" />
      <div className="blob b2" />
      <div className="blob b3" />
      <div className="blob b4" />
      <div className="gridlines" />
    </div>
  );
}

/** Specular highlight that follows the pointer across glass panels. */
export function useSpecular() {
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const onMove = (e: PointerEvent) => {
      if (document.documentElement.dataset.style === 'static') return;
      const el = (e.target as Element | null)?.closest?.('.glass, .block') as HTMLElement | null;
      if (!el) return;
      const r = el.getBoundingClientRect();
      el.style.setProperty('--mx', `${e.clientX - r.left}px`);
      el.style.setProperty('--my', `${e.clientY - r.top}px`);
    };
    document.addEventListener('pointermove', onMove, { passive: true });
    return () => document.removeEventListener('pointermove', onMove);
  }, []);
}

function useClickOutside(open: boolean, close: () => void) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && close();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close();
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open, close]);
  return ref;
}

export function Brand({ sub }: { sub?: ReactNode }) {
  return (
    <span className="brand">
      <span className="brand-mark">
        <svg viewBox="0 0 24 24" fill="none" stroke="#05060a" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M4 7l8-4 8 4-8 4-8-4z" />
          <path d="M4 12l8 4 8-4" />
          <path d="M4 17l8 4 8-4" />
        </svg>
      </span>
      <span>
        CS Pathway
        {sub && <small>{sub}</small>}
      </span>
    </span>
  );
}

const LINKS: [string, string, IconName][] = [
  ['/', 'Dashboard', 'grid'],
  ['/schedule', 'Schedule', 'calendar'],
  ['/about', 'About', 'info'],
];

export function AppShell() {
  const { user, program, update, logOut } = useApp();
  const toast = useToast();
  const [menu, setMenu] = useState<'theme' | 'user' | null>(null);
  const [renaming, setRenaming] = useState(false);
  const close = () => setMenu(null);
  const ref = useClickOutside(menu !== null, close);
  const { pathname } = useLocation();
  // Start each page at the top
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  useSpecular();
  if (!user) return null;
  const initial = (user.displayName || user.username).trim().charAt(0).toUpperCase();

  return (
    <>
      <a href="#main" className="sr-only">
        Skip to content
      </a>
      <header className="glass topbar">
        <NavLink to="/" style={{ textDecoration: 'none' }} aria-label="CS Pathway home">
          <Brand sub={program ? `${program.name}` : undefined} />
        </NavLink>
        <nav className="nav" aria-label="Main">
          {LINKS.map(([to, label]) => (
            <NavLink key={to} to={to} end={to === '/'}>
              {label}
            </NavLink>
          ))}
        </nav>
        <div className="top-right" ref={ref}>
          <button
            className="icon-btn"
            aria-label="Theme"
            aria-expanded={menu === 'theme'}
            onClick={() => setMenu(menu === 'theme' ? null : 'theme')}
          >
            <Icon name="palette" />
          </button>
          <button className="me" aria-label="User menu" aria-expanded={menu === 'user'} onClick={() => setMenu(menu === 'user' ? null : 'user')}>
            <span className="nm">{user.displayName || user.username}</span>
            <span className="avatar">{initial}</span>
          </button>
          {menu === 'theme' && (
            <div className="glass popover" role="dialog" aria-label="Theme">
              <h4>Theme</h4>
              <ThemePicker value={user.theme} onChange={(theme) => update((u) => ({ ...u, theme }))} />
            </div>
          )}
          {menu === 'user' && (
            <div className="glass popover" role="menu" aria-label="User menu">
              <div className="row">
                <span className="avatar">{initial}</span>
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontWeight: 600 }}>{user.displayName || user.username}</div>
                  <div className="faint" style={{ fontSize: 12 }}>
                    @{user.username} · saved in this browser
                  </div>
                </div>
              </div>
              <button
                className="menu-item"
                role="menuitem"
                onClick={() => {
                  close();
                  setRenaming(true);
                }}
              >
                <Icon name="edit" /> Change name
              </button>
              <h4 style={{ marginTop: 4 }}>Theme</h4>
              <ThemePicker value={user.theme} onChange={(theme) => update((u) => ({ ...u, theme }))} />
              <button
                className="menu-item"
                role="menuitem"
                onClick={() => {
                  close();
                  void logOut();
                  toast('Logged out', 'info', 'Your data stays in this browser.');
                }}
              >
                <Icon name="logout" /> Log out
              </button>
            </div>
          )}
        </div>
      </header>
      <Outlet />
      <nav className="glass mobile-nav" aria-label="Main">
        {LINKS.map(([to, label, icon]) => (
          <NavLink key={to} to={to} end={to === '/'}>
            <Icon name={icon} />
            {label}
          </NavLink>
        ))}
      </nav>
      <footer className="footer">CS Pathway v0.1 · Made for busy students, by busy students.</footer>
      <CourseModal />
      {renaming && (
        <RenameModal
          initial={user.displayName}
          onClose={() => setRenaming(false)}
          onSave={(name) => {
            update((u) => ({ ...u, displayName: name }));
            toast('Name updated', 'ok');
          }}
        />
      )}
    </>
  );
}

function RenameModal({ initial, onClose, onSave }: { initial: string; onClose: () => void; onSave: (n: string) => void }) {
  const [name, setName] = useState(initial);
  return (
    <Modal title="What should we call you?" onClose={onClose} size="sm">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!name.trim()) return;
          onSave(name.trim());
          onClose();
        }}
        style={{ display: 'flex', flexDirection: 'column', gap: 14 }}
      >
        <label className="field">
          <span>Display name</span>
          <input className="input" value={name} maxLength={32} onChange={(e) => setName(e.target.value)} autoFocus />
        </label>
        <div className="modal-foot">
          <Button onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="primary" disabled={!name.trim()}>
            Save
          </Button>
        </div>
      </form>
    </Modal>
  );
}
