/**
 * controllers/transactionController.js
 *
 * Read-only endpoints for viewing immutable stock transaction history.
 *   - GET /api/v1/transactions                   (admin: all; staff: own only)
 *   - GET /api/v1/transactions/product/:productId (admin: all; staff: own only)
 *   - GET /api/v1/transactions/:id               (admin: any; staff: own only, 404 otherwise)
 *
 * No POST, PUT, PATCH, or DELETE endpoints exist.
 */

const mongoose = require('mongoose');
const StockTransaction = require('../models/StockTransaction');
const Product = require('../models/Product');
const AppError = require('../utils/AppError');
const { sendSuccess } = require('../utils/apiResponse');
const { getPagination } = require('../utils/pagination');
const { toCsv, streamPdfReport } = require('../utils/exportHelper');

const ALLOWED_TYPES = ['STOCK_IN', 'STOCK_OUT', 'ADJUSTMENT'];
const ALLOWED_SORT_FIELDS = ['createdAt', 'quantity', 'type'];

/**
 * Build a validated MongoDB filter for transaction list queries,
 * enforcing staff role scoping (staff can only see their own transactions).
 */
const buildTransactionFilter = (req, fixedProductId = null) => {
  const { type, productId, userId, supplierId, startDate, endDate } = req.query;
  const filter = {};

  // Role scoping enforced in query layer: staff see ONLY their own transactions
  if (req.user.role === 'staff') {
    filter.performedBy = req.user._id;
  } else if (userId) {
    if (!mongoose.Types.ObjectId.isValid(userId)) {
      throw new AppError('Invalid userId format', 400);
    }
    filter.performedBy = userId;
  }

  const targetProductId = fixedProductId || productId;
  if (targetProductId) {
    if (!mongoose.Types.ObjectId.isValid(targetProductId)) {
      throw new AppError('Invalid productId format', 400);
    }
    filter.product = targetProductId;
  }

  if (supplierId) {
    if (!mongoose.Types.ObjectId.isValid(supplierId)) {
      throw new AppError('Invalid supplierId format', 400);
    }
    filter.supplier = supplierId;
  }

  if (type) {
    if (!ALLOWED_TYPES.includes(type)) {
      throw new AppError(`Invalid transaction type. Allowed: ${ALLOWED_TYPES.join(', ')}`, 400);
    }
    filter.type = type;
  }

  if (startDate || endDate) {
    const dateFilter = {};
    let parsedStart = null;
    let parsedEnd = null;

    if (startDate) {
      parsedStart = new Date(startDate);
      if (Number.isNaN(parsedStart.getTime())) {
        throw new AppError('Invalid startDate format. Use ISO date (e.g. 2026-01-15).', 400);
      }
      dateFilter.$gte = parsedStart;
    }

    if (endDate) {
      parsedEnd = new Date(endDate);
      if (Number.isNaN(parsedEnd.getTime())) {
        throw new AppError('Invalid endDate format. Use ISO date (e.g. 2026-01-31).', 400);
      }
      // Make endDate inclusive of the entire day
      parsedEnd.setUTCHours(23, 59, 59, 999);
      dateFilter.$lte = parsedEnd;
    }

    if (parsedStart && parsedEnd && parsedStart > parsedEnd) {
      throw new AppError('startDate cannot be after endDate.', 400);
    }

    filter.createdAt = dateFilter;
  }

  return filter;
};

/**
 * Shared query executor for transaction lists.
 */
const fetchTransactionList = async (req, res, filter) => {
  const { sortBy = 'createdAt', order = 'desc' } = req.query;
  const sortField = ALLOWED_SORT_FIELDS.includes(sortBy) ? sortBy : 'createdAt';
  const sortOrder = order === 'asc' ? 1 : -1;

  const { skip, limit } = getPagination(req.query, 0);

  const isAdmin = req.user.role === 'admin';
  const selectFields = isAdmin ? '' : '-unitCost';

  const [totalItems, transactions] = await Promise.all([
    StockTransaction.countDocuments(filter),
    StockTransaction.find(filter)
      .select(selectFields)
      .populate('product', 'name sku')
      .populate('performedBy', 'name')
      .populate('supplier', 'name')
      .sort({ [sortField]: sortOrder })
      .skip(skip)
      .limit(limit)
      .lean(),
  ]);

  const { paginationMeta } = getPagination(req.query, totalItems);

  return sendSuccess(res, 200, 'Transactions retrieved successfully', transactions, {
    pagination: paginationMeta,
  });
};

/**
 * GET /api/v1/transactions
 */
