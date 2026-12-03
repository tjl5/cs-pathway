import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react';

export type ToastKind = 'ok' | 'bad' | 'info';
interface ToastItem {
  id: number;
  msg: string;
  sub?: string;
  kind: ToastKind;
  out?: boolean;
}
type ToastFn = (msg: string, kind?: ToastKind, sub?: string) => void;

const ToastCtx = createContext<ToastFn>(() => {});
export const useToast = () => useContext(ToastCtx);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const seq = useRef(0);
  const toast = useCallback<ToastFn>((msg, kind = 'info', sub) => {
    const id = ++seq.current;
    setItems((list) => [...list.slice(-2), { id, msg, sub, kind }]);
    const life = kind === 'bad' ? 5200 : 3600;
    setTimeout(() => setItems((l) => l.map((t) => (t.id === id ? { ...t, out: true } : t))), life);
    setTimeout(() => setItems((l) => l.filter((t) => t.id !== id)), life + 400);
  }, []);
  return (
    <ToastCtx.Provider value={toast}>
      {children}
      <div className="toasts" role="status" aria-live="polite">
        {items.map((t) => (
          <div key={t.id} className={`glass toast ${t.kind} ${t.out ? 'out' : ''}`}>
            <span className="ic" aria-hidden="true">
              {t.kind === 'ok' ? '✓' : t.kind === 'bad' ? '✕' : 'i'}
            </span>
            <div>
              <b>{t.msg}</b>
              {t.sub && <small>{t.sub}</small>}
            </div>
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}
