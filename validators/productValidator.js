/**
 * validators/productValidator.js
 *
 * express-validator rule arrays for Products, Categories, and Suppliers.
 */

const { body } = require('express-validator');

const ALLOWED_UNITS = ['pcs', 'kg', 'g', 'litre', 'ml', 'box', 'pack', 'dozen', 'meter'];

// ============================================================
// Product Validators
// ============================================================

const productCreateRules = [
  body('currentStock')
    .not()
    .exists()
    .withMessage('currentStock cannot be set during product creation. Use Stock In instead.'),
  body('name')
    .trim()
    .notEmpty()
    .withMessage('Product name is required')
    .isLength({ min: 2, max: 120 })
    .withMessage('Product name must be between 2 and 120 characters'),
  body('sku')
    .trim()
    .notEmpty()
    .withMessage('SKU is required')
    .isLength({ min: 3, max: 40 })
    .withMessage('SKU must be between 3 and 40 characters')
    .matches(/^[a-zA-Z0-9-]+$/)
    .withMessage('SKU may contain only letters, digits, and hyphens')
    .toUpperCase(),
  body('description')
    .optional()
    .trim()
    .isLength({ max: 1000 })
    .withMessage('Description cannot exceed 1000 characters'),
  body('category')
    .notEmpty()
    .withMessage('Category is required')
    .isMongoId()
    .withMessage('Category must be a valid ID'),
  body('supplier')
    .optional({ nullable: true })
    .custom((val) => {
      if (val === null || val === '') return true;
      if (!/^[a-fA-F0-9]{24}$/.test(String(val))) {
        throw new Error('Supplier must be a valid ID');
      }
      return true;
    }),
  body('purchasePrice')
    .notEmpty()
    .withMessage('Purchase price is required')
    .isFloat({ min: 0 })
    .withMessage('Purchase price must be a number >= 0'),
  body('sellingPrice')
    .notEmpty()
    .withMessage('Selling price is required')
    .isFloat({ min: 0 })
    .withMessage('Selling price must be a number >= 0'),
  body('minStockThreshold')
    .optional()
    .isInt({ min: 0 })
    .withMessage('Minimum stock threshold must be a non-negative integer'),
  body('unit')
    .optional()
    .isIn(ALLOWED_UNITS)
    .withMessage(`Unit must be one of: ${ALLOWED_UNITS.join(', ')}`),
];

const productUpdateRules = [
  body('currentStock')
    .not()
    .exists()
    .withMessage('currentStock cannot be modified through product update. Use Stock operations instead.'),
  body('name')
    .optional()
    .trim()
    .isLength({ min: 2, max: 120 })
    .withMessage('Product name must be between 2 and 120 characters'),
  body('sku')
    .optional()
    .trim()
    .isLength({ min: 3, max: 40 })
    .withMessage('SKU must be between 3 and 40 characters')
    .matches(/^[a-zA-Z0-9-]+$/)
    .withMessage('SKU may contain only letters, digits, and hyphens')
    .toUpperCase(),
  body('description')
    .optional()
    .trim()
    .isLength({ max: 1000 })
    .withMessage('Description cannot exceed 1000 characters'),
  body('category')
    .optional()
    .isMongoId()
    .withMessage('Category must be a valid ID'),
  body('supplier')
    .optional({ nullable: true })
    .custom((val) => {
      if (val === null || val === '') return true;
      if (!/^[a-fA-F0-9]{24}$/.test(String(val))) {
        throw new Error('Supplier must be a valid ID');
      }
      return true;
    }),
  body('purchasePrice')
    .optional()
    .isFloat({ min: 0 })
    .withMessage('Purchase price must be a number >= 0'),
  body('sellingPrice')
    .optional()
    .isFloat({ min: 0 })
    .withMessage('Selling price must be a number >= 0'),
  body('minStockThreshold')
    .optional()
    .isInt({ min: 0 })
    .withMessage('Minimum stock threshold must be a non-negative integer'),
  body('unit')
    .optional()
    .isIn(ALLOWED_UNITS)
    .withMessage(`Unit must be one of: ${ALLOWED_UNITS.join(', ')}`),
];

