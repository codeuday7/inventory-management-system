/**
 * routes/userRoutes.js
 *
 * Admin-only user management routes mounted at /api/v1/users
 */

const express = require('express');
const router = express.Router();

const {
  getUsers,
  getUserById,
  createUser,
  updateUser,
  deleteUser,
} = require('../controllers/userController');

const { protect, protectDemoAccounts } = require('../middleware/authMiddleware');
const { authorizeRoles } = require('../middleware/roleMiddleware');
const { handleValidationErrors, validateObjectId } = require('../middleware/validationMiddleware');
const { createUserRules, updateUserRules } = require('../validators/authValidator');

// Every route in this router requires authentication AND admin role
router.use(protect, authorizeRoles('admin'));

router.get('/', getUsers);
router.get('/:id', validateObjectId('id'), protectDemoAccounts, getUserById);
router.post('/', createUserRules, handleValidationErrors, createUser);
router.put('/:id', validateObjectId('id'), protectDemoAccounts, updateUserRules, handleValidationErrors, updateUser);
router.delete('/:id', validateObjectId('id'), protectDemoAccounts, deleteUser);

module.exports = router;
