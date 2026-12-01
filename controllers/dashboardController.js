/**
 * controllers/dashboardController.js
 *
 * Dashboard analytics endpoints using MongoDB aggregation pipelines:
 *   - GET /api/v1/dashboard/summary             (auth, any role; financial fields admin-only)
 *   - GET /api/v1/dashboard/low-stock           (auth, any role; paginated)
 *   - GET /api/v1/dashboard/recent-transactions (admin: all; staff: own)
 *
 * Calculation definitions (Section 8.8):
 *   - totalProducts:           count of active products (status = "active")
 *   - totalCategories:         count of active categories (status = "active")
 *   - totalSuppliers:          count of active suppliers (status = "active")
 *   - totalStockUnits:         sum of currentStock across all active products
 *   - lowStockCount:           active products with 0 < currentStock <= minStockThreshold
 *   - outOfStockCount:         active products with currentStock === 0
 *   - inventoryPurchaseValue:  sum of (currentStock * purchasePrice) over active products (2 dp, admin only)
 *   - inventorySellingValue:   sum of (currentStock * sellingPrice) over active products (2 dp, admin only)
 *   - stockSummaryByCategory:  active products grouped by category ($lookup category name)
 */

const Product = require('../models/Product');
const Category = require('../models/Category');
const Supplier = require('../models/Supplier');
const StockTransaction = require('../models/StockTransaction');
const AppError = require('../utils/AppError');
const { sendSuccess } = require('../utils/apiResponse');
const { getPagination } = require('../utils/pagination');
const { toCsv, streamPdfReport } = require('../utils/exportHelper');

const roundToTwo = (num) => Math.round((num || 0) * 100) / 100;

/**
 * GET /api/v1/dashboard/summary
 */
