/**
 * routes/dashboardRoutes.js
 *
 * Dashboard routes mounted at /api/v1/dashboard
 */

const express = require('express');
const router = express.Router();

const {
  getSummary,
  getLowStockProducts,
  getRecentTransactions,
  exportLowStock,
  getAnalytics,
} = require('../controllers/dashboardController');

const { protect } = require('../middleware/authMiddleware');

router.use(protect);

router.get('/summary', getSummary);
router.get('/analytics', getAnalytics);
router.get('/low-stock', getLowStockProducts);
router.get('/low-stock/export', exportLowStock);
router.get('/recent-transactions', getRecentTransactions);

module.exports = router;
