const Page = require('../models/Page');
const { AppError, notFound } = require('../utils/AppError');
const { buildTree, descendantIds, wouldCreateCycle } = require('./pageTree');

// Every query below is scoped by owner. A page that exists but belongs to someone else is
// reported as "not found" so the API never confirms another user's ids.

async function loadOwnerPages(ownerId) {
  const docs = await Page.find({ owner: ownerId }).select('title icon parentId trashedAt trashRoot').sort({ createdAt: 1 }).lean();
  return docs.map((d) => ({
    id: d._id.toString(),
    parentId: d.parentId ? d.parentId.toString() : null,
    trashed: Boolean(d.trashedAt),
    trashRoot: d.trashRoot ? d.trashRoot.toString() : null,
    title: d.title,
    icon: d.icon,
  }));
}

async function findLivePage(ownerId, id) {
  const page = await Page.findOne({ _id: id, owner: ownerId, trashedAt: null });
  if (!page) throw notFound('Page');
  return page;
}

async function getTree(ownerId) {
  const stripTrashFields = ({ id, parentId, title, icon, children }) => ({
    id, parentId, title, icon, children: children.map(stripTrashFields),
  });
  return buildTree(await loadOwnerPages(ownerId)).map(stripTrashFields);
}

async function createPage(ownerId, { title, icon, parentId = null }) {
  if (parentId) await findLivePage(ownerId, parentId);
  const page = await Page.create({ owner: ownerId, parentId, title, icon });
  return page.toPublic();
}

async function getPage(ownerId, id) {
  return (await findLivePage(ownerId, id)).toPublic();
}

async function updatePage(ownerId, id, { title, icon, blocks }) {
  const page = await findLivePage(ownerId, id);
  if (title !== undefined) page.title = title || 'Untitled';
  if (icon !== undefined) page.icon = icon;
  if (blocks !== undefined) {
    page.blocks = blocks.map(({ id: blockId, ...rest }) => (blockId ? { _id: blockId, ...rest } : rest));
  }
  await page.save();
  return page.toPublic();
}

async function movePage(ownerId, id, newParentId) {
  const page = await findLivePage(ownerId, id);
  if (newParentId) {
    await findLivePage(ownerId, newParentId);
    const pages = await loadOwnerPages(ownerId);
    if (wouldCreateCycle(pages, id, newParentId)) {
      throw new AppError(409, 'INVALID_MOVE', 'A page cannot be moved inside itself or one of its sub-pages');
    }
  }
  page.parentId = newParentId;
  await page.save();
  return page.toPublic();
}

async function trashPage(ownerId, id) {
  const page = await findLivePage(ownerId, id);
  const pages = await loadOwnerPages(ownerId);
  const byId = new Map(pages.map((p) => [p.id, p]));
  // Only pages that are still live go into this trash entry; ones trashed earlier keep their own entry.
  const liveDescendants = descendantIds(pages, id).filter((d) => !byId.get(d).trashed);
  await Page.updateMany(
    { owner: ownerId, _id: { $in: [page._id, ...liveDescendants] } },
    { $set: { trashedAt: new Date(), trashRoot: page._id } },
  );
}

async function listTrash(ownerId) {
  // An entry is a page the user deleted directly; pages trashed along with it are restored with it.
  const docs = await Page.find({ owner: ownerId, trashedAt: { $ne: null }, $expr: { $eq: ['$trashRoot', '$_id'] } })
    .select('title icon trashedAt')
    .sort({ trashedAt: -1 });
  return docs.map((d) => ({ id: d._id.toString(), title: d.title, icon: d.icon, trashedAt: d.trashedAt }));
}

async function findTrashEntry(ownerId, id) {
  const page = await Page.findOne({ _id: id, owner: ownerId });
  if (!page) throw notFound('Page');
  if (!page.trashedAt) throw new AppError(409, 'NOT_IN_TRASH', 'This page is not in the trash');
  if (!page.trashRoot || !page.trashRoot.equals(page._id)) {
    throw new AppError(409, 'NOT_A_TRASH_ENTRY', 'This page was trashed with a parent page; restore or delete that page instead');
  }
  return page;
}

async function restorePage(ownerId, id) {
  const page = await findTrashEntry(ownerId, id);
  await Page.updateMany({ owner: ownerId, trashRoot: page._id }, { $set: { trashedAt: null, trashRoot: null } });
  // If the old parent is gone or still in the trash, the restored page would be invisible; put it at the top level.
  if (page.parentId && !(await Page.exists({ _id: page.parentId, owner: ownerId, trashedAt: null }))) {
    await Page.updateOne({ _id: page._id }, { $set: { parentId: null } });
  }
  return (await Page.findById(page._id)).toPublic();
}

async function deletePermanently(ownerId, id) {
  const page = await findTrashEntry(ownerId, id);
  const pages = await loadOwnerPages(ownerId);
  // Everything below the page goes, including sub-pages that were trashed separately: their parent no longer exists.
  await Page.deleteMany({ owner: ownerId, _id: { $in: [page._id, ...descendantIds(pages, id)] } });
}

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const SNIPPET_LENGTH = 120;

async function search(ownerId, q) {
  const pattern = new RegExp(escapeRegex(q), 'i');
  const docs = await Page.find({
    owner: ownerId,
    trashedAt: null,
    $or: [{ title: pattern }, { 'blocks.text': pattern }],
  })
    .select('title icon blocks.text')
    .sort({ updatedAt: -1 })
    .limit(20);
  return docs.map((d) => {
    const hit = d.blocks.find((b) => pattern.test(b.text));
    return { id: d._id.toString(), title: d.title, icon: d.icon, snippet: hit ? hit.text.slice(0, SNIPPET_LENGTH) : '' };
  });
}

module.exports = {
  getTree, createPage, getPage, updatePage, movePage, trashPage, listTrash, restorePage, deletePermanently, search,
};
