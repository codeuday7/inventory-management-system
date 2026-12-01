/**
 * middleware/validationMiddleware.js
 *
 * Validation and sanitization helpers:
 *   1. handleValidationErrors — collects express-validator errors into a 400 response
 *      with { success: false, message: "Validation failed", errors: [{ field, message }] }.
 *   2. validateObjectId(paramName) — validates that a route :id parameter is a valid
 *      MongoDB ObjectId BEFORE touching the database (returns 400 "Invalid ID format").
 *   3. sanitizeNoSql — rejects requests containing keys starting with "$" or containing "."
 *      in req.body, req.query, or req.params to prevent MongoDB operator injection.
 */

const mongoose = require('mongoose');
const { validationResult } = require('express-validator');
const AppError = require('../utils/AppError');

/**
 * Collect express-validator errors and return a standardised 400 response.
 */
const handleValidationErrors = (req, res, next) => {
  const result = validationResult(req);

  if (!result.isEmpty()) {
    const errors = result.array().map((err) => ({
      field: err.path || err.param || 'body',
      message: err.msg,
    }));

    return res.status(400).json({
      success: false,
      message: 'Validation failed',
      errors,
    });
  }

  next();
};

/**
 * Middleware factory to validate a MongoDB ObjectId route parameter.
 *
 * @param {string} [paramName='id'] - Name of the route parameter to validate.
 */
const validateObjectId = (paramName = 'id') => (req, res, next) => {
  const id = req.params[paramName];

  if (!mongoose.Types.ObjectId.isValid(id)) {
    return next(new AppError('Invalid ID format', 400));
  }

  next();
};

/**
 * Recursively check an object/array for keys starting with '$' or containing '.'.
 *
 * @param {*} obj
 * @returns {boolean} true if a prohibited key is found
 */
const hasProhibitedKeys = (obj) => {
  if (!obj || typeof obj !== 'object') {
    return false;
  }

  if (Array.isArray(obj)) {
    return obj.some((item) => hasProhibitedKeys(item));
  }

  for (const key of Object.keys(obj)) {
    if (key.startsWith('$') || key.includes('.')) {
      return true;
    }
    if (hasProhibitedKeys(obj[key])) {
      return true;
    }
  }

  return false;
};

/**
 * Reject requests with MongoDB operator injection attempts (keys starting with '$'
 * or containing '.') in body, query, or params.
 */
const sanitizeNoSql = (req, res, next) => {
  if (
    hasProhibitedKeys(req.body) ||
    hasProhibitedKeys(req.query) ||
    hasProhibitedKeys(req.params)
  ) {
    return next(new AppError('Invalid input: prohibited key characters ($ or .)', 400));
  }
  next();
};

/**
 * Escape special regex characters in user-supplied search strings
 * to prevent regex injection and ReDoS attacks.
 *
 * @param {string} str
 * @returns {string}
 */
const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

module.exports = {
  handleValidationErrors,
  validateObjectId,
  sanitizeNoSql,
  escapeRegex,
};
