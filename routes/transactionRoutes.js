/**
 * routes/transactionRoutes.js
 *
 * Read-only transaction history routes mounted at /api/v1/transactions.
 * No POST, PUT, PATCH, or DELETE routes exist (transactions are append-only).
 */

const express = require('express');
const router = express.Router();

const {
  getTransactions,
  getTransactionsByProduct,
  getTransactionById,
  exportTransactions,
} = require('../controllers/transactionController');

const { protect } = require('../middleware/authMiddleware');
const { validateObjectId } = require('../middleware/validationMiddleware');

router.use(protect);

router.get('/', getTransactions);
// Must be defined before /:id so "export" and "product" are not treated as :id
router.get('/export', exportTransactions);
router.get('/product/:productId', validateObjectId('productId'), getTransactionsByProduct);
router.get('/:id', validateObjectId('id'), getTransactionById);

module.exports = router;
