/**
 * models/Category.js
 *
 * Product category schema.
 *
 * Rules:
 *   - name is unique case-insensitively (enforced via unique index with collation strength 2).
 *   - Categories can be hard-deleted ONLY if no non-archived product references them.
 *     Otherwise, admins should set status to "inactive".
 *   - Inactive categories cannot be assigned to new or updated products.
 */

const mongoose = require('mongoose');

const categorySchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Category name is required'],
      trim: true,
      minlength: [2, 'Category name must be at least 2 characters'],
      maxlength: [60, 'Category name cannot exceed 60 characters'],
    },
    description: {
      type: String,
      trim: true,
      maxlength: [300, 'Description cannot exceed 300 characters'],
    },
    status: {
      type: String,
      enum: {
        values: ['active', 'inactive'],
        message: 'Status must be either active or inactive',
      },
      default: 'active',
    },
  },
  {
    timestamps: true,
  }
);

// Case-insensitive unique index on name (strength: 2 ignores case differences)
categorySchema.index(
  { name: 1 },
  { unique: true, collation: { locale: 'en', strength: 2 } }
);
categorySchema.index({ status: 1 });

module.exports = mongoose.model('Category', categorySchema);

