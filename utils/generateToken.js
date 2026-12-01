/**
 * utils/generateToken.js
 *
 * Signs and returns a JWT for the given user.
 *
 * The token payload contains:
 *   - id:   the user's MongoDB _id (used to load the user on each request)
 *   - role: the user's role ("admin" or "staff") — stored for convenience,
 *           but always re-verified from the database in authMiddleware.
 *
 * The token is signed with JWT_SECRET and expires after JWT_EXPIRES_IN.
 *
 * Where the token is used:
 *   - Sent to the client on register, login, and change-password.
 *   - Client attaches it as: Authorization: Bearer <token>
 *   - authMiddleware.js verifies it on every protected route.
 */

const jwt = require('jsonwebtoken');

/**
 * Generate a signed JWT for a user.
 *
 * @param {object} user - Mongoose User document (needs _id and role).
 * @returns {string} Signed JWT string.
 */
const generateToken = (user) => {
  return jwt.sign(
    {
      id: user._id,   // used to fetch the user from DB in authMiddleware
      role: user.role, // convenience — authMiddleware re-checks DB for accuracy
    },
    process.env.JWT_SECRET,
    {
      expiresIn: process.env.JWT_EXPIRES_IN || '1d',
    }
  );
};

module.exports = generateToken;

