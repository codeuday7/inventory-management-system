/**
 * utils/AppError.js
 *
 * Custom error class for operational errors (errors we expect and handle,
 * such as "product not found" or "invalid input"). These are distinguished
 * from unexpected programming errors (bugs) so the central error handler
 * can respond differently to each type.
 *
 * Usage:
 *   throw new AppError('Product not found', 404);
 *   throw new AppError('Duplicate SKU', 409);
 */

class AppError extends Error {
  /**
   * @param {string} message - Human-readable error message sent to the client.
   * @param {number} statusCode - HTTP status code (400, 401, 403, 404, 409 …).
   */
  constructor(message, statusCode) {
    super(message);

    this.statusCode = statusCode;

    // 'fail' for 4xx (client errors), 'error' for 5xx (server errors)
    this.status = `${statusCode}`.startsWith('4') ? 'fail' : 'error';

    // isOperational = true means this is a known, expected error — not a bug.
    // The central error handler uses this flag to decide whether to show
    // the real message or a generic "Something went wrong" message in production.
    this.isOperational = true;

    // Capture the stack trace, excluding the AppError constructor itself,
    // so the trace points to where the error was thrown, not here.
    Error.captureStackTrace(this, this.constructor);
  }
}

module.exports = AppError;

