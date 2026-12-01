/**
 * validators/authValidator.js
 *
 * express-validator rule arrays for authentication and admin user management.
 *
 * Password policy (Section 5):
 *   - Minimum 8 characters
 *   - Must contain at least one letter and one number
 */

const { body } = require('express-validator');

// Shared password strength rule
const passwordRule = (fieldName = 'password') =>
  body(fieldName)
    .notEmpty()
    .withMessage(`${fieldName} is required`)
    .isString()
    .withMessage(`${fieldName} must be a string`)
    .isLength({ min: 8 })
    .withMessage(`${fieldName} must be at least 8 characters`)
    .matches(/[a-zA-Z]/)
    .withMessage(`${fieldName} must contain at least one letter`)
    .matches(/\d/)
    .withMessage(`${fieldName} must contain at least one number`);

// POST /api/v1/auth/register
const registerRules = [
  body('name')
    .trim()
    .notEmpty()
    .withMessage('Name is required')
    .isLength({ min: 2, max: 60 })
    .withMessage('Name must be between 2 and 60 characters'),
  body('email')
    .trim()
    .notEmpty()
    .withMessage('Email is required')
    .isEmail()
    .withMessage('Please provide a valid email address')
    .normalizeEmail({ gmail_remove_dots: false }),
  passwordRule('password'),
];

// POST /api/v1/auth/login
const loginRules = [
  body('email')
    .trim()
    .notEmpty()
    .withMessage('Email is required')
    .isEmail()
    .withMessage('Please provide a valid email address')
    .normalizeEmail({ gmail_remove_dots: false }),
  body('password')
    .notEmpty()
    .withMessage('Password is required')
    .isString()
    .withMessage('Password must be a string'),
];

// PUT /api/v1/auth/me
const updateProfileRules = [
  body('name')
    .optional()
    .trim()
    .isLength({ min: 2, max: 60 })
    .withMessage('Name must be between 2 and 60 characters'),
  body('email')
    .optional()
    .trim()
    .isEmail()
    .withMessage('Please provide a valid email address')
    .normalizeEmail({ gmail_remove_dots: false }),
  body().custom((value) => {
    if (!value || (value.name === undefined && value.email === undefined)) {
      throw new Error('At least one of name or email must be provided');
    }
    return true;
  }),
];

// PUT /api/v1/auth/change-password
const changePasswordRules = [
  body('currentPassword')
    .notEmpty()
    .withMessage('Current password is required')
    .isString()
    .withMessage('Current password must be a string'),
  passwordRule('newPassword'),
];

// POST /api/v1/users (Admin only)
const createUserRules = [
  body('name')
    .trim()
    .notEmpty()
    .withMessage('Name is required')
    .isLength({ min: 2, max: 60 })
    .withMessage('Name must be between 2 and 60 characters'),
  body('email')
    .trim()
    .notEmpty()
    .withMessage('Email is required')
    .isEmail()
    .withMessage('Please provide a valid email address')
    .normalizeEmail({ gmail_remove_dots: false }),
  passwordRule('password'),
  body('role')
    .optional()
    .isIn(['admin', 'staff'])
    .withMessage('Role must be either admin or staff'),
];

// PUT /api/v1/users/:id (Admin only)
const updateUserRules = [
  body('name')
    .optional()
    .trim()
    .isLength({ min: 2, max: 60 })
    .withMessage('Name must be between 2 and 60 characters'),
  body('email')
    .optional()
    .trim()
    .isEmail()
    .withMessage('Please provide a valid email address')
    .normalizeEmail({ gmail_remove_dots: false }),
  body('role')
    .optional()
    .isIn(['admin', 'staff'])
    .withMessage('Role must be either admin or staff'),
  body('isActive')
    .optional()
    .isBoolean()
    .withMessage('isActive must be a boolean'),
];

module.exports = {
  registerRules,
  loginRules,
  updateProfileRules,
  changePasswordRules,
  createUserRules,
  updateUserRules,
};

