import { useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react';
import Block from './Block';
import { CONTINUES_ON_ENTER, newBlock } from './blockTypes';

const MAX_BLOCKS = 500;

/**
 * Owns the ordered list of blocks and every structural edit (split, merge, delete, retype).
 * Each edit computes the next array and hands it to onChange, which updates state and schedules a save.
 * Focus moves are requested as { key, caret } and applied after React has rendered the new list.
 */
export default function BlockEditor({ blocks, onChange }) {
  const refs = useRef(new Map());
  const [focusReq, setFocusReq] = useState(null);
  const blocksRef = useRef(blocks);
  blocksRef.current = blocks;

  const registerRef = useCallback((key, el) => {
    if (el) refs.current.set(key, el);
    else refs.current.delete(key);
  }, []);

  useLayoutEffect(() => {
    if (!focusReq) return;
    const el = refs.current.get(focusReq.key);
    if (el) {
      el.focus();
      if (typeof el.setSelectionRange === 'function') {
        const pos = focusReq.caret === 'end' ? el.value.length : focusReq.caret;
        el.setSelectionRange(pos, pos);
      }
    }
    setFocusReq(null);
  }, [focusReq]);

  // Actions read the latest blocks through a ref so their identity is stable and memoised blocks don't re-render.
  const actions = useMemo(() => {
    const commit = (next, focus) => {
      onChange(next);
      if (focus) setFocusReq(focus);
    };

    return {
      update(i, patch) {
        const list = blocksRef.current;
        commit(list.map((b, j) => (j === i ? { ...b, ...patch } : b)));
      },

      turnInto(i, type) {
        const list = [...blocksRef.current];
        list[i] = { ...list[i], type, text: '', checked: false };
        if (type === 'divider') {
          // A divider can't hold the caret; give the user a fresh line below it.
          const next = newBlock();
          list.splice(i + 1, 0, next);
          commit(list, { key: next.key, caret: 0 });
        } else {
          commit(list, { key: list[i].key, caret: 0 });
        }
      },

      split(i, selStart, selEnd) {
        const list = [...blocksRef.current];
        if (list.length >= MAX_BLOCKS) return;
        const b = list[i];
        // Enter on an empty list item leaves the list, like most editors.
        if (CONTINUES_ON_ENTER.has(b.type) && b.text === '') {
          list[i] = { ...b, type: 'paragraph', checked: false };
          commit(list, { key: b.key, caret: 0 });
          return;
        }
        const before = b.type === 'divider' ? '' : b.text.slice(0, selStart);
        const after = b.type === 'divider' ? '' : b.text.slice(selEnd);
        const type = CONTINUES_ON_ENTER.has(b.type) ? b.type : 'paragraph';
        const next = newBlock(type, after);
        if (b.type !== 'divider') list[i] = { ...b, text: before };
        list.splice(i + 1, 0, next);
        commit(list, { key: next.key, caret: 0 });
      },

      backspaceAtStart(i) {
        const list = [...blocksRef.current];
        const b = list[i];
        // First, a styled block falls back to plain text (keeps its words).
        if (b.type !== 'paragraph') {
          list[i] = { ...b, type: 'paragraph', checked: false };
          commit(list, { key: b.key, caret: 0 });
          return;
        }
        const prev = list[i - 1];
        if (!prev) return;
        if (prev.type === 'divider') {
          list.splice(i - 1, 1);
          commit(list, { key: b.key, caret: 0 });
          return;
        }
        // Merge this block's text onto the end of the previous one, caret at the join.
        const join = prev.text.length;
        list[i - 1] = { ...prev, text: prev.text + b.text };
        list.splice(i, 1);
        commit(list, { key: prev.key, caret: join });
      },

      remove(i) {
        const list = [...blocksRef.current];
        const prev = list[i - 1];
        const next = list[i + 1];
        list.splice(i, 1);
        if (list.length === 0) list.push(newBlock());
        const target = prev || next || list[0];
        commit(list, { key: target.key, caret: 'end' });
      },

      focusSibling(i, dir) {
        const target = blocksRef.current[i + dir];
        if (target) setFocusReq({ key: target.key, caret: dir < 0 ? 'end' : 0 });
      },
    };
  }, [onChange]);

  // Clicking the empty space under the last block continues writing there.
  const focusEnd = () => {
    const list = blocksRef.current;
    const last = list[list.length - 1];
    if (last && last.type === 'paragraph' && last.text === '') {
      setFocusReq({ key: last.key, caret: 0 });
      return;
    }
    if (list.length >= MAX_BLOCKS) return;
    const b = newBlock();
    onChange([...list, b]);
    setFocusReq({ key: b.key, caret: 0 });
  };

  return (
    <div className="editor">
      {blocks.map((block, index) => (
        <Block key={block.key} block={block} index={index} registerRef={registerRef} actions={actions} />
      ))}
      <button type="button" className="editor-tail" onClick={focusEnd} aria-label="Add a block at the end" />
      {blocks.length >= MAX_BLOCKS && <p className="muted small">This page has reached the {MAX_BLOCKS}-block limit.</p>}
    </div>
  );
}
