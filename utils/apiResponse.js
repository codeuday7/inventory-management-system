/**
 * utils/apiResponse.js
 *
 * Centralised response helpers that enforce a consistent JSON shape
 * across every endpoint in the application.
 *
 * Success shape:
 *   { "success": true, "message": "...", "data": {}, "pagination": {} }
 *
 * Error shape:
 *   { "success": false, "message": "...", "errors": [] }
 *
 * The "errors" array is only included for validation failures and
 * carries per-field detail: [{ "field": "sku", "message": "SKU is required" }]
 */

/**
 * Send a successful response.
 *
 * @param {object}  res        - Express response object.
 * @param {number}  statusCode - HTTP status code (200, 201 …).
 * @param {string}  message    - Human-readable success message.
 * @param {*}       [data]     - Payload to include under the "data" key.
 *                               Omitted if null/undefined (e.g. logout).
 * @param {object}  [extra]    - Additional top-level keys (e.g. pagination).
 */
const sendSuccess = (res, statusCode, message, data = null, extra = {}) => {
  const response = { success: true, message };

  // Only include "data" key when there is actual data to send
  if (data !== null && data !== undefined) {
    response.data = data;
  }

  // Merge any extra top-level keys (pagination, etc.)
  Object.assign(response, extra);

  return res.status(statusCode).json(response);
};

/**
 * Send an error response.
 * Note: most error responses are sent by the central errorMiddleware, not here.
 * Use this only for simple, inline error responses that don't need the full
 * error-handler pipeline (rare).
 *
 * @param {object}   res        - Express response object.
 * @param {number}   statusCode - HTTP status code (400, 401, 403, 404 …).
 * @param {string}   message    - Human-readable error message.
 * @param {Array}    [errors]   - Per-field validation errors (optional).
 */
const sendError = (res, statusCode, message, errors = null) => {
  const response = { success: false, message };

  if (errors && errors.length > 0) {
    response.errors = errors;
  }

  return res.status(statusCode).json(response);
};

module.exports = { sendSuccess, sendError };

