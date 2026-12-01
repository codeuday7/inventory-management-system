/**
 * scripts/seedAdmin.js
 *
 * One-time CLI script to create the first admin account.
 * Run with: npm run seed:admin
 *
 * Rules:
 *   - Reads ADMIN_NAME, ADMIN_EMAIL, and ADMIN_PASSWORD from .env.
 *   - Refuses to run if ANY admin already exists in the database.
 *   - Never prints the password to the console.
 *   - Remove ADMIN_NAME, ADMIN_EMAIL, and ADMIN_PASSWORD from .env after seeding.
 */

require('dotenv').config();
const mongoose = require('mongoose');
const connectDB = require('../config/db');
const User = require('../models/User');

const seedAdmin = async () => {
  if (!process.env.MONGO_URI) {
    console.error('[ERROR] MONGO_URI is missing in .env');
    process.exit(1);
  }

  await connectDB();

  try {
    // 1. Refuse to run if any admin already exists
    const existingAdmin = await User.exists({ role: 'admin' });
    if (existingAdmin) {
      console.log('[INFO] An admin account already exists. Seeding aborted.');
      return;
    }

    // 2. Validate required seed variables
    const { ADMIN_NAME, ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;
    if (!ADMIN_NAME || !ADMIN_EMAIL || !ADMIN_PASSWORD) {
      console.error(
        '[ERROR] ADMIN_NAME, ADMIN_EMAIL, and ADMIN_PASSWORD must be set in .env before running seed:admin.'
      );
      process.exitCode = 1;
      return;
    }

    if (ADMIN_PASSWORD.length < 8 || !/[a-zA-Z]/.test(ADMIN_PASSWORD) || !/\d/.test(ADMIN_PASSWORD)) {
      console.error(
        '[ERROR] ADMIN_PASSWORD must be at least 8 characters and contain at least one letter and one number.'
      );
      process.exitCode = 1;
      return;
    }

    // 3. Create the admin user (User pre-save hook hashes the password)
    const admin = await User.create({
      name: ADMIN_NAME.trim(),
      email: ADMIN_EMAIL.trim().toLowerCase(),
      password: ADMIN_PASSWORD,
      role: 'admin',
      isActive: true,
    });

    console.log(`[SUCCESS] Admin account created: ${admin.email} (id=${admin._id})`);
    console.log('[REMINDER] Remove ADMIN_NAME, ADMIN_EMAIL, and ADMIN_PASSWORD from .env now.');
  } catch (err) {
    console.error(`[ERROR] Failed to seed admin: ${err.message}`);
    process.exitCode = 1;
  } finally {
    await mongoose.connection.close();
    console.log('[INFO] Database connection closed.');
  }
};

seedAdmin();

