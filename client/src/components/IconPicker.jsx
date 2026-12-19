import { useEffect, useRef, useState } from 'react';

const ICONS = ['📄', '📝', '📚', '📌', '🗂️', '✅', '🚀', '💡', '🐛', '🧪', '📊', '🗓️', '🎯', '🔒', '⚙️', '🌱', '📦', '🧭', '🛠️', '🔥', '⭐', '🏁', '🧠', '☁️'];

export default function IconPicker({ value, onChange }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const close = (e) => {
      if (!ref.current?.contains(e.target)) setOpen(false);
    };
    const esc = (e) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', esc);
    };
  }, [open]);

  return (
    <div className="icon-picker" ref={ref}>
      <button className="page-icon" onClick={() => setOpen((o) => !o)} aria-label="Change page icon" aria-expanded={open}>
        {value}
      </button>
      {open && (
        <div className="icon-grid panel" role="listbox" aria-label="Page icons">
          {ICONS.map((icon) => (
            <button
              key={icon}
              role="option"
              aria-selected={icon === value}
              onClick={() => {
                onChange(icon);
                setOpen(false);
              }}
            >
              {icon}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
