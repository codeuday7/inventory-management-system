/**
 * config/db.js
 *
 * Connects Mongoose to MongoDB Atlas using the MONGO_URI environment variable.
 *
 * Key points:
 *   - Called once at startup from server.js.
 *   - Logs success (host name) or failure (error message).
 *   - On connection failure, the process exits with code 1 so the server
 *     never starts in a broken state.
 *
 * MongoDB transactions (used in stockService.js) require a replica set.
 * MongoDB Atlas clusters are replica sets by default, so this works
 * automatically with an Atlas connection string.
 *
 * For local development WITHOUT Atlas:
 *   Start a single-node local replica set:
 *     mongod --replSet rs0 --dbpath /data/db
 *   Then initialise it once: rs.initiate()
 *   See README for full local setup instructions.
 */

const dns = require('dns');
const mongoose = require('mongoose');
const logger = require('../utils/logger');

/**
 * Connect to MongoDB using the MONGO_URI from .env.
 * Returns a Promise; call with await in server.js.
 */
const connectDB = async () => {
  try {
    const conn = await mongoose.connect(process.env.MONGO_URI);
    logger.info(`MongoDB connected: ${conn.connection.host}`);
  } catch (error) {
    // On Windows, Node's c-ares DNS resolver sometimes fails SRV lookups
    // (querySrv ECONNREFUSED) for mongodb+srv:// URIs even when OS DNS works.
    // Fallback to public DNS resolvers and retry once.
    if (error.message && error.message.includes('querySrv ECONNREFUSED')) {
      logger.warn('SRV DNS lookup failed with system resolver; retrying with public DNS (8.8.8.8, 1.1.1.1)...');
      try {
        dns.setServers(['8.8.8.8', '1.1.1.1']);
        const conn = await mongoose.connect(process.env.MONGO_URI);
        logger.info(`MongoDB connected: ${conn.connection.host}`);
        return;
      } catch (retryError) {
        logger.error(`MongoDB connection failed: ${retryError.message}`);
        process.exit(1);
      }
    }

    // Log the actual error for diagnosis, then exit.
    // We deliberately do NOT log error.stack here because it may contain
    // parts of the connection string in some driver versions.
    logger.error(`MongoDB connection failed: ${error.message}`);
    process.exit(1);
  }
};

module.exports = connectDB;

