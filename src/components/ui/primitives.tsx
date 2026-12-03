import { useEffect, useRef, type ButtonHTMLAttributes, type HTMLAttributes, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Icon, type IconName } from './Icon';

export function Panel({
  title,
  sub,
  actions,
  children,
  className = '',
  ...rest
}: { title?: ReactNode; sub?: ReactNode; actions?: ReactNode; children?: ReactNode } & HTMLAttributes<HTMLElement>) {
  return (
    <section className={`glass panel ${className}`} {...rest}>
      {(title || actions) && (
        <div className="panel-head">
          {title && <h2>{title}</h2>}
          {sub && <span className="sub">{sub}</span>}
          {actions && <div className="actions">{actions}</div>}
        </div>
      )}
      {children}
    </section>
  );
}

type BtnVariant = 'default' | 'primary' | 'solid' | 'danger' | 'ghost';
export function Button({
  variant = 'default',
  size,
  icon,
  block,
  className = '',
  children,
  type = 'button',
  ...rest
}: {
  variant?: BtnVariant;
  size?: 'sm' | 'lg';
  icon?: IconName;
  block?: boolean;
} & ButtonHTMLAttributes<HTMLButtonElement>) {
  const cls = ['btn', variant !== 'default' && variant, size, block && 'block', className].filter(Boolean).join(' ');
  return (
    <button type={type} className={cls} {...rest}>
      {icon && <Icon name={icon} />}
      {children}
    </button>
  );
}

export function Chip({
  children,
  tone,
  dot,
  onClick,
  title,
  className = '',
}: {
  children: ReactNode;
  tone?: 'ok' | 'no' | 'cu' | 'pl' | 'on' | 'empty';
  dot?: string;
  onClick?: () => void;
  title?: string;
  className?: string;
}) {
  const cls = `chip ${tone ?? ''} ${className}`;
  const inner = (
    <>
      {dot && <i className={`dot d-${dot}`} />}
      {children}
    </>
  );
  return onClick ? (
    <button type="button" className={cls} onClick={onClick} title={title}>
      {inner}
    </button>
  ) : (
    <span className={cls} title={title}>
      {inner}
    </span>
  );
}

export function Modal({
  title,
  onClose,
  children,
  size,
  labelledBy,
  header,
}: {
  title?: ReactNode;
  onClose: () => void;
  children: ReactNode;
  size?: 'sm';
  labelledBy?: string;
  header?: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    const el = ref.current;
    const focusables = () =>
      el ? [...el.querySelectorAll<HTMLElement>('button:not([disabled]), [href], input, select, textarea, [tabindex]:not([tabindex="-1"])')] : [];
    focusables()[0]?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
      if (e.key === 'Tab') {
        const f = focusables();
        if (!f.length) return;
        const first = f[0], last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
      prev?.focus?.();
    };
  }, [onClose]);
  return createPortal(
    <div className="modal-wrap" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={ref} className={`glass modal ${size ?? ''}`} role="dialog" aria-modal="true" aria-labelledby={labelledBy ?? 'modal-title'}>
        {header ?? (
          <div className="modal-head">
            <h2 id="modal-title">{title}</h2>
            <button className="icon-btn close" onClick={onClose} aria-label="Close">
              <Icon name="close" />
            </button>
          </div>
        )}
        <div className="modal-body">{children}</div>
      </div>
    </div>,
    document.body,
  );
}

export function ComingSoon({ name, description, icon = 'lock' }: { name: string; description?: string; icon?: IconName }) {
  return (
    <div className="glass coming-soon" aria-disabled="true" title={`Coming soon · ${name}`}>
      <span className="lock">
        <Icon name={icon === 'lock' ? 'lock' : icon} />
      </span>
      <div>
        <div className="k">
          <Icon name="lock" size={10} /> Coming soon
        </div>
        <div className="n">Coming soon · {name}</div>
        {description && <p>{description}</p>}
      </div>
    </div>
  );
}

export function Switch({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return <button type="button" role="switch" aria-checked={checked} aria-label={label} className="switch" onClick={() => onChange(!checked)} />;
}

export function ConfirmModal({
  title,
  body,
  cta,
  danger,
  onConfirm,
  onClose,
}: {
  title: string;
  body: ReactNode;
  cta: string;
  danger?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}) {
  return (
    <Modal title={title} onClose={onClose} size="sm">
      <p className="muted">{body}</p>
      <div className="modal-foot">
        <Button onClick={onClose}>Cancel</Button>
        <Button
          variant={danger ? 'danger' : 'primary'}
          onClick={() => {
            onConfirm();
            onClose();
          }}
        >
          {cta}
        </Button>
      </div>
    </Modal>
  );
}
