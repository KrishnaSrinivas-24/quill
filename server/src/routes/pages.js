const { Router } = require('express');
const c = require('../controllers/pageController');
const { asyncHandler: h } = require('../utils/asyncHandler');
const { requireAuth } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { validateId } = require('../middleware/validateId');
const { createPageSchema, updatePageSchema, movePageSchema, searchQuerySchema } = require('../validators/page');

const router = Router();
router.use(requireAuth);

// Fixed paths first, so "search" and "trash" are never read as an :id.
router.get('/', h(c.tree));
router.post('/', validate({ body: createPageSchema }), h(c.create));
router.get('/search', validate({ query: searchQuerySchema }), h(c.search));
router.get('/trash', h(c.listTrash));

router.get('/:id', validateId(), h(c.get));
router.patch('/:id', validateId(), validate({ body: updatePageSchema }), h(c.update));
router.patch('/:id/move', validateId(), validate({ body: movePageSchema }), h(c.move));
router.delete('/:id', validateId(), h(c.trash));
router.post('/:id/restore', validateId(), h(c.restore));
router.delete('/:id/permanent', validateId(), h(c.destroy));

module.exports = router;
