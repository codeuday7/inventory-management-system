/**
 * services/stockService.js
 *
 * Centralised business logic for ALL stock quantity changes.
 * Controllers call this service; it NEVER touches req or res.
 *
 * Guarantees:
 *   1. Atomicity: every operation updates Product.currentStock AND inserts a
 *      StockTransaction inside a MongoDB multi-document transaction
 *      (session.withTransaction). Either both succeed or both roll back.
 *   2. No negative stock / overselling: Stock Out uses a conditional atomic
 *      filter { currentStock: { $gte: quantity } } inside findOneAndUpdate.
 *   3. Concurrent adjustment safety: Stock Adjustment reads currentStock and
 *      writes conditionally with { currentStock: readValue }, retrying up to
 *      3 times if another request changed stock in between.
 */

const mongoose = require('mongoose');
const Product = require('../models/Product');
const Supplier = require('../models/Supplier');
const StockTransaction = require('../models/StockTransaction');
const AppError = require('../utils/AppError');
const logger = require('../utils/logger');

const formatProductSummary = (product) => ({
  id: product._id,
  name: product.name,
  sku: product.sku,
  currentStock: product.currentStock,
});

/**
 * Helper: distinguish "not found" vs "archived" when an active-product
 * findOneAndUpdate returns null.
 */
const diagnoseInactiveOrMissingProduct = async (productId, session) => {
  const product = await Product.findById(productId).session(session);
  if (!product) {
    throw new AppError('Product not found', 404);
  }
  if (product.status === 'archived') {
    throw new AppError('Cannot perform stock operations on an archived product.', 409);
  }
  return product;
};

/**
 * Stock In — increases currentStock by quantity and records STOCK_IN transaction.
 */
const stockIn = async ({
  productId,
  quantity,
  supplierId,
  unitCost,
  reference,
  reason,
  userId,
}) => {
  const session = await mongoose.startSession();
  let result;

  try {
    await session.withTransaction(async () => {
      // If a supplierId is provided, verify it exists
      if (supplierId) {
        const supplierExists = await Supplier.findById(supplierId).session(session);
        if (!supplierExists) {
          throw new AppError('Referenced supplier not found', 404);
        }
      }

      // Atomic increment on active product
      const updatedProduct = await Product.findOneAndUpdate(
        { _id: productId, status: 'active' },
        { $inc: { currentStock: quantity } },
        { new: true, session }
      );

      if (!updatedProduct) {
        await diagnoseInactiveOrMissingProduct(productId, session);
      }

      const newStock = updatedProduct.currentStock;
      const previousStock = newStock - quantity;
      const effectiveUnitCost =
        unitCost !== undefined
          ? Math.round(Number(unitCost) * 100) / 100
          : updatedProduct.purchasePrice;
      const totalValue = Math.round(quantity * effectiveUnitCost * 100) / 100;

      const [transaction] = await StockTransaction.create(
        [
          {
            product: updatedProduct._id,
            productName: updatedProduct.name,
            productSku: updatedProduct.sku,
            type: 'STOCK_IN',
            quantity,
            previousStock,
            newStock,
            unitCost: effectiveUnitCost,
            totalValue,
            reason: reason || undefined,
            reference: reference || undefined,
            supplier: supplierId || undefined,
            performedBy: userId,
          },
        ],
        { session }
      );

      result = {
        transaction,
        product: formatProductSummary(updatedProduct),
      };

      logger.info(
        `STOCK_IN: sku=${updatedProduct.sku}, qty=${quantity}, prev=${previousStock}, new=${newStock}, user=${userId}`
      );
    });

    return result;
  } finally {
    await session.endSession();
  }
};

/**
 * Stock Out — decreases currentStock by quantity if sufficient stock exists.
 * Conditional $gte filter prevents overselling even under concurrent requests.
 */
