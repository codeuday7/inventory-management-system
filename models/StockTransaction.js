/**
 * models/StockTransaction.js
 *
 * Append-only audit log of every stock movement (STOCK_IN, STOCK_OUT, ADJUSTMENT).
 *
 * Immutability rules:
 *   - No update or delete API endpoints exist.
 *   - Mongoose hooks block save() on existing documents and block all
 *     updateOne, updateMany, findOneAndUpdate, findOneAndDelete, deleteOne,
 *     and deleteMany operations.
 *   - productName and productSku are snapshotted at transaction time so
 *     historical records remain readable even if a product is later renamed.
 */

const mongoose = require('mongoose');

const roundToTwoDecimals = (val) => {
  if (val === undefined || val === null) return val;
  return Math.round(Number(val) * 100) / 100;
};

const stockTransactionSchema = new mongoose.Schema(
  {
    product: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product',
      required: [true, 'Product reference is required'],
    },
    productName: {
      type: String,
      required: [true, 'Product name snapshot is required'],
      trim: true,
    },
    productSku: {
      type: String,
      required: [true, 'Product SKU snapshot is required'],
      trim: true,
    },
    type: {
      type: String,
      enum: {
        values: ['STOCK_IN', 'STOCK_OUT', 'ADJUSTMENT'],
        message: 'Transaction type must be STOCK_IN, STOCK_OUT, or ADJUSTMENT',
      },
      required: [true, 'Transaction type is required'],
    },
    quantity: {
      type: Number,
      required: [true, 'Quantity is required'],
      min: [1, 'Transaction quantity must be at least 1'],
      validate: {
        validator: Number.isInteger,
        message: 'Quantity must be an integer',
      },
    },
    previousStock: {
      type: Number,
      required: [true, 'previousStock is required'],
      min: [0, 'previousStock cannot be negative'],
    },
    newStock: {
      type: Number,
      required: [true, 'newStock is required'],
      min: [0, 'newStock cannot be negative'],
    },
    unitCost: {
      type: Number,
      min: [0, 'unitCost cannot be negative'],
      set: roundToTwoDecimals,
    },
    unitSellingPrice: {
      type: Number,
      min: [0, 'unitSellingPrice cannot be negative'],
      set: roundToTwoDecimals,
    },
    totalValue: {
      type: Number,
      min: [0, 'totalValue cannot be negative'],
      set: roundToTwoDecimals,
    },
    reason: {
      type: String,
      trim: true,
      maxlength: [300, 'Reason cannot exceed 300 characters'],
      validate: {
        validator: function (val) {
          if (this.type === 'STOCK_OUT' || this.type === 'ADJUSTMENT') {
            return typeof val === 'string' && val.trim().length > 0;
          }
          return true;
        },
        message: 'Reason is required for STOCK_OUT and ADJUSTMENT transactions',
      },
    },
    reference: {
      type: String,
      trim: true,
      maxlength: [100, 'Reference cannot exceed 100 characters'],
    },
    supplier: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Supplier',
    },
    performedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'performedBy user is required'],
    },
  },
  {
    // Append-only: createdAt only, no updatedAt
    timestamps: { createdAt: true, updatedAt: false },
  }
);

// ---------------------------------------------------------------------------
// Indexes required by Section 7
// ---------------------------------------------------------------------------
stockTransactionSchema.index({ product: 1, createdAt: -1 });
stockTransactionSchema.index({ createdAt: -1 });
stockTransactionSchema.index({ type: 1, createdAt: -1 });
stockTransactionSchema.index({ performedBy: 1, createdAt: -1 });
stockTransactionSchema.index({ supplier: 1 });

// ---------------------------------------------------------------------------
// Immutability Hooks — block all updates and deletes
// ---------------------------------------------------------------------------
stockTransactionSchema.pre('save', function (next) {
  if (!this.isNew) {
    return next(new Error('StockTransaction records are immutable and cannot be modified.'));
  }
  next();
});

const blockMutation = function (next) {
  next(new Error('StockTransaction records are immutable and cannot be updated or deleted.'));
};

const IMMUTABLE_OPERATIONS = [
  'updateOne',
  'updateMany',
  'findOneAndUpdate',
  'findOneAndDelete',
  'deleteOne',
  'deleteMany',
];

IMMUTABLE_OPERATIONS.forEach((op) => {
  stockTransactionSchema.pre(op, blockMutation);
});

module.exports = mongoose.model('StockTransaction', stockTransactionSchema);

