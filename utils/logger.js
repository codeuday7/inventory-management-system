/**
 * utils/logger.js
 *
 * A lightweight console-based logger with timestamps and log levels.
 * Used for business events: stock operations, logins, admin actions.
 *
 * morgan (in app.js) handles HTTP request/response logging.
 * This logger handles everything else.
 *
 * IMPORTANT: Never pass passwords, tokens, or any secret values to these
 * functions. Log only operation names, IDs, and counts.
 *
 * Usage:
 *   const logger = require('../utils/logger');
 *   logger.info('Stock IN: productId=abc123, qty=50, by=userId=xyz');
 *   logger.warn('Low stock detected: productId=abc123, currentStock=2');
 *   logger.error('Failed to connect to database: ' + err.message);
 */

/**
 * Internal log function.
 * @param {'INFO'|'WARN'|'ERROR'|'DEBUG'} level
 * @param {string} message
 */
const log = (level, message) => {
  const timestamp = new Date().toISOString(); // e.g. 2024-01-15T10:30:00.000Z
  // Format: [2024-01-15T10:30:00.000Z] [INFO] Your message here
  console.log(`[${timestamp}] [${level}] ${message}`);
};

module.exports = {
  /**
   * Informational messages — normal operations (startup, stock changes, logins).
   * @param {string} message
   */
  info: (message) => log('INFO', message),

  /**
   * Warning messages — non-critical issues (low stock, deprecated config).
   * @param {string} message
   */
  warn: (message) => log('WARN', message),

  /**
   * Error messages — failures that need attention (DB errors, unexpected exceptions).
   * @param {string} message
   */
  error: (message) => log('ERROR', message),

  /**
   * Debug messages — detailed tracing, only useful during development.
   * Consider wrapping these in an env check if output gets noisy.
   * @param {string} message
   */
  debug: (message) => {
    if (process.env.NODE_ENV !== 'production') {
      log('DEBUG', message);
    }
  },
};