const stockOut = async ({ productId, quantity, reason, reference, unitSellingPrice, userId }) => {
  const session = await mongoose.startSession();
  let result;

  try {
    await session.withTransaction(async () => {
      // Atomic conditional decrement: only matches if active AND currentStock >= quantity
      const updatedProduct = await Product.findOneAndUpdate(
        {
          _id: productId,
          status: 'active',
          currentStock: { $gte: quantity },
        },
        { $inc: { currentStock: -quantity } },
        { new: true, session }
      );

      if (!updatedProduct) {
        const product = await diagnoseInactiveOrMissingProduct(productId, session);
        throw new AppError(
          `Insufficient stock. Available quantity: ${product.currentStock}`,
          409
        );
      }

      const newStock = updatedProduct.currentStock;
      const previousStock = newStock + quantity;
      const hasCustomPrice =
        unitSellingPrice !== undefined && unitSellingPrice !== null && unitSellingPrice !== '';
      const effectiveSellingPrice = hasCustomPrice
        ? Math.round(Number(unitSellingPrice) * 100) / 100
        : updatedProduct.sellingPrice;
      const snapshotUnitCost = updatedProduct.purchasePrice;
      const totalValue = Math.round(quantity * effectiveSellingPrice * 100) / 100;

      const [transaction] = await StockTransaction.create(
        [
          {
            product: updatedProduct._id,
            productName: updatedProduct.name,
            productSku: updatedProduct.sku,
            type: 'STOCK_OUT',
            quantity,
            previousStock,
            newStock,
            unitCost: snapshotUnitCost,
            unitSellingPrice: effectiveSellingPrice,
            totalValue,
            reason,
            reference: reference || undefined,
            performedBy: userId,
          },
        ],
        { session }
      );

      result = {
        transaction,
        product: formatProductSummary(updatedProduct),
      };

      logger.info(
        `STOCK_OUT: sku=${updatedProduct.sku}, qty=${quantity}, prev=${previousStock}, new=${newStock}, user=${userId}`
      );
    });

    return result;
  } finally {
    await session.endSession();
  }
};

/**
 * Stock Adjustment (Admin only) — sets currentStock to an audited physical count.
 * Uses optimistic concurrency control (conditional filter on read currentStock)
 * with up to 3 retries to prevent concurrent adjustments from overwriting each other.
 */
const adjustStock = async ({ productId, newQuantity, reason, userId }) => {
  const session = await mongoose.startSession();
  let result;
  const MAX_RETRIES = 3;

  try {
    await session.withTransaction(async () => {
      let updatedProduct = null;
      let previousStock = 0;

      for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
        const product = await diagnoseInactiveOrMissingProduct(productId, session);

        if (newQuantity === product.currentStock) {
          throw new AppError('New quantity is equal to current stock. No adjustment needed.', 400);
        }

        // Conditional update: fails if another request changed currentStock since our read
        const candidate = await Product.findOneAndUpdate(
          {
            _id: productId,
            status: 'active',
            currentStock: product.currentStock,
          },
          { $set: { currentStock: newQuantity } },
          { new: true, session }
        );

        if (candidate) {
          updatedProduct = candidate;
          previousStock = product.currentStock;
          break;
        }
      }

      if (!updatedProduct) {
        throw new AppError(
          'Concurrent stock modification conflict after multiple retries. Please try again.',
          409
        );
      }

      const newStock = updatedProduct.currentStock;
      const quantity = Math.abs(newStock - previousStock);

      const [transaction] = await StockTransaction.create(
        [
          {
            product: updatedProduct._id,
            productName: updatedProduct.name,
            productSku: updatedProduct.sku,
            type: 'ADJUSTMENT',
            quantity,
            previousStock,
            newStock,
            reason,
            performedBy: userId,
          },
        ],
        { session }
      );

      result = {
        transaction,
        product: formatProductSummary(updatedProduct),
      };

      logger.info(
        `ADJUSTMENT: sku=${updatedProduct.sku}, prev=${previousStock}, new=${newStock}, diff=${quantity}, user=${userId}`
      );
    });

    return result;
  } finally {
    await session.endSession();
  }
};

module.exports = {
  stockIn,
  stockOut,
  adjustStock,
};

