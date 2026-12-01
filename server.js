/**
 * server.js
 *
 * Application entry point. Responsibilities:
 *   1. Load environment variables from .env (must be first)
 *   2. Fail fast if critical environment variables are missing
 *   3. Connect to MongoDB Atlas
 *   4. Start the Express server on the configured port
 *   5. Handle graceful shutdown on SIGINT (Ctrl+C) and SIGTERM (Docker stop)
 *   6. Handle unhandled promise rejections and uncaught exceptions
 *
 * This file intentionally does NOT contain route definitions or business logic.
 * The Express app is configured in app.js and imported here.
 */

// ============================================================
// Step 1: Load environment variables
// dotenv.config() must be called BEFORE any other require that
// reads process.env (including app.js and config/db.js).
// ============================================================
require('dotenv').config();

// ============================================================
// Step 2: Fail fast on missing critical environment variables
//
// If MONGO_URI or JWT_SECRET are missing, the app cannot function.
// We exit immediately with a helpful message rather than starting
// a broken server that fails on the first request.
// ============================================================
const REQUIRED_ENV_VARS = ['MONGO_URI', 'JWT_SECRET'];
const missingVars = REQUIRED_ENV_VARS.filter((varName) => !process.env[varName]);

if (missingVars.length > 0) {
  console.error('[FATAL] Missing required environment variables:');
  missingVars.forEach((v) => console.error(`  - ${v}`));
  console.error('\nCopy .env.example to .env and fill in the values, then restart.');
  process.exit(1);
}

// Warn if JWT_SECRET is too short (minimum 32 characters for security)
if (process.env.JWT_SECRET.length < 32) {
  console.warn(
    '[WARN] JWT_SECRET is shorter than 32 characters. ' +
    'Generate a secure secret with: node -e "console.log(require(\'crypto\').randomBytes(64).toString(\'hex\'))"'
  );
}

// ============================================================
// Step 3: Import app and database connector
// These imports happen AFTER dotenv.config() so they can safely
// read process.env inside their own modules.
// ============================================================
const app = require('./app');
const connectDB = require('./config/db');

const PORT = parseInt(process.env.PORT, 10) || 5000;

// Will hold the HTTP server instance so we can close it gracefully
let server;

// ============================================================
// Step 4: Connect to MongoDB then start the server
// We await the DB connection so the server never starts in a
// state where it cannot reach the database.
// ============================================================
const startServer = async () => {
  // This will throw and exit on failure (connectDB calls process.exit(1))
  await connectDB();

  server = app.listen(PORT, () => {
    console.log(
      `[INFO] Server started on port ${PORT} ` +
      `| Environment: ${process.env.NODE_ENV || 'development'}`
    );
    console.log(`[INFO] Health check: http://localhost:${PORT}/api/v1/health`);
  });
};

// ============================================================
// Step 5: Graceful shutdown
//
// When the OS sends SIGINT (Ctrl+C) or SIGTERM (Docker/Kubernetes stop):
//   a) Stop accepting new connections (server.close)
//   b) Wait for in-flight requests to finish
//   c) Close the Mongoose connection cleanly
//   d) Exit with code 0 (success)
//
// A 10-second timeout forces exit if shutdown takes too long
// (e.g. a hanging in-flight request).
// ============================================================
const gracefulShutdown = async (signal) => {
  console.log(`\n[INFO] ${signal} received — starting graceful shutdown…`);

  server.close(async () => {
    console.log('[INFO] HTTP server closed (no longer accepting new connections).');

    try {
      const mongoose = require('mongoose');
      await mongoose.connection.close();
      console.log('[INFO] MongoDB connection closed.');
    } catch (err) {
      console.error('[ERROR] Error closing MongoDB connection:', err.message);
    }

    console.log('[INFO] Shutdown complete.');
    process.exit(0);
  });

  // Force exit after 10 seconds if the server hasn't closed cleanly
  setTimeout(() => {
    console.error('[ERROR] Graceful shutdown timed out after 10 seconds. Forcing exit.');
    process.exit(1);
  }, 10_000);
};

process.on('SIGINT', () => gracefulShutdown('SIGINT'));
process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));

// ============================================================
// Step 6: Handle unhandled rejections and uncaught exceptions
//
// Unhandled promise rejection: a Promise was rejected and there
// was no .catch() or try/catch to handle it.
//
// Uncaught exception: a synchronous throw that wasn't caught anywhere.
//
// In both cases we log the error and shut down gracefully,
// because the application may be in an unknown state.
// ============================================================
process.on('unhandledRejection', (reason) => {
  console.error('[ERROR] Unhandled Promise Rejection:', reason);
  // Give the server a chance to finish current requests, then exit
  if (server) {
    gracefulShutdown('unhandledRejection');
  } else {
    process.exit(1);
  }
});

process.on('uncaughtException', (err) => {
  console.error('[ERROR] Uncaught Exception:', err.message);
  console.error(err.stack);
  process.exit(1); // process may be in undefined state — do not try to recover
});

// Start everything
startServer();

