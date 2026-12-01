/**
 * controllers/userController.js
 *
 * Admin-only user management endpoints:
 *   - GET    /api/v1/users     — list users with search, filter, sort, pagination
 *   - GET    /api/v1/users/:id — get a single user
 *   - POST   /api/v1/users     — create a user (admin or staff)
 *   - PUT    /api/v1/users/:id — update user details, role, or isActive
 *   - DELETE /api/v1/users/:id — soft-deactivate user (isActive = false)
 *
 * Safety rules enforced:
 *   - An admin cannot demote or deactivate their own account.
 *   - The last remaining active admin cannot be demoted or deactivated.
 */

const User = require('../models/User');
const AppError = require('../utils/AppError');
const { sendSuccess } = require('../utils/apiResponse');
const { getPagination } = require('../utils/pagination');
const { escapeRegex } = require('../middleware/validationMiddleware');
const logger = require('../utils/logger');

const ALLOWED_SORT_FIELDS = ['name', 'email', 'role', 'isActive', 'createdAt'];

/**
 * GET /api/v1/users
 */
const getUsers = async (req, res, next) => {
  try {
    const { search, role, isActive, sortBy = 'createdAt', order = 'desc' } = req.query;

    const filter = {};

    // In demo mode, Demo Admin can only see @stx-demo.com accounts
    const isDemoMode = (process.env.DEMO_MODE || 'true').toLowerCase() === 'true';
    if (isDemoMode && req.user.email === 'admin@stx-demo.com') {
      filter.email = /@stx-demo\.com$/i;
    }

    if (search && search.trim()) {
      const regex = new RegExp(escapeRegex(search.trim()), 'i');
      filter.$or = [{ name: regex }, { email: regex }];
    }
    if (role && ['admin', 'staff'].includes(role)) {
      filter.role = role;
    }
    if (isActive !== undefined && (isActive === 'true' || isActive === 'false')) {
      filter.isActive = isActive === 'true';
    }

    const sortField = ALLOWED_SORT_FIELDS.includes(sortBy) ? sortBy : 'createdAt';
    const sortOrder = order === 'asc' ? 1 : -1;

    const { skip, limit } = getPagination(req.query, 0);

    const [totalItems, users] = await Promise.all([
      User.countDocuments(filter),
      User.find(filter)
        .sort({ [sortField]: sortOrder })
        .skip(skip)
        .limit(limit)
        .lean(),
    ]);

    const { paginationMeta } = getPagination(req.query, totalItems);

    return sendSuccess(res, 200, 'Users retrieved successfully', users, {
      pagination: paginationMeta,
    });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/v1/users/:id
 */
const getUserById = async (req, res, next) => {
  try {
    const user = await User.findById(req.params.id).lean();
    if (!user) {
      return next(new AppError('User not found', 404));
    }
    return sendSuccess(res, 200, 'User retrieved successfully', user);
  } catch (err) {
    next(err);
  }
};

/**
 * POST /api/v1/users
 */
const createUser = async (req, res, next) => {
  try {
    const { name, email, password, role = 'staff' } = req.body;

    const existing = await User.findOne({ email: email.toLowerCase().trim() });
    if (existing) {
      return next(new AppError('A user with this email already exists.', 409));
    }

    const user = await User.create({ name, email, password, role });
    logger.info(`Admin (${req.user._id}) created user: id=${user._id}, role=${user.role}`);

    return sendSuccess(res, 201, 'User created successfully', {
      _id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
      isActive: user.isActive,
      createdAt: user.createdAt,
    });
  } catch (err) {
    next(err);
  }
};

/**
 * PUT /api/v1/users/:id
 */
const updateUser = async (req, res, next) => {
  try {
    const { name, email, role, isActive } = req.body;

    const targetUser = await User.findById(req.params.id);
    if (!targetUser) {
      return next(new AppError('User not found', 404));
    }

    const isSelf = targetUser._id.equals(req.user._id);
    const isDemoting = role !== undefined && role !== 'admin' && targetUser.role === 'admin';
    const isDeactivating = isActive === false && targetUser.isActive === true;

    // Self-protection rule
    if (isSelf && (isDemoting || isDeactivating)) {
      return next(new AppError('You cannot demote or deactivate your own account.', 409));
    }

    // Last-admin protection rule
    if (targetUser.role === 'admin' && targetUser.isActive && (isDemoting || isDeactivating)) {
      const activeAdminCount = await User.countDocuments({ role: 'admin', isActive: true });
      if (activeAdminCount <= 1) {
        return next(new AppError('Cannot demote or deactivate the last remaining active admin.', 409));
      }
    }

    if (email !== undefined) {
      const normalizedEmail = email.toLowerCase().trim();
      if (normalizedEmail !== targetUser.email) {
        const existing = await User.findOne({
          email: normalizedEmail,
          _id: { $ne: targetUser._id },
        });
        if (existing) {
          return next(new AppError('Email is already in use by another account.', 409));
        }
      }
      targetUser.email = normalizedEmail;
    }

    if (name !== undefined) targetUser.name = name;
    if (role !== undefined) targetUser.role = role;
    if (isActive !== undefined) targetUser.isActive = isActive;

    await targetUser.save();
    logger.info(`Admin (${req.user._id}) updated user: id=${targetUser._id}`);

    return sendSuccess(res, 200, 'User updated successfully', targetUser);
  } catch (err) {
    next(err);
  }
};

/**
 * DELETE /api/v1/users/:id
 * Soft-deactivates a user (sets isActive = false).
 */
const deleteUser = async (req, res, next) => {
  try {
    const targetUser = await User.findById(req.params.id);
    if (!targetUser) {
      return next(new AppError('User not found', 404));
    }

    if (targetUser._id.equals(req.user._id)) {
      return next(new AppError('You cannot deactivate your own account.', 409));
    }

    if (targetUser.role === 'admin' && targetUser.isActive) {
      const activeAdminCount = await User.countDocuments({ role: 'admin', isActive: true });
      if (activeAdminCount <= 1) {
        return next(new AppError('Cannot deactivate the last remaining active admin.', 409));
      }
    }

    targetUser.isActive = false;
    await targetUser.save();
    logger.info(`Admin (${req.user._id}) deactivated user: id=${targetUser._id}`);

    return sendSuccess(res, 200, 'User deactivated successfully', targetUser);
  } catch (err) {
    next(err);
  }
};

module.exports = {
  getUsers,
  getUserById,
  createUser,
  updateUser,
  deleteUser,
};
