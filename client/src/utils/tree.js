// Helpers over the sidebar tree returned by GET /api/pages: [{ id, title, icon, children: [...] }].

export function containsId(nodes, id) {
  return nodes.some((n) => n.id === id || containsId(n.children, id));
}

/** Depth-first flat list with depth, for pickers such as "Move to". */
export function flatten(nodes, depth = 0, out = []) {
  for (const n of nodes) {
    out.push({ id: n.id, title: n.title, icon: n.icon, depth });
    flatten(n.children, depth + 1, out);
  }
  return out;
}

export function findNode(nodes, id) {
  for (const n of nodes) {
    if (n.id === id) return n;
    const hit = findNode(n.children, id);
    if (hit) return hit;
  }
  return null;
}

/** Breadcrumb trail from the top level down to id (inclusive), or [] if not found. */
export function pathTo(nodes, id, trail = []) {
  for (const n of nodes) {
    const next = [...trail, n];
    if (n.id === id) return next;
    const hit = pathTo(n.children, id, next);
    if (hit.length) return hit;
  }
  return [];
}
