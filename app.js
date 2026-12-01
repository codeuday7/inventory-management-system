/**
 * app.js
 *
 * Builds and configures the Express application.
 * This file exports the app object — it does NOT start the server.
 * The server is started in server.js, which keeps listening separate from
 * app configuration (makes the app easier to test in isolation).
 *
 * Middleware order matters. The order here is:
 *   1. helmet       — set security headers on every response (first, always)
 *   2. cors         — handle cross-origin requests (before routes)
 *   3. morgan       — log every incoming HTTP request (early so nothing is missed)
 *   4. express.json — parse JSON request bodies (before routes read req.body)
 *   5. Rate limiters— applied to /api before specific routes (global protection)
 *   6. Routes       — the actual API endpoints
 *   7. notFound     — catch requests that matched no route
 *   8. errorHandler — handle all errors passed via next(err) or thrown in routes
 */

const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');

const { notFound, errorHandler } = require('./middleware/errorMiddleware');
const { sanitizeNoSql } = require('./middleware/validationMiddleware');

// ---- Create the Express application ----
const app = express();

// Trust the first proxy (Render, Railway, Vercel, Nginx) so req.ip and
// express-rate-limit resolve the real client IP from X-Forwarded-For.
app.set('trust proxy', 1);

// ============================================================
// 1. Security headers (helmet)
// Sets recommended HTTP headers to protect against common
// vulnerabilities (XSS, clickjacking, MIME sniffing, etc.)
// ============================================================
app.use(helmet());

// ============================================================
// 2. CORS — Cross-Origin Resource Sharing
// Supports comma-separated origins (e.g. "http://localhost:5173,https://app.vercel.app")
// and strips trailing slashes so browser Origin headers always match cleanly.
// ============================================================
const allowedOrigins = (process.env.CORS_ORIGIN || 'http://localhost:5173')
  .split(',')
  .map((o) => o.trim().replace(/\/+$/, ''))
  .filter(Boolean);

app.use(
  cors({
    origin: (origin, callback) => {
      // Allow server-to-server / Postman / curl requests with no Origin header
      if (!origin) return callback(null, true);
      const normalized = origin.replace(/\/+$/, '');
      if (allowedOrigins.includes(normalized)) {
        return callback(null, true);
      }
      return callback(new Error(`CORS policy blocked origin: ${origin}`));
    },
    credentials: true, // allow cookies and Authorization headers
  })
);

// ============================================================
// 3. HTTP request logging (morgan)
// Logs: method, path, status code, response time.
// 'dev' format: "GET /api/v1/health 200 3.456 ms"
// Skipped in test environment to keep test output clean.
// ============================================================
if (process.env.NODE_ENV !== 'test') {
  app.use(morgan('dev'));
}

// ============================================================
// 4. Body parsers
// express.json() — parse "Content-Type: application/json" bodies
// 10kb limit prevents excessively large request bodies.
// express.urlencoded() — parse form-encoded bodies (for completeness)
// ============================================================
app.use(express.json({ limit: '10kb' }));
app.use(express.urlencoded({ extended: true, limit: '10kb' }));

// Reject NoSQL operator injection ($-prefixed or dot-containing keys)
app.use(sanitizeNoSql);

// ============================================================
// 5. Rate limiting
//
// Two limiters as specified:
//   a) General API limiter — 100 requests per 15 minutes per IP
//      Applied to all /api routes (the auth limiter below is stricter)
//   b) Auth limiter — 10 requests per 15 minutes per IP
//      Applied specifically to /api/v1/auth (login, register)
//      Prevents brute-force attacks on login.
//
// When the limit is exceeded the client receives 429 Too Many Requests.
// ============================================================
const generalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: process.env.NODE_ENV === 'production' ? 500 : 2000,
  standardHeaders: true,     // send RateLimit-* headers (RFC 6585)
  legacyHeaders: false,      // do not send deprecated X-RateLimit-* headers
  message: {
    success: false,
    message: 'Too many requests from this IP. Please try again after 15 minutes.',
  },
});

// Stricter limiter for authentication endpoints
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 10,                   // max 10 attempts per window per IP
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many login/register attempts. Please try again after 15 minutes.',
  },
});

// Apply general limiter to all API routes
app.use('/api', generalLimiter);

// ============================================================
// 6. Health check endpoint (public — no auth required)
// GET /api/v1/health
// Returns the service status, timestamp, and environment.
// Useful for uptime monitoring and verifying the server is running.
// ============================================================
app.get('/api/v1/health', (req, res) => {
  res.status(200).json({
    success: true,
    message: 'Service is running',
    data: {
      status: 'OK',
      timestamp: new Date().toISOString(),
      environment: process.env.NODE_ENV || 'development',
      version: '1.0.0',
    },
  });
});

// ============================================================
// 7. API Routes (mounted under /api/v1)
//
// Routes are added phase by phase. The auth limiter is applied
// specifically to the auth router. All other routes use the
// general limiter already applied above.
//
// Phase 2: auth and user routes
// Phase 3: product, category, supplier routes
// Phase 4: stock and transaction routes
// Phase 5: dashboard routes
// ============================================================

// Phase 2 — strict authLimiter applies only to login & register (Section 5)
app.use('/api/v1/auth/login', authLimiter);
app.use('/api/v1/auth/register', authLimiter);
app.use('/api/v1/auth', require('./routes/authRoutes'));
app.use('/api/v1/users', require('./routes/userRoutes'));

// Phase 3 —
app.use('/api/v1/categories', require('./routes/categoryRoutes'));
app.use('/api/v1/suppliers', require('./routes/supplierRoutes'));
app.use('/api/v1/products', require('./routes/productRoutes'));

// Phase 4 —
app.use('/api/v1/stock', require('./routes/stockRoutes'));
app.use('/api/v1/transactions', require('./routes/transactionRoutes'));

// Phase 5 —
app.use('/api/v1/dashboard', require('./routes/dashboardRoutes'));

// ============================================================
// 8. 404 handler — catches any request that reached no route
// MUST come after all routes.
// ============================================================
app.use(notFound);

// ============================================================
// 9. Central error handler
// MUST come last — after notFound and all routes.
// Express recognises it as an error handler because it has 4 parameters.
// ============================================================
app.use(errorHandler);

module.exports = app;

