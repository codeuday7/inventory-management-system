/**
 * models/User.js
 *
 * Mongoose schema for system users (admin and staff).
 *
 * Security rules enforced here:
 *   - password has select: false so it is NEVER included in queries by default.
 *   - password is automatically hashed with bcrypt in a pre-save hook ONLY when
 *     the password field was modified (prevents double-hashing on profile updates).
 *   - comparePassword() compares a plain-text candidate against the stored hash.
 *   - passwordChangedAt tracks when the password was last changed so older JWTs
 *     can be rejected by authMiddleware.
 */

const mongoose = require('mongoose');
const bcrypt = require('bcrypt');

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
      minlength: [2, 'Name must be at least 2 characters'],
      maxlength: [60, 'Name cannot exceed 60 characters'],
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^\S+@\S+\.\S+$/, 'Please provide a valid email address'],
    },
    password: {
      type: String,
      required: [true, 'Password is required'],
      minlength: [8, 'Password must be at least 8 characters'],
      select: false, // Never returned in queries unless explicitly selected with .select('+password')
    },
    role: {
      type: String,
      enum: {
        values: ['admin', 'staff'],
        message: 'Role must be either admin or staff',
      },
      default: 'staff',
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    passwordChangedAt: {
      type: Date,
    },
  },
  {
    timestamps: true, // Adds createdAt and updatedAt automatically
  }
);

// Note: unique: true on email already creates the unique index on email.

// ---------------------------------------------------------------------------
// Pre-save hook: hash password before saving to MongoDB
// Only runs when the password field was newly set or modified.
// ---------------------------------------------------------------------------
userSchema.pre('save', async function (next) {
  if (!this.isModified('password')) {
    return next();
  }

  const saltRounds = parseInt(process.env.BCRYPT_SALT_ROUNDS, 10) || 10;
  this.password = await bcrypt.hash(this.password, saltRounds);
  next();
});

// ---------------------------------------------------------------------------
// Instance method: compare a plain-text password with the hashed password
// ---------------------------------------------------------------------------
/**
 * Compare a candidate plain-text password against this user's stored hash.
 * Requires the document to have been queried with .select('+password').
 *
 * @param {string} candidatePassword
 * @returns {Promise<boolean>}
 */
userSchema.methods.comparePassword = async function (candidatePassword) {
  return bcrypt.compare(candidatePassword, this.password);
};

// Strip password if the document is ever serialized to JSON after .select('+password')
userSchema.set('toJSON', {
  transform: (doc, ret) => {
    delete ret.password;
    return ret;
  },
});

module.exports = mongoose.model('User', userSchema);

