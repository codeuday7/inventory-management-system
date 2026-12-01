/**
 * routes/categoryRoutes.js
 *
 * Category routes mounted at /api/v1/categories
 */

const express = require('express');
const router = express.Router();

const {
  getCategories,
  getCategoryById,
  createCategory,
  updateCategory,
  deleteCategory,
} = require('../controllers/categoryController');

const { protect } = require('../middleware/authMiddleware');
const { authorizeRoles } = require('../middleware/roleMiddleware');
const { handleValidationErrors, validateObjectId } = require('../middleware/validationMiddleware');
const { categoryCreateRules, categoryUpdateRules } = require('../validators/productValidator');

router.use(protect);

router.get('/', getCategories);
router.get('/:id', validateObjectId('id'), getCategoryById);

// Admin-only mutations
router.post(
  '/',
  authorizeRoles('admin'),
  categoryCreateRules,
  handleValidationErrors,
  createCategory
);
router.put(
  '/:id',
  authorizeRoles('admin'),
  validateObjectId('id'),
  categoryUpdateRules,
  handleValidationErrors,
  updateCategory
);
router.delete('/:id', authorizeRoles('admin'), validateObjectId('id'), deleteCategory);

module.exports = router;
