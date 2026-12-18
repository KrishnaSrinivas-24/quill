// Pure functions over a user's flat page list. No database access, so they are unit-tested directly.
// A page here is a plain object: { id: string, parentId: string | null, trashed: boolean, ...anything }.
// The tree is stored as an adjacency list (each page points at its parent), which keeps moves cheap
// (one field update) at the cost of having to walk the list to find descendants.

/** Map of parentId -> child pages, preserving input order. Roots are under the key null. */
function childrenIndex(pages) {
  const ids = new Set(pages.map((p) => p.id));
  const index = new Map();
  for (const p of pages) {
    // A parent that no longer exists (e.g. permanently deleted) would orphan the page; show it at the top level.
    const key = p.parentId && ids.has(p.parentId) ? p.parentId : null;
    if (!index.has(key)) index.set(key, []);
    index.get(key).push(p);
  }
  return index;
}

/** Nested tree of non-trashed pages. A trashed page hides its whole subtree. */
function buildTree(pages) {
  const index = childrenIndex(pages);
  const attach = (parentKey) =>
    (index.get(parentKey) || [])
      .filter((p) => !p.trashed)
      .map((p) => ({ ...p, children: attach(p.id) }));
  return attach(null);
}

/** Ids of every page below rootId, at any depth. Iterative so deep trees cannot overflow the stack. */
function descendantIds(pages, rootId) {
  const index = childrenIndex(pages);
  const result = [];
  const stack = [rootId];
  while (stack.length) {
    const current = stack.pop();
    for (const child of index.get(current) || []) {
      result.push(child.id);
      stack.push(child.id);
    }
  }
  return result;
}

/** Moving pageId under newParentId is a cycle if the new parent is the page itself or one of its descendants. */
function wouldCreateCycle(pages, pageId, newParentId) {
  if (newParentId === null || newParentId === undefined) return false;
  if (newParentId === pageId) return true;
  return descendantIds(pages, pageId).includes(newParentId);
}

module.exports = { buildTree, descendantIds, wouldCreateCycle };