const getTransactions = async (req, res, next) => {
  try {
    const filter = buildTransactionFilter(req);
    return await fetchTransactionList(req, res, filter);
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/v1/transactions/product/:productId
 */
const getTransactionsByProduct = async (req, res, next) => {
  try {
    const productExists = await Product.exists({ _id: req.params.productId });
    if (!productExists) {
      return next(new AppError('Product not found', 404));
    }

    const filter = buildTransactionFilter(req, req.params.productId);
    return await fetchTransactionList(req, res, filter);
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/v1/transactions/:id
 */
const getTransactionById = async (req, res, next) => {
  try {
    const isAdmin = req.user.role === 'admin';
    const transaction = await StockTransaction.findById(req.params.id)
      .select(isAdmin ? '' : '-unitCost')
      .populate('product', 'name sku')
      .populate('performedBy', 'name')
      .populate('supplier', 'name')
      .lean();

    if (!transaction) {
      return next(new AppError('Transaction not found', 404));
    }

    // Staff cannot view another user's transaction (return 404 per Section 8.7)
    if (
      req.user.role === 'staff' &&
      String(transaction.performedBy?._id || transaction.performedBy) !== String(req.user._id)
    ) {
      return next(new AppError('Transaction not found', 404));
    }

    return sendSuccess(res, 200, 'Transaction retrieved successfully', transaction);
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/v1/transactions/export?format=csv|pdf
 * Exports matching transactions using the exact same filters & RBAC scoping.
 */
const exportTransactions = async (req, res, next) => {
  try {
    const format = (req.query.format || 'csv').toLowerCase();
    if (!['csv', 'pdf'].includes(format)) {
      return next(new AppError('Invalid export format. Use csv or pdf.', 400));
    }

    const filter = buildTransactionFilter(req);
    const transactions = await StockTransaction.find(filter)
      .populate('product', 'name sku')
      .populate('performedBy', 'name')
      .populate('supplier', 'name')
      .sort({ createdAt: -1 })
      .limit(5000)
      .lean();

    const isAdmin = req.user.role === 'admin';
    const dateStamp = new Date().toISOString().slice(0, 10);
    const filename = `transactions-audit-${dateStamp}.${format}`;

    const formatTxPrices = (tx) => {
      if (tx.type === 'STOCK_OUT') {
        const uPrice = tx.unitSellingPrice !== undefined ? tx.unitSellingPrice.toFixed(2) : '-';
        const tot = tx.totalValue !== undefined ? tx.totalValue.toFixed(2) : '-';
        return [uPrice, tot];
      }
      if (tx.type === 'STOCK_IN' && isAdmin) {
        const uCost = tx.unitCost !== undefined ? tx.unitCost.toFixed(2) : '-';
        const tot = tx.totalValue !== undefined ? tx.totalValue.toFixed(2) : '-';
        return [uCost, tot];
      }
      return ['-', '-'];
    };

    if (format === 'csv') {
      const headers = [
        'Date',
        'Type',
        'SKU',
        'Product',
        'Delta',
        'Prev -> New',
        'Unit Price',
        'Total Value',
        'Performed By',
        'Reason/Notes',
      ];
      const rows = transactions.map((tx) => {
        const [uPrice, tot] = formatTxPrices(tx);
        return [
          new Date(tx.createdAt).toISOString(),
          tx.type,
          tx.productSku,
          tx.productName,
          tx.quantity,
          `${tx.previousStock} -> ${tx.newStock}`,
          uPrice,
          tot,
          tx.performedBy?.name || '-',
          [tx.reason, tx.reference ? `Ref: ${tx.reference}` : ''].filter(Boolean).join(' | ') || '-',
        ];
      });

      const csvContent = toCsv(headers, rows);
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      return res.status(200).send(csvContent);
    }

    const activeFilters = [];
    if (req.query.type) activeFilters.push(`Type=${req.query.type}`);
    if (req.query.productId) activeFilters.push(`Product=${req.query.productId}`);
    if (req.query.startDate) activeFilters.push(`From=${req.query.startDate}`);
    if (req.query.endDate) activeFilters.push(`To=${req.query.endDate}`);
    if (req.user.role === 'staff') activeFilters.push(`Scope=Own (${req.user.name})`);

    const columns = [
      { label: 'Date', width: 98 },
      { label: 'Type', width: 68 },
      { label: 'SKU', width: 72 },
      { label: 'Product', width: 105 },
      { label: 'Delta', width: 42, align: 'right', padRight: 8 },
      { label: 'Prev -> New', width: 70, padLeft: 8 },
      { label: 'Unit Price', width: 58, align: 'right' },
      { label: 'Total', width: 58, align: 'right', padRight: 10 },
      { label: 'By', width: 74, padLeft: 8 },
      { label: 'Reason / Notes', width: 124 },
    ];

    const rows = transactions.map((tx) => {
      const [uPrice, tot] = formatTxPrices(tx);
      return [
        new Date(tx.createdAt).toISOString().replace('T', ' ').slice(0, 19),
        tx.type,
        tx.productSku,
        tx.productName,
        tx.quantity,
        `${tx.previousStock} -> ${tx.newStock}`,
        uPrice,
        tot,
        tx.performedBy?.name || '-',
        [tx.reason, tx.reference ? `Ref: ${tx.reference}` : ''].filter(Boolean).join(' | ') || '-',
      ];
    });

    return streamPdfReport(res, {
      title: 'STX Inventory — Transaction Audit Report',
      filterSummary: activeFilters.length > 0 ? activeFilters.join(', ') : 'All matching records',
      columns,
      rows,
      filename,
    });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  getTransactions,
  getTransactionsByProduct,
  getTransactionById,
  exportTransactions,
};

