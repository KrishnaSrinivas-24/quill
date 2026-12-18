// The block types the API accepts (server/src/models/Page.js) and how the slash menu labels them.
export const BLOCK_TYPES = [
  { type: 'paragraph', label: 'Text', hint: 'Plain paragraph', glyph: '¶' },
  { type: 'heading1', label: 'Heading 1', hint: 'Large section heading', glyph: 'H1' },
  { type: 'heading2', label: 'Heading 2', hint: 'Medium section heading', glyph: 'H2' },
  { type: 'todo', label: 'To-do', hint: 'Track a task with a checkbox', glyph: '☐' },
  { type: 'bullet', label: 'Bulleted list', hint: 'Simple bulleted item', glyph: '•' },
  { type: 'divider', label: 'Divider', hint: 'Visually separate sections', glyph: '—' },
];

export const PLACEHOLDERS = {
  paragraph: "Type '/' for commands",
  heading1: 'Heading 1',
  heading2: 'Heading 2',
  todo: 'To-do',
  bullet: 'List item',
};

export const newBlock = (type = 'paragraph', text = '') => ({ key: crypto.randomUUID(), type, text, checked: false });

/** Server blocks get a stable client key; it is the block id when the block came from the API. */
export const fromServer = (blocks) => blocks.map((b) => ({ ...b, key: b.id }));

/** What PATCH /api/pages/:id expects: no client-only fields. */
export const toServer = (blocks) =>
  blocks.map(({ id, type, text, checked }) => ({ ...(id ? { id } : {}), type, text: type === 'divider' ? '' : text, checked }));

/** Types where Enter continues the list with another block of the same type. */
export const CONTINUES_ON_ENTER = new Set(['bullet', 'todo']);
