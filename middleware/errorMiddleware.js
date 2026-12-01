/**
 * middleware/errorMiddleware.js
 *
 * Two middleware functions that MUST be mounted last in app.js:
 *
 *   1. notFound      — catches any request that reached no route and creates a 404 error.
 *   2. errorHandler  — catches ALL errors (from next(err), throw in async, etc.) and
 *                      sends a consistent JSON error response.
 *
 * Error types handled:
 *   - AppError (our own class)         → use its statusCode and message directly
 *   - Mongoose ValidationError         → 400, with per-field errors array
 *   - Mongoose CastError (bad ObjectId)→ 400, "Invalid ID format"
 *   - MongoDB duplicate key (code 11000)→ 409, field name extracted from error
 *   - JsonWebTokenError                → 401, "Invalid token"
 *   - TokenExpiredError                → 401, "Token expired"
 *   - Everything else                  → 500 (internal details hidden in production)
 *
 * Security note: stack traces and internal DB error text are NEVER sent to clients
 * in production (NODE_ENV=production). They are only included in development for
 * debugging convenience.
 */

const AppError = require('../utils/AppError');

// ---------------------------------------------------------------------------
// Helper: extract the duplicate field name from a MongoDB 11000 error message.
// MongoDB error message looks like:
//   "E11000 duplicate key error collection: db.users index: email_1 dup key: { email: "x@y.com" }"
// We want to extract "email" to give a meaningful message.
// ---------------------------------------------------------------------------
const getDuplicateKeyField = (err) => {
  // Try keyPattern first (most reliable — it's a plain object from the driver)
  if (err.keyPattern) {
    return Object.keys(err.keyPattern)[0];
  }

  // Fallback: parse the error message string
  // Matches patterns like: index: email_1 or index: users.$email_1
  const match = err.message.match(/index: (?:.*\.\$?)?(\w+)_\d+/);
  if (match) return match[1];

  return 'field'; // generic fallback
};

// ---------------------------------------------------------------------------
// 1. notFound — 404 handler for unmatched routes
// ---------------------------------------------------------------------------
/**
 * Called when no route handler matched the incoming request.
 * Creates an AppError and passes it to the central error handler.
 */
const notFound = (req, res, next) => {
  next(new AppError(`Route not found: ${req.method} ${req.originalUrl}`, 404));
};

// ---------------------------------------------------------------------------
// 2. errorHandler — central error handler
// Must have exactly 4 parameters: (err, req, res, next)
// Express identifies it as an error handler by its arity (4 params).
// ---------------------------------------------------------------------------
/**
 * Central error handler. Receives any error passed to next(err) or thrown
 * inside an async route handler (when wrapped with asyncHandler / try-catch).
 *
 * Maps known error types to appropriate HTTP status codes and messages.
 * Hides implementation details from clients in production.
 */
// eslint-disable-next-line no-unused-vars
const errorHandler = (err, req, res, next) => {
  // Start with the error's own values, defaulting to 500
  let statusCode = err.statusCode || 500;
  let message = err.message || 'Internal Server Error';
  let errors = null; // per-field validation errors (only for 400 responses)

  // ---- Map known error types ----

  // Mongoose field-level validation errors (e.g. required field missing, enum mismatch)
  if (err.name === 'ValidationError') {
    statusCode = 400;
    message = 'Validation failed';
    errors = Object.values(err.errors).map((e) => ({
      field: e.path,
      message: e.message,
    }));
  }

  // Mongoose CastError — happens when an invalid ObjectId string is passed to .findById()
  // e.g. GET /products/not-a-valid-id → CastError → we return 400 not 500
  else if (err.name === 'CastError') {
    statusCode = 400;
    message = 'Invalid ID format';
  }

  // MongoDB duplicate key error (unique index violation)
  // e.g. registering with an email that already exists
  else if (err.code === 11000) {
    statusCode = 409;
    const field = getDuplicateKeyField(err);
    message = `A record with this ${field} already exists.`;
  }

  // JWT signature invalid, malformed, or wrong secret
  else if (err.name === 'JsonWebTokenError') {
    statusCode = 401;
    message = 'Invalid token. Please log in again.';
  }

  // JWT expired — the token was once valid but its expiry time has passed
  else if (err.name === 'TokenExpiredError') {
    statusCode = 401;
    message = 'Your session has expired. Please log in again.';
  }

  // ---- Production safety ----
  // For non-operational errors (unexpected bugs) in production,
  // replace the message with a generic one so internal details are not leaked.
  const isProduction = process.env.NODE_ENV === 'production';
  if (isProduction && !err.isOperational) {
    statusCode = 500;
    message = 'Something went wrong. Please try again later.';
    errors = null;
  }

  // ---- Log server errors ----
  // Log the full error (including stack trace) for 5xx errors so we can debug.
  // We NEVER log this to the HTTP response in production.
  if (statusCode >= 500) {
    console.error(`[ERROR] ${req.method} ${req.originalUrl}`, err);
  }

  // ---- Build and send the response ----
  const response = {
    success: false,
    message,
  };

  // Include per-field errors for validation failures
  if (errors) {
    response.errors = errors;
  }

  // Include stack trace in development only (never in production)
  if (!isProduction && statusCode >= 500 && err.stack) {
    response.stack = err.stack;
  }

  res.status(statusCode).json(response);
};

module.exports = { notFound, errorHandler };

