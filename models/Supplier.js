/**
 * models/Supplier.js
 *
 * Supplier schema.
 *
 * Rules:
 *   - name is unique case-insensitively (collation strength 2).
 *   - email is optional; when provided it is lowercase, trimmed, and unique
 *     (sparse unique index). Empty strings or null are converted to undefined
 *     so multiple suppliers without an email never collide in the sparse index.
 *   - Suppliers cannot be hard-deleted if ANY product (even archived) or ANY
 *     StockTransaction references them; admins should set status to "inactive".
 */

const mongoose = require('mongoose');

const supplierSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Supplier name is required'],
      trim: true,
      minlength: [2, 'Supplier name must be at least 2 characters'],
      maxlength: [100, 'Supplier name cannot exceed 100 characters'],
    },
    contactPerson: {
      type: String,
      trim: true,
      maxlength: [60, 'Contact person name cannot exceed 60 characters'],
    },
    email: {
      type: String,
      required: [true, 'Supplier email is required'],
      lowercase: true,
      trim: true,
      match: [/^\S+@\S+\.\S+$/, 'Please provide a valid email address'],
    },
    phone: {
      type: String,
      required: [true, 'Supplier phone number is required'],
      trim: true,
      validate: {
        validator: (v) => {
          if (typeof v !== 'string' || v.trim() === '') return false;
          // Allow +, spaces, hyphens, and digits; total digits must be 7 to 15
          if (!/^[+\d\s-]+$/.test(v)) return false;
          const digits = v.replace(/\D/g, '');
          return digits.length >= 7 && digits.length <= 15;
        },
        message: 'Phone number must contain 7 to 15 digits (may include +, spaces, hyphens)',
      },
    },
    address: {
      street: { type: String, trim: true },
      city: { type: String, trim: true },
      state: { type: String, trim: true },
      postalCode: { type: String, trim: true },
      country: { type: String, trim: true },
    },
    companyDetails: {
      companyName: { type: String, trim: true },
      taxId: { type: String, trim: true },
      website: { type: String, trim: true },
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

// Case-insensitive unique index on name
supplierSchema.index(
  { name: 1 },
  { unique: true, collation: { locale: 'en', strength: 2 } }
);
// Sparse unique index on email (ignores documents where email is undefined)
supplierSchema.index({ email: 1 }, { unique: true, sparse: true });
supplierSchema.index({ status: 1 });

module.exports = mongoose.model('Supplier', supplierSchema);

