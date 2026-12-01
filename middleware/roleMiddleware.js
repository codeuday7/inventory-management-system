/**
 * middleware/roleMiddleware.js
 *
 * Role-based access control (RBAC) middleware factory.
 *
 * Must be used AFTER authMiddleware.protect so req.user is populated.
 *
 * Usage:
 *   router.post('/products', protect, authorizeRoles('admin'), createProduct);
 */

const AppError = require('../utils/AppError');

/**
 * Restrict route access to users whose role is in the allowed list.
 *
 * @param {...string} roles - Allowed roles (e.g. 'admin', 'staff')
 */
const authorizeRoles = (...roles) => (req, res, next) => {
  if (!req.user || !roles.includes(req.user.role)) {
    return next(new AppError('Access denied. You do not have permission to perform this action.', 403));
  }
  next();
};

module.exports = { authorizeRoles };
