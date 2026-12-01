/**
 * middleware/authMiddleware.js
 *
 * Verifies the Bearer JWT on every protected route.
 *
 * Step-by-step verification:
 *   1. Extract token from "Authorization: Bearer <token>".
 *   2. Verify signature and expiry using jwt.verify().
 *   3. Load the user from MongoDB to confirm they still exist and are active.
 *   4. Check passwordChangedAt vs token.iat (both in whole seconds) so tokens
 *      issued before a password change are rejected.
 *   5. Attach user to req.user for downstream middleware and controllers.
 */

const jwt = require('jsonwebtoken');
const User = require('../models/User');
const AppError = require('../utils/AppError');

const DEMO_EMAILS = ['admin@stx-demo.com', 'staff@stx-demo.com'];

const protect = async (req, res, next) => {
  try {
    // 1. Check for Bearer token in Authorization header
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return next(new AppError('Authentication required. Please provide a valid Bearer token.', 401));
    }

    const token = authHeader.split(' ')[1];
    if (!token) {
      return next(new AppError('Authentication required. Token is missing.', 401));
    }

    // 2. Verify token signature and expiration (throws JsonWebTokenError / TokenExpiredError)
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    // 3. Load user from database
    const user = await User.findById(decoded.id);
    if (!user) {
      return next(new AppError('The user belonging to this token no longer exists.', 401));
    }

    // Reject deactivated accounts
    if (!user.isActive) {
      return next(new AppError('Your account has been deactivated. Contact an administrator.', 403));
    }

    // 4. Reject tokens issued before the user's last password change.
    // Both sides are compared in whole seconds (Unix epoch) because JWT iat is in seconds.
    if (user.passwordChangedAt) {
      const changedAtSeconds = Math.floor(user.passwordChangedAt.getTime() / 1000);
      if (decoded.iat < changedAtSeconds) {
        return next(new AppError('Password recently changed. Please log in again.', 401));
      }
    }

    // 5. Attach user to request
    req.user = user;
    next();
  } catch (err) {
    // Pass JWT errors (JsonWebTokenError, TokenExpiredError) to central errorMiddleware
    next(err);
  }
};

/**
 * Protect demo accounts from password, email, role, or deactivation/deletion
 * mutations when DEMO_MODE is enabled (defaults to true).
 */
const protectDemoAccounts = async (req, res, next) => {
  try {
    const isDemoMode = (process.env.DEMO_MODE || 'true').toLowerCase() === 'true';
    if (!isDemoMode) return next();

    const blockedMsg = 'Modifying or deactivating demo accounts is disabled in demo mode.';

    // Case 1: Self-service routes (/auth/me, /auth/change-password)
    if (!req.params.id && req.user) {
      if (!DEMO_EMAILS.includes(req.user.email)) return next();

      if (req.originalUrl.includes('change-password')) {
        return next(new AppError(blockedMsg, 403));
      }

      if (
        req.body.email !== undefined &&
        req.body.email.toLowerCase().trim() !== req.user.email
      ) {
        return next(new AppError(blockedMsg, 403));
      }

      return next();
    }

    // Case 2: Admin user-management routes (/users/:id)
    if (req.params.id) {
      const targetUser = await User.findById(req.params.id).lean();
      if (targetUser) {
        const isTargetDemo = DEMO_EMAILS.includes(targetUser.email);
        const isDemoAdminActor = req.user?.email === 'admin@stx-demo.com';
        const isTargetDemoDomain = /@stx-demo\.com$/i.test(targetUser.email);

        // Demo admin cannot view, edit, or deactivate any non-@stx-demo.com user
        if (isDemoAdminActor && !isTargetDemoDomain) {
          return next(
            new AppError('Demo admin cannot view or modify non-demo user accounts.', 403)
          );
        }

        // Nobody can mutate or deactivate the core demo accounts
        if (isTargetDemo) {
          if (req.method === 'DELETE') {
            return next(new AppError(blockedMsg, 403));
          }
          if (req.method === 'PUT' || req.method === 'PATCH') {
            const emailChanged =
              req.body.email !== undefined &&
              req.body.email.toLowerCase().trim() !== targetUser.email;
            const roleChanged = req.body.role !== undefined && req.body.role !== targetUser.role;
            const deactivated = req.body.isActive === false;
            const passwordProvided = req.body.password !== undefined;

            if (emailChanged || roleChanged || deactivated || passwordProvided) {
              return next(new AppError(blockedMsg, 403));
            }
          }
        }
      }
    }

    next();
  } catch (err) {
    next(err);
  }
};

module.exports = { protect, protectDemoAccounts };
