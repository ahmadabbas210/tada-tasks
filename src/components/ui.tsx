import { useEffect, useRef, type ReactNode } from 'react';

/* ---------- Android back button stack ---------- */
const backStack: Array<() => void> = [];

/** Registers `onBack` while `active`; the most recent one runs on the hardware back button. */
export function useBack(active: boolean, onBack: () => void) {
  const ref = useRef(onBack);
  ref.current = onBack;
  useEffect(() => {
    if (!active) return;
    const fn = () => ref.current();
    backStack.push(fn);
    return () => {
      const i = backStack.lastIndexOf(fn);
      if (i >= 0) backStack.splice(i, 1);
    };
  }, [active]);
}

/** Returns true if something handled the back press. */
export function handleBack(): boolean {
  const fn = backStack[backStack.length - 1];
  if (!fn) return false;
  fn();
  return true;
}

/* ---------- Sheet ---------- */
export function Sheet({ open, onClose, children }: { open: boolean; onClose: () => void; children: ReactNode }) {
  useBack(open, onClose);
  if (!open) return null;
  return (
    <div className="overlay" onClick={onClose}>
      <div className="sheet" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
        <div className="handle" />
        {children}
      </div>
    </div>
  );
}

export function Toggle({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return <button className={`toggle ${on ? 'on' : ''}`} onClick={() => onChange(!on)} role="switch" aria-checked={on} aria-label={label} />;
}

export function Empty({ emoji, title, text, children }: { emoji: string; title: string; text: string; children?: ReactNode }) {
  return (
    <div className="empty">
      <div className="big">{emoji}</div>
      <h3>{title}</h3>
      <p>{text}</p>
      {children}
    </div>
  );
}

export function Confirm({
  open,
  title,
  text,
  confirm,
  onConfirm,
  onClose,
}: {
  open: boolean;
  title: string;
  text: string;
  confirm: string;
  onConfirm: () => void;
  onClose: () => void;
}) {
  return (
    <Sheet open={open} onClose={onClose}>
      <h2>{title}</h2>
      <p className="muted" style={{ fontWeight: 700, marginTop: -6 }}>
        {text}
      </p>
      <div className="row" style={{ marginTop: 18 }}>
        <button className="btn" style={{ flex: 1 }} onClick={onClose}>
          Cancel
        </button>
        <button
          className="btn danger"
          style={{ flex: 1 }}
          onClick={() => {
            onConfirm();
            onClose();
          }}
        >
          {confirm}
        </button>
      </div>
    </Sheet>
  );
}
