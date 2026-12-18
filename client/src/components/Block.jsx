import { memo, useLayoutEffect, useRef, useState } from 'react';
import SlashMenu, { filterTypes } from './SlashMenu';
import { PLACEHOLDERS } from './blockTypes';

/**
 * One editable block. It owns only UI state (the slash menu); content changes and structural
 * actions (split, merge, delete, focus moves) are reported to BlockEditor, which owns the list.
 */
function Block({ block, index, registerRef, actions }) {
  const ref = useRef(null);
  const [slash, setSlash] = useState({ open: false, active: 0 });

  useLayoutEffect(() => {
    registerRef(block.key, ref.current);
    return () => registerRef(block.key, null);
  }, [block.key, registerRef]);

  // Grow the textarea to fit its content instead of scrolling inside it.
  useLayoutEffect(() => {
    const el = ref.current;
    if (el && el.tagName === 'TEXTAREA') {
      el.style.height = 'auto';
      el.style.height = `${el.scrollHeight}px`;
    }
  }, [block.text, block.type]);

  const slashQuery = slash.open && block.text.startsWith('/') ? block.text.slice(1) : null;
  const options = slashQuery === null ? [] : filterTypes(slashQuery);

  const choose = (type) => {
    setSlash({ open: false, active: 0 });
    actions.turnInto(index, type);
  };

  function onChange(e) {
    const text = e.target.value;
    // Open the menu when "/" is typed into an empty block; close it when the "/" is deleted.
    if (block.text === '' && text === '/') setSlash({ open: true, active: 0 });
    else if (!text.startsWith('/')) setSlash({ open: false, active: 0 });
    actions.update(index, { text });
  }

  function onKeyDown(e) {
    const el = e.currentTarget;
    const caretAtStart = el.selectionStart === 0 && el.selectionEnd === 0;
    const caretAtEnd = el.selectionStart === el.value.length;

    if (slashQuery !== null) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        const step = e.key === 'ArrowDown' ? 1 : -1;
        setSlash((s) => ({ ...s, active: (s.active + step + options.length) % Math.max(options.length, 1) }));
        return;
      }
      if (e.key === 'Enter') {
        e.preventDefault();
        if (options[slash.active]) choose(options[slash.active].type);
        return;
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        setSlash({ open: false, active: 0 });
        return;
      }
    }

    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      actions.split(index, el.selectionStart, el.selectionEnd);
    } else if (e.key === 'Backspace' && caretAtStart) {
      e.preventDefault();
      actions.backspaceAtStart(index);
    } else if (e.key === 'ArrowUp' && caretAtStart) {
      e.preventDefault();
      actions.focusSibling(index, -1);
    } else if (e.key === 'ArrowDown' && caretAtEnd) {
      e.preventDefault();
      actions.focusSibling(index, 1);
    }
  }

  if (block.type === 'divider') {
    return (
      <div
        className="block block-divider"
        ref={ref}
        tabIndex={0}
        role="separator"
        aria-label="Divider. Press Backspace to remove, Enter to add a block below."
        onKeyDown={(e) => {
          if (e.key === 'Backspace' || e.key === 'Delete') {
            e.preventDefault();
            actions.remove(index);
          } else if (e.key === 'Enter') {
            e.preventDefault();
            actions.split(index, 0, 0);
          } else if (e.key === 'ArrowUp') actions.focusSibling(index, -1);
          else if (e.key === 'ArrowDown') actions.focusSibling(index, 1);
        }}
      >
        <hr />
      </div>
    );
  }

  return (
    <div className={`block block-${block.type}${block.checked ? ' done' : ''}`}>
      {block.type === 'bullet' && <span className="bullet" aria-hidden="true">•</span>}
      {block.type === 'todo' && (
        <input
          type="checkbox"
          checked={block.checked}
          onChange={(e) => actions.update(index, { checked: e.target.checked })}
          aria-label={`Mark "${block.text || 'to-do'}" as ${block.checked ? 'not done' : 'done'}`}
        />
      )}
      <textarea
        ref={ref}
        rows={1}
        value={block.text}
        placeholder={PLACEHOLDERS[block.type]}
        aria-label={`${block.type} block`}
        onChange={onChange}
        onKeyDown={onKeyDown}
        onBlur={() => setSlash({ open: false, active: 0 })}
        maxLength={5000}
        spellCheck
      />
      {slashQuery !== null && (
        <SlashMenu
          query={slashQuery}
          activeIndex={slash.active}
          onSelect={choose}
          onHover={(i) => setSlash((s) => ({ ...s, active: i }))}
        />
      )}
    </div>
  );
}

export default memo(Block);
