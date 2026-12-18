const mongoose = require('mongoose');

const BLOCK_TYPES = ['paragraph', 'heading1', 'heading2', 'todo', 'bullet', 'divider'];
const MAX_BLOCKS = 500;

// Blocks live inside the page document: a page is always read and saved as one unit,
// so one document = one read and one write per autosave.
const blockSchema = new mongoose.Schema({
  type: { type: String, enum: BLOCK_TYPES, required: true },
  text: { type: String, default: '', maxlength: 5000 },
  checked: { type: Boolean, default: false },
});

const pageSchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    parentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Page', default: null },
    title: { type: String, default: 'Untitled', trim: true, maxlength: 200 },
    icon: { type: String, default: '📄', maxlength: 16 },
    blocks: {
      type: [blockSchema],
      validate: { validator: (b) => b.length <= MAX_BLOCKS, message: `A page can have at most ${MAX_BLOCKS} blocks` },
    },
    // Soft delete. trashRoot is the id of the page whose deletion put this page in the trash
    // (itself for the page the user deleted, the ancestor's id for pages trashed along with it).
    // It lets restore bring back exactly what one delete removed.
    trashedAt: { type: Date, default: null },
    trashRoot: { type: mongoose.Schema.Types.ObjectId, default: null },
  },
  { timestamps: true },
);

pageSchema.index({ owner: 1, parentId: 1 });

pageSchema.methods.toPublic = function toPublic() {
  return {
    id: this._id.toString(),
    parentId: this.parentId ? this.parentId.toString() : null,
    title: this.title,
    icon: this.icon,
    blocks: this.blocks.map((b) => ({ id: b._id.toString(), type: b.type, text: b.text, checked: b.checked })),
    trashedAt: this.trashedAt,
    createdAt: this.createdAt,
    updatedAt: this.updatedAt,
  };
};

module.exports = mongoose.model('Page', pageSchema);
module.exports.BLOCK_TYPES = BLOCK_TYPES;
module.exports.MAX_BLOCKS = MAX_BLOCKS;
