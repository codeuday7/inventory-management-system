/**
 * routes/productRoutes.js
 *
 * Product routes mounted at /api/v1/products
 */

const express = require('express');
const router = express.Router();

const {
  getProducts,
  getProductById,
  createProduct,
  updateProduct,
  archiveProduct,
  restoreProduct,
} = require('../controllers/productController');

const { protect } = require('../middleware/authMiddleware');
const { authorizeRoles } = require('../middleware/roleMiddleware');
const { handleValidationErrors, validateObjectId } = require('../middleware/validationMiddleware');
const { productCreateRules, productUpdateRules } = require('../validators/productValidator');

router.use(protect);

router.get('/', getProducts);
router.get('/:id', validateObjectId('id'), getProductById);

// Admin-only mutations
router.post(
  '/',
  authorizeRoles('admin'),
  productCreateRules,
  handleValidationErrors,
  createProduct
);
router.put(
  '/:id',
  authorizeRoles('admin'),
  validateObjectId('id'),
  productUpdateRules,
  handleValidationErrors,
  updateProduct
);
router.delete('/:id', authorizeRoles('admin'), validateObjectId('id'), archiveProduct);
router.patch('/:id/restore', authorizeRoles('admin'), validateObjectId('id'), restoreProduct);

module.exports = router;
