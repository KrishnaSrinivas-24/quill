const { buildTree, descendantIds, wouldCreateCycle } = require('../src/services/pageTree');

// root ─┬─ a ── a1
//       └─ b
// other (separate root)
const page = (id, parentId = null, trashed = false) => ({ id, parentId, trashed, title: id });
const pages = () => [
  page('root'),
  page('a', 'root'),
  page('a1', 'a'),
  page('b', 'root'),
  page('other'),
];

const shape = (nodes) => nodes.map((n) => ({ id: n.id, children: shape(n.children) }));

describe('buildTree', () => {
  it('nests pages under their parents and keeps roots at the top level', () => {
    expect(shape(buildTree(pages()))).toEqual([
      { id: 'root', children: [{ id: 'a', children: [{ id: 'a1', children: [] }] }, { id: 'b', children: [] }] },
      { id: 'other', children: [] },
    ]);
  });

  it('hides a trashed page and everything under it', () => {
    const list = pages().map((p) => (p.id === 'a' ? { ...p, trashed: true } : p));
    expect(shape(buildTree(list))).toEqual([
      { id: 'root', children: [{ id: 'b', children: [] }] },
      { id: 'other', children: [] },
    ]);
  });

  it('treats a page whose parent is missing as a root instead of dropping it', () => {
    expect(shape(buildTree([page('orphan', 'gone')]))).toEqual([{ id: 'orphan', children: [] }]);
  });
});

describe('descendantIds', () => {
  it('returns every level below the page, excluding the page itself', () => {
    expect(descendantIds(pages(), 'root').sort()).toEqual(['a', 'a1', 'b']);
  });

  it('returns an empty list for a leaf', () => {
    expect(descendantIds(pages(), 'a1')).toEqual([]);
  });
});

describe('wouldCreateCycle', () => {
  it.each([
    ['itself', 'a', 'a'],
    ['its child', 'root', 'a'],
    ['its grandchild', 'root', 'a1'],
  ])('is true when moving a page under %s', (_, pageId, newParentId) => {
    expect(wouldCreateCycle(pages(), pageId, newParentId)).toBe(true);
  });

  it.each([
    ['a sibling', 'a', 'b'],
    ['an unrelated root', 'a', 'other'],
    ['the top level (null)', 'a1', null],
  ])('is false when moving a page under %s', (_, pageId, newParentId) => {
    expect(wouldCreateCycle(pages(), pageId, newParentId)).toBe(false);
  });
});