// ============================================================
// Category Validators
// ============================================================

const categoryCreateRules = [
  body('name')
    .trim()
    .notEmpty()
    .withMessage('Category name is required')
    .isLength({ min: 2, max: 60 })
    .withMessage('Category name must be between 2 and 60 characters'),
  body('description')
    .optional()
    .trim()
    .isLength({ max: 300 })
    .withMessage('Description cannot exceed 300 characters'),
  body('status')
    .optional()
    .isIn(['active', 'inactive'])
    .withMessage('Status must be either active or inactive'),
];

const categoryUpdateRules = [
  body('name')
    .optional()
    .trim()
    .isLength({ min: 2, max: 60 })
    .withMessage('Category name must be between 2 and 60 characters'),
  body('description')
    .optional()
    .trim()
    .isLength({ max: 300 })
    .withMessage('Description cannot exceed 300 characters'),
  body('status')
    .optional()
    .isIn(['active', 'inactive'])
    .withMessage('Status must be either active or inactive'),
];

// ============================================================
// Supplier Validators
// ============================================================

const supplierEmailRequiredRule = () =>
  body('email')
    .trim()
    .notEmpty()
    .withMessage('Email is required')
    .isEmail()
    .withMessage('Please provide a valid email address')
    .normalizeEmail({ gmail_remove_dots: false });

const supplierEmailOptionalRule = () =>
  body('email')
    .optional()
    .trim()
    .notEmpty()
    .withMessage('Email cannot be empty')
    .isEmail()
    .withMessage('Please provide a valid email address')
    .normalizeEmail({ gmail_remove_dots: false });

const validatePhoneDigits = (val) => {
  if (!/^[+\d\s-]+$/.test(val)) {
    throw new Error('Phone may only contain digits, +, spaces, and hyphens');
  }
  const digits = val.replace(/\D/g, '');
  if (digits.length < 7 || digits.length > 15) {
    throw new Error('Phone number must contain between 7 and 15 digits');
  }
  return true;
};

const supplierPhoneRequiredRule = () =>
  body('phone')
    .trim()
    .notEmpty()
    .withMessage('Phone number is required')
    .custom(validatePhoneDigits);

const supplierPhoneOptionalRule = () =>
  body('phone')
    .optional()
    .trim()
    .notEmpty()
    .withMessage('Phone number cannot be empty')
    .custom(validatePhoneDigits);

const supplierCreateRules = [
  body('name')
    .trim()
    .notEmpty()
    .withMessage('Supplier name is required')
    .isLength({ min: 2, max: 100 })
    .withMessage('Supplier name must be between 2 and 100 characters'),
  body('contactPerson')
    .optional()
    .trim()
    .isLength({ max: 60 })
    .withMessage('Contact person name cannot exceed 60 characters'),
  supplierEmailRequiredRule(),
  supplierPhoneRequiredRule(),
  body('status')
    .optional()
    .isIn(['active', 'inactive'])
    .withMessage('Status must be either active or inactive'),
];

const supplierUpdateRules = [
  body('name')
    .optional()
    .trim()
    .isLength({ min: 2, max: 100 })
    .withMessage('Supplier name must be between 2 and 100 characters'),
  body('contactPerson')
    .optional()
    .trim()
    .isLength({ max: 60 })
    .withMessage('Contact person name cannot exceed 60 characters'),
  supplierEmailOptionalRule(),
  supplierPhoneOptionalRule(),
  body('status')
    .optional()
    .isIn(['active', 'inactive'])
    .withMessage('Status must be either active or inactive'),
];

module.exports = {
  productCreateRules,
  productUpdateRules,
  categoryCreateRules,
  categoryUpdateRules,
  supplierCreateRules,
  supplierUpdateRules,
};

