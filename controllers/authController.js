/**
 * controllers/authController.js
 *
 * Handles authentication and current-user profile endpoints:
 *   - POST /api/v1/auth/register        (public, always creates role "staff")
 *   - POST /api/v1/auth/login           (public)
 *   - GET  /api/v1/auth/me              (authenticated)
 *   - PUT  /api/v1/auth/me              (authenticated)
 *   - PUT  /api/v1/auth/change-password (authenticated)
 *   - POST /api/v1/auth/logout          (authenticated, stateless)
 */

const User = require('../models/User');
const AppError = require('../utils/AppError');
const generateToken = require('../utils/generateToken');
const { sendSuccess } = require('../utils/apiResponse');
const logger = require('../utils/logger');

/**
 * POST /api/v1/auth/register
 * Public registration. Always assigns role "staff" — any role in req.body is ignored.
 */
const register = async (req, res, next) => {
  try {
    // Whitelist only allowed fields (mass-assignment protection)
    const { name, email, password } = req.body;

    const existingUser = await User.findOne({ email: email.toLowerCase().trim() });
    if (existingUser) {
      return next(new AppError('An account with this email already exists.', 409));
    }

    const user = await User.create({
      name,
      email,
      password,
      role: 'staff', // Binding rule: public registration can never self-assign admin
    });

    const token = generateToken(user);
    logger.info(`User registered: id=${user._id}, role=${user.role}`);

    return sendSuccess(res, 201, 'Registration successful', {
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        isActive: user.isActive,
        createdAt: user.createdAt,
      },
      token,
    });
  } catch (err) {
    next(err);
  }
};

/**
 * POST /api/v1/auth/login
 * Authenticates a user by email and password and returns a JWT.
 * Returns the same generic 401 message for unknown email and wrong password.
 */
const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    // Explicitly select password (which has select: false on the schema)
    const user = await User.findOne({ email: email.toLowerCase().trim() }).select('+password');

    // Check password before isActive so deactivated/unknown emails don't leak account existence
    if (!user || !(await user.comparePassword(password))) {
      return next(new AppError('Invalid email or password', 401));
    }

    if (!user.isActive) {
      return next(new AppError('Your account has been deactivated. Contact an administrator.', 403));
    }

    const token = generateToken(user);
    logger.info(`User logged in: id=${user._id}, role=${user.role}`);

    return sendSuccess(res, 200, 'Login successful', {
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        isActive: user.isActive,
      },
      token,
    });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/v1/auth/me
 * Returns the currently authenticated user's profile.
 */
const getMe = async (req, res, next) => {
  try {
    return sendSuccess(res, 200, 'User profile retrieved', req.user);
  } catch (err) {
    next(err);
  }
};

/**
 * PUT /api/v1/auth/me
 * Updates the current user's name and/or email.
 * Role and isActive cannot be modified here.
 */
const updateMe = async (req, res, next) => {
  try {
    const { name, email } = req.body;
    const updates = {};

    if (name !== undefined) updates.name = name;
    if (email !== undefined) {
      const normalizedEmail = email.toLowerCase().trim();
      if (normalizedEmail !== req.user.email) {
        const existing = await User.findOne({
          email: normalizedEmail,
          _id: { $ne: req.user._id },
        });
        if (existing) {
          return next(new AppError('Email is already in use by another account.', 409));
        }
      }
      updates.email = normalizedEmail;
    }

    const updatedUser = await User.findByIdAndUpdate(
      req.user._id,
      updates,
      { new: true, runValidators: true }
    );

    logger.info(`User updated own profile: id=${req.user._id}`);
    return sendSuccess(res, 200, 'Profile updated successfully', updatedUser);
  } catch (err) {
    next(err);
  }
};

/**
 * PUT /api/v1/auth/change-password
 * Verifies currentPassword, updates password, sets passwordChangedAt (invalidating
 * older tokens), and issues a fresh token.
 */
const changePassword = async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body;

    const user = await User.findById(req.user._id).select('+password');
    if (!user) {
      return next(new AppError('User not found', 404));
    }

    const isMatch = await user.comparePassword(currentPassword);
    if (!isMatch) {
      return next(new AppError('Current password is incorrect', 401));
    }

    user.password = newPassword;
    // Subtract 1 second so the replacement token issued immediately after
    // has iat >= Math.floor(passwordChangedAt / 1000) and is never rejected.
    user.passwordChangedAt = new Date(Date.now() - 1000);
    await user.save();

    const token = generateToken(user);
    logger.info(`User changed password: id=${user._id}`);

    return sendSuccess(res, 200, 'Password changed successfully', { token });
  } catch (err) {
    next(err);
  }
};

/**
 * POST /api/v1/auth/logout
 * Stateless JWT logout: the client is responsible for discarding the token.
 * True server-side token revocation would require a token blacklist (out of scope).
 */
const logout = (req, res) => {
  logger.info(`User logged out: id=${req.user._id}`);
  return sendSuccess(res, 200, 'Logged out successfully. Please discard your token.');
};

module.exports = {
  register,
  login,
  getMe,
  updateMe,
  changePassword,
  logout,
};

