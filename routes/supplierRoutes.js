/**
 * routes/supplierRoutes.js
 *
 * Supplier routes mounted at /api/v1/suppliers
 */

const express = require('express');
const router = express.Router();

const {
  getSuppliers,
  getSupplierById,
  createSupplier,
  updateSupplier,
  deleteSupplier,
} = require('../controllers/supplierController');

const { protect } = require('../middleware/authMiddleware');
const { authorizeRoles } = require('../middleware/roleMiddleware');
const { handleValidationErrors, validateObjectId } = require('../middleware/validationMiddleware');
const { supplierCreateRules, supplierUpdateRules } = require('../validators/productValidator');

router.use(protect);

router.get('/', getSuppliers);
router.get('/:id', validateObjectId('id'), getSupplierById);

// Admin-only mutations
router.post(
  '/',
  authorizeRoles('admin'),
  supplierCreateRules,
  handleValidationErrors,
  createSupplier
);
router.put(
  '/:id',
  authorizeRoles('admin'),
  validateObjectId('id'),
  supplierUpdateRules,
  handleValidationErrors,
  updateSupplier
);
router.delete('/:id', authorizeRoles('admin'), validateObjectId('id'), deleteSupplier);

module.exports = router;
