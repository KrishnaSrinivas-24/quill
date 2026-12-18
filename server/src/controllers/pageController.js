const pages = require('../services/pageService');

module.exports = {
  tree: async (req, res) => res.json({ tree: await pages.getTree(req.user.id) }),
  create: async (req, res) => res.status(201).json({ page: await pages.createPage(req.user.id, req.body) }),
  get: async (req, res) => res.json({ page: await pages.getPage(req.user.id, req.params.id) }),
  update: async (req, res) => res.json({ page: await pages.updatePage(req.user.id, req.params.id, req.body) }),
  move: async (req, res) => res.json({ page: await pages.movePage(req.user.id, req.params.id, req.body.parentId) }),
  trash: async (req, res) => {
    await pages.trashPage(req.user.id, req.params.id);
    res.status(204).end();
  },
  listTrash: async (req, res) => res.json({ pages: await pages.listTrash(req.user.id) }),
  restore: async (req, res) => res.json({ page: await pages.restorePage(req.user.id, req.params.id) }),
  destroy: async (req, res) => {
    await pages.deletePermanently(req.user.id, req.params.id);
    res.status(204).end();
  },
  search: async (req, res) => res.json({ results: await pages.search(req.user.id, req.query.q) }),
};