const getSummary = async (req, res, next) => {
  try {
    const isAdmin = req.user.role === 'admin';
    const txFilter = isAdmin ? {} : { performedBy: req.user._id };

    // Run product aggregations, active category/supplier counts, realized sales, and recent transactions in parallel
    const [productStats, totalCategories, totalSuppliers, salesStats, recentTransactions] =
      await Promise.all([
      Product.aggregate([
        { $match: { status: 'active' } },
        {
          // $facet runs two independent pipelines on the matched active products in one DB trip
          $facet: {
            totals: [
              {
                $group: {
                  _id: null,
                  totalProducts: { $sum: 1 },
                  totalStockUnits: { $sum: '$currentStock' },
                  outOfStockCount: {
                    $sum: { $cond: [{ $eq: ['$currentStock', 0] }, 1, 0] },
                  },
                  lowStockCount: {
                    $sum: {
                      $cond: [
                        {
                          $and: [
                            { $gt: ['$currentStock', 0] },
                            { $lte: ['$currentStock', '$minStockThreshold'] },
                          ],
                        },
                        1,
                        0,
                      ],
                    },
                  },
                  inventoryPurchaseValue: {
                    $sum: { $multiply: ['$currentStock', '$purchasePrice'] },
                  },
                  inventorySellingValue: {
                    $sum: { $multiply: ['$currentStock', '$sellingPrice'] },
                  },
                },
              },
            ],
            byCategory: [
              {
                $group: {
                  _id: '$category',
                  productCount: { $sum: 1 },
                  totalUnits: { $sum: '$currentStock' },
                  purchaseValue: {
                    $sum: { $multiply: ['$currentStock', '$purchasePrice'] },
                  },
                },
              },
              {
                // Join category document to get its human-readable name
                $lookup: {
                  from: 'categories',
                  localField: '_id',
                  foreignField: '_id',
                  as: 'categoryInfo',
                },
              },
              { $unwind: { path: '$categoryInfo', preserveNullAndEmptyArrays: true } },
              {
                $project: {
                  _id: 0,
                  categoryId: '$_id',
                  categoryName: { $ifNull: ['$categoryInfo.name', 'Unknown'] },
                  productCount: 1,
                  totalUnits: 1,
                  purchaseValue: { $round: ['$purchaseValue', 2] },
                },
              },
              { $sort: { categoryName: 1 } },
            ],
          },
        },
      ]),
      Category.countDocuments({ status: 'active' }),
      Supplier.countDocuments({ status: 'active' }),
      StockTransaction.aggregate([
        { $match: { type: 'STOCK_OUT' } },
        {
          $lookup: {
            from: 'products',
            localField: 'product',
            foreignField: '_id',
            as: 'prodInfo',
          },
        },
        { $unwind: { path: '$prodInfo', preserveNullAndEmptyArrays: true } },
        {
          $group: {
            _id: null,
            totalUnitsSold: { $sum: '$quantity' },
            totalSalesRevenue: {
              $sum: {
                $multiply: [
                  '$quantity',
                  { $ifNull: ['$unitSellingPrice', { $ifNull: ['$prodInfo.sellingPrice', 0] }] },
                ],
              },
            },
            totalRealizedProfit: {
              $sum: {
                $multiply: [
                  '$quantity',
                  {
                    $subtract: [
                      { $ifNull: ['$unitSellingPrice', { $ifNull: ['$prodInfo.sellingPrice', 0] }] },
                      { $ifNull: ['$unitCost', { $ifNull: ['$prodInfo.purchasePrice', 0] }] },
                    ],
                  },
                ],
              },
            },
          },
        },
      ]),
      StockTransaction.find(txFilter)
        .select(isAdmin ? '' : '-unitCost')
        .populate('product', 'name sku')
        .populate('performedBy', 'name')
        .sort({ createdAt: -1 })
        .limit(10)
        .lean(),
    ]);

    const totals = productStats[0]?.totals[0] || {
      totalProducts: 0,
      totalStockUnits: 0,
      lowStockCount: 0,
      outOfStockCount: 0,
      inventoryPurchaseValue: 0,
      inventorySellingValue: 0,
    };

    const rawByCategory = productStats[0]?.byCategory || [];

    // Omit financial fields for staff users
    const stockSummaryByCategory = isAdmin
      ? rawByCategory
      : rawByCategory.map(({ categoryId, categoryName, productCount, totalUnits }) => ({
          categoryId,
          categoryName,
          productCount,
          totalUnits,
        }));

    const salesTotals = salesStats[0] || {
      totalUnitsSold: 0,
      totalSalesRevenue: 0,
      totalRealizedProfit: 0,
    };

    const summary = {
      totalProducts: totals.totalProducts,
      totalCategories,
      totalSuppliers,
      totalStockUnits: totals.totalStockUnits,
      totalUnitsSold: salesTotals.totalUnitsSold,
      lowStockCount: totals.lowStockCount,
      outOfStockCount: totals.outOfStockCount,
      recentTransactions,
      stockSummaryByCategory,
    };

    if (isAdmin) {
      summary.inventoryPurchaseValue = roundToTwo(totals.inventoryPurchaseValue);
      summary.inventorySellingValue = roundToTwo(totals.inventorySellingValue);
      summary.totalSalesRevenue = roundToTwo(salesTotals.totalSalesRevenue);
      summary.totalRealizedProfit = roundToTwo(salesTotals.totalRealizedProfit);
    }

    return sendSuccess(res, 200, 'Dashboard summary retrieved successfully', summary);
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/v1/dashboard/low-stock
 * Returns active products that are out of stock (0) or at/below minStockThreshold,
 * sorted by lowest stock first.
 */
const getLowStockProducts = async (req, res, next) => {
  try {
    const filter = {
      status: 'active',
      $expr: { $lte: ['$currentStock', '$minStockThreshold'] },
    };

    const { skip, limit } = getPagination(req.query, 0);

    const [totalItems, products] = await Promise.all([
      Product.countDocuments(filter),
      Product.find(filter)
        .populate('category', 'name')
        .populate('supplier', 'name')
        .sort({ currentStock: 1, name: 1 })
        .skip(skip)
        .limit(limit)
        .lean(),
    ]);

    const { paginationMeta } = getPagination(req.query, totalItems);

    return sendSuccess(res, 200, 'Low stock products retrieved successfully', products, {
      pagination: paginationMeta,
    });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/v1/dashboard/recent-transactions
 * Admin sees all recent transactions; staff sees only their own.
 */
const getRecentTransactions = async (req, res, next) => {
  try {
    const limit = Math.min(50, Math.max(1, parseInt(req.query.limit, 10) || 10));
    const filter = req.user.role === 'admin' ? {} : { performedBy: req.user._id };

    const transactions = await StockTransaction.find(filter)
      .populate('product', 'name sku')
      .populate('performedBy', 'name')
      .populate('supplier', 'name')
      .sort({ createdAt: -1 })
      .limit(limit)
      .lean();

    return sendSuccess(res, 200, 'Recent transactions retrieved successfully', transactions);
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/v1/dashboard/low-stock/export?format=csv|pdf
 * Exports active low-stock & out-of-stock products sorted lowest stock first.
 * Financial columns (Purchase Price, Est. Reorder Cost) are included for Admin only.
 */
const exportLowStock = async (req, res, next) => {
  try {
    const format = (req.query.format || 'csv').toLowerCase();
    if (!['csv', 'pdf'].includes(format)) {
      return next(new AppError('Invalid export format. Use csv or pdf.', 400));
    }

    const isAdmin = req.user.role === 'admin';
    const filter = {
      status: 'active',
      $expr: { $lte: ['$currentStock', '$minStockThreshold'] },
    };

    const products = await Product.find(filter)
      .populate('category', 'name')
      .populate('supplier', 'name')
      .sort({ currentStock: 1, name: 1 })
      .lean();

    const dateStamp = new Date().toISOString().slice(0, 10);
    const filename = `low-stock-report-${dateStamp}.${format}`;

    const buildRow = (p) => {
      const suggestedReorderQty = Math.max(1, p.minStockThreshold * 2 - p.currentStock);
      const statusLabel = p.currentStock === 0 ? 'OUT OF STOCK' : 'LOW STOCK';
      const base = [
        p.sku,
        p.name,
        p.category?.name || '-',
        p.supplier?.name || '-',
        p.currentStock,
        p.minStockThreshold,
        suggestedReorderQty,
        statusLabel,
      ];
      if (isAdmin) {
        const reorderCost = roundToTwo(suggestedReorderQty * p.purchasePrice);
        base.push(p.purchasePrice.toFixed(2), reorderCost.toFixed(2));
      }
      return base;
    };

    if (format === 'csv') {
      const headers = [
        'SKU',
        'Product Name',
        'Category',
        'Supplier',
        'Current Stock',
        'Min Threshold',
        'Suggested Reorder Qty',
        'Status',
      ];
      if (isAdmin) {
        headers.push('Purchase Price', 'Est. Reorder Cost');
      }
      const csvContent = toCsv(headers, products.map(buildRow));
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      return res.status(200).send(csvContent);
    }

    const columns = [
      { label: 'SKU', width: 76 },
      { label: 'Product Name', width: 120 },
      { label: 'Category', width: 85 },
      { label: 'Supplier', width: 95 },
      { label: 'Stock', width: 45, align: 'right' },
      { label: 'Min', width: 40, align: 'right' },
      { label: 'Reorder Qty', width: 72, align: 'right', padRight: 10 },
      { label: 'Status', width: 90, padLeft: 12 },
    ];
    if (isAdmin) {
      columns.push(
        { label: 'Unit Cost', width: 68, align: 'right' },
        { label: 'Est. Cost', width: 78, align: 'right' }
      );
    }

    return streamPdfReport(res, {
      title: 'STX Inventory — Low & Out-of-Stock Report',
      filterSummary: `Active products at or below min threshold (${products.length} items)`,
      columns,
      rows: products.map(buildRow),
      filename,
    });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/v1/dashboard/analytics
 * Computes:
 *   - 30-day Burn Rate & Days-of-Stock-Left per active product
 *   - 14-day Stock Movement Velocity (daily STOCK_IN vs STOCK_OUT)
 *   - Top 5 Moving Products by 30-day STOCK_OUT volume
 */
const getAnalytics = async (req, res, next) => {
  try {
    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const fourteenDaysAgo = new Date();
    fourteenDaysAgo.setUTCHours(0, 0, 0, 0);
    fourteenDaysAgo.setUTCDate(fourteenDaysAgo.getUTCDate() - 13);

    const [out30dAgg, velocity14dAgg, activeProducts] = await Promise.all([
      StockTransaction.aggregate([
        { $match: { type: 'STOCK_OUT', createdAt: { $gte: thirtyDaysAgo } } },
        {
          $group: {
            _id: '$product',
            totalOut30d: { $sum: '$quantity' },
            productName: { $first: '$productName' },
            productSku: { $first: '$productSku' },
          },
        },
        { $sort: { totalOut30d: -1 } },
      ]),
      StockTransaction.aggregate([
        {
          $match: {
            type: { $in: ['STOCK_IN', 'STOCK_OUT'] },
            createdAt: { $gte: fourteenDaysAgo },
          },
        },
        {
          $group: {
            _id: {
              date: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
              type: '$type',
            },
            totalUnits: { $sum: '$quantity' },
          },
        },
      ]),
      Product.find({ status: 'active' })
        .select('_id name sku currentStock minStockThreshold unit')
        .lean(),
    ]);

    // Map 30-day outbound totals by productId
    const outMap = new Map();
    out30dAgg.forEach((item) => {
      outMap.set(String(item._id), item.totalOut30d);
    });

    const productRunways = activeProducts.map((p) => {
      const totalOut30d = outMap.get(String(p._id)) || 0;
      const avgDailyOut = roundToTwo(totalOut30d / 30);
      const daysOfStockLeft = avgDailyOut > 0 ? Math.floor(p.currentStock / avgDailyOut) : null;

      let stockoutRisk = 'healthy';
      if (p.currentStock === 0 || (daysOfStockLeft !== null && daysOfStockLeft <= 3)) {
        stockoutRisk = 'critical';
      } else if (daysOfStockLeft !== null && daysOfStockLeft <= 7) {
        stockoutRisk = 'warning';
      }

      return {
        productId: p._id,
        sku: p.sku,
        name: p.name,
        currentStock: p.currentStock,
        avgDailyOut,
        daysOfStockLeft,
        stockoutRisk,
      };
    });

    // Top 5 moving products (last 30d STOCK_OUT)
    const topMovingProducts = out30dAgg.slice(0, 5).map((item) => ({
      productId: item._id,
      productName: item.productName,
      productSku: item.productSku,
      totalOut30d: item.totalOut30d,
      avgDailyOut: roundToTwo(item.totalOut30d / 30),
    }));

    // Build continuous 14-day series
    const velocityMap = new Map();
    velocity14dAgg.forEach((entry) => {
      const date = entry._id.date;
      if (!velocityMap.has(date)) {
        velocityMap.set(date, { date, stockIn: 0, stockOut: 0 });
      }
      const row = velocityMap.get(date);
      if (entry._id.type === 'STOCK_IN') row.stockIn = entry.totalUnits;
      if (entry._id.type === 'STOCK_OUT') row.stockOut = entry.totalUnits;
    });

    const velocity14d = [];
    for (let i = 0; i < 14; i++) {
      const d = new Date(fourteenDaysAgo.getTime() + i * 24 * 60 * 60 * 1000);
      const key = d.toISOString().slice(0, 10);
      velocity14d.push(velocityMap.get(key) || { date: key, stockIn: 0, stockOut: 0 });
    }

    return sendSuccess(res, 200, 'Smart analytics retrieved successfully', {
      productRunways,
      velocity14d,
      topMovingProducts,
    });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  getSummary,
  getLowStockProducts,
  getRecentTransactions,
  exportLowStock,
  getAnalytics,
};

