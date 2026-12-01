/**
 * routes/stockRoutes.js
 *
 * Stock operation routes mounted at /api/v1/stock
 */

const express = require('express');
const router = express.Router();

const { stockIn, stockOut, adjustStock } = require('../controllers/stockController');
const { protect } = require('../middleware/authMiddleware');
const { authorizeRoles } = require('../middleware/roleMiddleware');
const { handleValidationErrors } = require('../middleware/validationMiddleware');
const { stockInRules, stockOutRules, stockAdjustRules } = require('../validators/stockValidator');

router.use(protect);

// Admin and Staff can perform Stock In and Stock Out
router.post(
  '/in',
  authorizeRoles('admin', 'staff'),
  stockInRules,
  handleValidationErrors,
  stockIn
);

router.post(
  '/out',
  authorizeRoles('admin', 'staff'),
  stockOutRules,
  handleValidationErrors,
  stockOut
);

// Only Admin can perform Stock Adjustment
router.post(
  '/adjust',
  authorizeRoles('admin'),
  stockAdjustRules,
  handleValidationErrors,
  adjustStock
);

module.exports = router;
