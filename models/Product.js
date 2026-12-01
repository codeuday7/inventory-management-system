/**
 * models/Product.js
 *
 * Product schema.
 *
 * Important business rules:
 *   - currentStock starts at 0 and is modified ONLY by services/stockService.js.
 *     Product create and update endpoints never accept currentStock.
 *   - Prices are non-negative Numbers rounded to 2 decimal places.
 *   - Quantities (currentStock, minStockThreshold) are non-negative integers.
 *   - Products are never hard-deleted; DELETE sets status = "archived".
 */

const mongoose = require('mongoose');

const roundToTwoDecimals = (val) => {
  if (val === undefined || val === null) return val;
  return Math.round(Number(val) * 100) / 100;
};

const productSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Product name is required'],
      trim: true,
      minlength: [2, 'Product name must be at least 2 characters'],
      maxlength: [120, 'Product name cannot exceed 120 characters'],
    },
    sku: {
      type: String,
      required: [true, 'SKU is required'],
      unique: true,
      trim: true,
      uppercase: true,
      minlength: [3, 'SKU must be at least 3 characters'],
      maxlength: [40, 'SKU cannot exceed 40 characters'],
      match: [/^[A-Z0-9-]+$/, 'SKU may contain only letters, digits, and hyphens'],
    },
    description: {
      type: String,
      trim: true,
      maxlength: [1000, 'Description cannot exceed 1000 characters'],
    },
    category: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Category',
      required: [true, 'Category is required'],
    },
    supplier: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Supplier',
    },
    purchasePrice: {
      type: Number,
      required: [true, 'Purchase price is required'],
      min: [0, 'Purchase price cannot be negative'],
      set: roundToTwoDecimals,
    },
    sellingPrice: {
      type: Number,
      required: [true, 'Selling price is required'],
      min: [0, 'Selling price cannot be negative'],
      set: roundToTwoDecimals,
    },
    currentStock: {
      type: Number,
      default: 0,
      min: [0, 'Stock cannot be negative'],
      validate: {
        validator: Number.isInteger,
        message: 'currentStock must be an integer',
      },
    },
    minStockThreshold: {
      type: Number,
      default: 5,
      min: [0, 'Minimum stock threshold cannot be negative'],
      validate: {
        validator: Number.isInteger,
        message: 'minStockThreshold must be an integer',
      },
    },
    unit: {
      type: String,
      enum: {
        values: ['pcs', 'kg', 'g', 'litre', 'ml', 'box', 'pack', 'dozen', 'meter'],
        message: 'Invalid unit of measurement',
      },
      default: 'pcs',
    },
    status: {
      type: String,
      enum: {
        values: ['active', 'archived'],
        message: 'Status must be either active or archived',
      },
      default: 'active',
    },
  },
  {
    timestamps: true,
  }
);

// Indexes required by Section 7 (unique: true on sku already creates the unique sku index)
productSchema.index({ category: 1 });
productSchema.index({ supplier: 1 });
productSchema.index({ status: 1 });
productSchema.index({ currentStock: 1 });
productSchema.index({ createdAt: -1 });
productSchema.index({ name: 1 });
productSchema.index({ status: 1, category: 1 });

module.exports = mongoose.model('Product', productSchema);

