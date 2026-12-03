import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Program, ProgramIndexEntry, ThemeChoice, User } from './types';
import { store } from './store';
import { applyTheme } from './themes';
import { derive, type Derived } from './planner';

// ---------- Program loading (static JSON in public/programs) ----------
const programCache = new Map<string, Promise<Program>>();
export function loadProgramIndex(): Promise<ProgramIndexEntry[]> {
  return fetch('./programs/index.json')
    .then((r) => r.json())
    .then((j) => j.programs as ProgramIndexEntry[]);
}
export function loadProgram(id: string): Promise<Program> {
  if (!programCache.has(id)) {
    programCache.set(
      id,
      loadProgramIndex().then((idx) => {
        const entry = idx.find((p) => p.id === id);
        if (!entry) throw new Error('Unknown program ' + id);
        return fetch('./programs/' + entry.file).then((r) => r.json() as Promise<Program>);
      }),
    );
  }
  return programCache.get(id)!;
}

// ---------- App context ----------
interface AppCtx {
  ready: boolean;
  user: User | null;
  program: Program | null;
  derived: Derived | null;
  setSession: (u: User | null) => void;
  update: (fn: (u: User) => User) => void;
  logOut: () => Promise<void>;
  openCourse: (code: string) => void;
  courseOpen: string | null;
  closeCourse: () => void;
  previewTheme: (t: ThemeChoice | null) => void;
}

const Ctx = createContext<AppCtx | null>(null);
export const useApp = () => {
  const c = useContext(Ctx);
  if (!c) throw new Error('useApp outside provider');
  return c;
};
/** For screens that only render when signed in with a program loaded. */
export const useSignedIn = () => {
  const c = useApp();
  return c as AppCtx & { user: User; program: Program; derived: Derived };
};

export function AppProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [program, setProgram] = useState<Program | null>(null);
  const [courseOpen, setCourseOpen] = useState<string | null>(null);
  const [preview, setPreview] = useState<ThemeChoice | null>(null);
  const saveTimer = useRef<number>(0);

  useEffect(() => {
    store.getSessionUser().then((u) => {
      setUser(u);
      setReady(true);
    });
  }, []);

  useEffect(() => {
    const id = user?.programId;
    if (!id) {
      setProgram(null);
      return;
    }
    let live = true;
    loadProgram(id).then((p) => live && setProgram(p));
    return () => {
      live = false;
    };
  }, [user?.programId]);

  const theme = preview ?? user?.theme ?? { palette: 'midnight', mode: 'dark' };
  useEffect(() => applyTheme(theme), [theme.palette, theme.mode, theme.style]); // eslint-disable-line react-hooks/exhaustive-deps

  const update = useCallback((fn: (u: User) => User) => {
    setUser((prev) => {
      if (!prev) return prev;
      const next = fn(prev);
      window.clearTimeout(saveTimer.current);
      saveTimer.current = window.setTimeout(() => void store.saveUser(next), 120);
      return next;
    });
  }, []);

  const logOut = useCallback(async () => {
    await store.logOut();
    setCourseOpen(null);
    setUser(null);
  }, []);

  const derived = useMemo(() => (user && program ? derive(program, user) : null), [user, program]);

  const value: AppCtx = {
    ready,
    user,
    program,
    derived,
    setSession: setUser,
    update,
    logOut,
    openCourse: setCourseOpen,
    courseOpen,
    closeCourse: () => setCourseOpen(null),
    previewTheme: setPreview,
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

/** Sets document.title per page. */
export function usePageTitle(title: string) {
  useEffect(() => {
    document.title = title ? `${title} · CS Pathway` : 'CS Pathway';
  }, [title]);
}
