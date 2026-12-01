/**
 * controllers/stockController.js
 *
 * Thin controller for stock operations.
 * All business logic and MongoDB transactions live in services/stockService.js.
 *
 *   - POST /api/v1/stock/in     (admin, staff)
 *   - POST /api/v1/stock/out    (admin, staff)
 *   - POST /api/v1/stock/adjust (admin only)
 */

const stockService = require('../services/stockService');
const { sendSuccess } = require('../utils/apiResponse');

/**
 * POST /api/v1/stock/in
 */
const stockIn = async (req, res, next) => {
  try {
    const { productId, quantity, supplierId, unitCost, reference, reason } = req.body;

    const result = await stockService.stockIn({
      productId,
      quantity,
      supplierId,
      unitCost,
      reference,
      reason,
      userId: req.user._id,
    });

    return sendSuccess(res, 201, 'Stock added successfully', result);
  } catch (err) {
    next(err);
  }
};

/**
 * POST /api/v1/stock/out
 */
const stockOut = async (req, res, next) => {
  try {
    const { productId, quantity, reason, reference, unitSellingPrice } = req.body;

    const result = await stockService.stockOut({
      productId,
      quantity,
      reason,
      reference,
      unitSellingPrice,
      userId: req.user._id,
    });

    return sendSuccess(res, 201, 'Stock removed successfully', result);
  } catch (err) {
    next(err);
  }
};

/**
 * POST /api/v1/stock/adjust
 */
const adjustStock = async (req, res, next) => {
  try {
    const { productId, newQuantity, reason } = req.body;

    const result = await stockService.adjustStock({
      productId,
      newQuantity,
      reason,
      userId: req.user._id,
    });

    return sendSuccess(res, 201, 'Stock adjusted successfully', result);
  } catch (err) {
    next(err);
  }
};

module.exports = {
  stockIn,
  stockOut,
  adjustStock,
};

