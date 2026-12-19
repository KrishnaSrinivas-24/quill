import { BLOCK_TYPES } from './blockTypes';

export const filterTypes = (query) => {
  const q = query.trim().toLowerCase();
  return BLOCK_TYPES.filter((t) => !q || t.label.toLowerCase().includes(q) || t.type.includes(q));
};

export default function SlashMenu({ query, activeIndex, onSelect, onHover }) {
  const options = filterTypes(query);
  return (
    <div className="slash-menu panel" role="listbox" aria-label="Turn into">
      <p className="panel-label">Blocks</p>
      {options.length === 0 && <p className="muted small">No block type matches “{query}”.</p>}
      {options.map((opt, i) => (
        <button
          key={opt.type}
          type="button"
          role="option"
          aria-selected={i === activeIndex}
          className={`slash-item${i === activeIndex ? ' active' : ''}`}
          // mousedown, not click: keeps focus in the textarea so the selection applies to the right block.
          onMouseDown={(e) => {
            e.preventDefault();
            onSelect(opt.type);
          }}
          onMouseEnter={() => onHover(i)}
        >
          <span className="slash-glyph" aria-hidden="true">{opt.glyph}</span>
          <span>
            <strong>{opt.label}</strong>
            <small className="muted">{opt.hint}</small>
          </span>
        </button>
      ))}
    </div>
  );
}
