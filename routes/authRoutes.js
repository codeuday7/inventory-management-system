/**
 * routes/authRoutes.js
 *
 * Authentication & profile routes mounted at /api/v1/auth
 * Note: authLimiter is applied to this entire router in app.js.
 */

const express = require('express');
const router = express.Router();

const {
  register,
  login,
  getMe,
  updateMe,
  changePassword,
  logout,
} = require('../controllers/authController');

const { protect, protectDemoAccounts } = require('../middleware/authMiddleware');
const { handleValidationErrors } = require('../middleware/validationMiddleware');
const {
  registerRules,
  loginRules,
  updateProfileRules,
  changePasswordRules,
} = require('../validators/authValidator');

// Public routes
router.post('/register', registerRules, handleValidationErrors, register);
router.post('/login', loginRules, handleValidationErrors, login);

// Protected routes (any authenticated user)
router.get('/me', protect, getMe);
router.put('/me', protect, protectDemoAccounts, updateProfileRules, handleValidationErrors, updateMe);
router.put('/change-password', protect, protectDemoAccounts, changePasswordRules, handleValidationErrors, changePassword);
router.post('/logout', protect, logout);

module.exports = router;
