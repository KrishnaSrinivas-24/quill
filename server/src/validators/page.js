const { z } = require('zod');
const { BLOCK_TYPES, MAX_BLOCKS } = require('../models/Page');

const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Must be a valid id');

const block = z.object({
  // Existing blocks keep their id so the client's list keys stay stable across saves; new ones get one from Mongo.
  id: objectId.optional(),
  type: z.enum(BLOCK_TYPES),
  text: z.string().max(5000).default(''),
  checked: z.boolean().default(false),
});

const title = z.string().trim().max(200);
const icon = z.string().trim().min(1).max(16);

// .strict() is deliberately NOT used: unknown fields (e.g. owner) are stripped, never applied.
const createPageSchema = z.object({
  title: title.optional(),
  icon: icon.optional(),
  parentId: objectId.nullable().optional(),
});

const updatePageSchema = z
  .object({
    title: title.optional(),
    icon: icon.optional(),
    blocks: z.array(block).max(MAX_BLOCKS, `A page can have at most ${MAX_BLOCKS} blocks`).optional(),
  })
  .refine((v) => Object.keys(v).length > 0, 'Provide at least one of title, icon or blocks');

const movePageSchema = z.object({ parentId: objectId.nullable() });

const searchQuerySchema = z.object({ q: z.string().trim().min(1, 'Search query is required').max(100) });

module.exports = { createPageSchema, updatePageSchema, movePageSchema, searchQuerySchema };
