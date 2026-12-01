/**
 * validators/stockValidator.js
 *
 * express-validator rule arrays for Stock In, Stock Out, and Stock Adjustment.
 */

const { body } = require('express-validator');

const stockInRules = [
  body('productId')
    .notEmpty()
    .withMessage('productId is required')
    .isMongoId()
    .withMessage('productId must be a valid ID'),
  body('quantity')
    .notEmpty()
    .withMessage('quantity is required')
    .isInt({ min: 1 })
    .withMessage('quantity must be an integer >= 1')
    .toInt(),
  body('supplierId')
    .optional({ nullable: true })
    .custom((val) => {
      if (val === null || val === '') return true;
      if (!/^[a-fA-F0-9]{24}$/.test(String(val))) {
        throw new Error('supplierId must be a valid ID');
      }
      return true;
    }),
  body('unitCost')
    .optional()
    .isFloat({ min: 0 })
    .withMessage('unitCost must be a number >= 0'),
  body('reference')
    .optional()
    .trim()
    .isLength({ max: 100 })
    .withMessage('reference cannot exceed 100 characters'),
  body('reason')
    .optional()
    .trim()
    .isLength({ max: 300 })
    .withMessage('reason cannot exceed 300 characters'),
];

const stockOutRules = [
  body('productId')
    .notEmpty()
    .withMessage('productId is required')
    .isMongoId()
    .withMessage('productId must be a valid ID'),
  body('quantity')
    .notEmpty()
    .withMessage('quantity is required')
    .isInt({ min: 1 })
    .withMessage('quantity must be an integer >= 1')
    .toInt(),
  body('reason')
    .trim()
    .notEmpty()
    .withMessage('reason is required for Stock Out')
    .isLength({ max: 300 })
    .withMessage('reason cannot exceed 300 characters'),
  body('unitSellingPrice')
    .optional({ nullable: true })
    .custom((val) => {
      if (val === null || val === '') return true;
      const num = Number(val);
      if (Number.isNaN(num) || num < 0) {
        throw new Error('unitSellingPrice must be a number >= 0');
      }
      return true;
    }),
  body('reference')
    .optional()
    .trim()
    .isLength({ max: 100 })
    .withMessage('reference cannot exceed 100 characters'),
];

const stockAdjustRules = [
  body('productId')
    .notEmpty()
    .withMessage('productId is required')
    .isMongoId()
    .withMessage('productId must be a valid ID'),
  body('newQuantity')
    .notEmpty()
    .withMessage('newQuantity is required')
    .isInt({ min: 0 })
    .withMessage('newQuantity must be an integer >= 0')
    .toInt(),
  body('reason')
    .trim()
    .notEmpty()
    .withMessage('reason is required for Stock Adjustment')
    .isLength({ max: 300 })
    .withMessage('reason cannot exceed 300 characters'),
];

module.exports = {
  stockInRules,
  stockOutRules,
  stockAdjustRules,
};

