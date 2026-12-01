/**
 * controllers/productController.js
 *
 * Product management endpoints:
 *   - GET    /api/v1/products             (auth, any role — search, filter, sort, paginate)
 *   - GET    /api/v1/products/:id         (auth, any role)
 *   - POST   /api/v1/products             (admin — always starts at currentStock: 0)
 *   - PUT    /api/v1/products/:id         (admin — never modifies currentStock)
 *   - DELETE /api/v1/products/:id         (admin — archives product)
 *   - PATCH  /api/v1/products/:id/restore (admin — restores archived product to active)
 */

const mongoose = require('mongoose');
const Product = require('../models/Product');
const Category = require('../models/Category');
const Supplier = require('../models/Supplier');
const AppError = require('../utils/AppError');
const { sendSuccess } = require('../utils/apiResponse');
const { getPagination } = require('../utils/pagination');
const { escapeRegex } = require('../middleware/validationMiddleware');
const logger = require('../utils/logger');

const ALLOWED_SORT_FIELDS = ['name', 'sellingPrice', 'purchasePrice', 'createdAt', 'currentStock'];

/**
 * Helper to verify that a referenced Category exists and is active.
 */
const ensureActiveCategory = async (categoryId) => {
  const category = await Category.findById(categoryId).lean();
  if (!category) {
    throw new AppError('Referenced category does not exist.', 400);
  }
  if (category.status !== 'active') {
    throw new AppError('Cannot assign an inactive category to a product.', 400);
  }
};

/**
 * Helper to verify that a referenced Supplier exists and is active.
 */
const ensureActiveSupplier = async (supplierId) => {
  const supplier = await Supplier.findById(supplierId).lean();
  if (!supplier) {
    throw new AppError('Referenced supplier does not exist.', 400);
  }
  if (supplier.status !== 'active') {
    throw new AppError('Cannot assign an inactive supplier to a product.', 400);
  }
};

/**
 * GET /api/v1/products
 */
const getProducts = async (req, res, next) => {
  try {
    const {
      search,
      category,
      supplier,
      stockStatus,
      status = 'active',
      sortBy = 'createdAt',
      order = 'desc',
    } = req.query;

    const filter = {};

    // Status filter: only admins can view archived or all products
    if (req.user.role === 'admin') {
      if (status === 'archived') {
        filter.status = 'archived';
      } else if (status === 'all') {
        // no status filter — include both active and archived
      } else {
        filter.status = 'active';
      }
    } else {
      filter.status = 'active';
    }

    // Search by name or SKU (regex escaped)
    if (search && search.trim()) {
      const regex = new RegExp(escapeRegex(search.trim()), 'i');
      filter.$or = [{ name: regex }, { sku: regex }];
    }

    // Category filter
    if (category) {
      if (!mongoose.Types.ObjectId.isValid(category)) {
        return next(new AppError('Invalid category ID format', 400));
      }
      filter.category = category;
    }

    // Supplier filter
    if (supplier) {
      if (!mongoose.Types.ObjectId.isValid(supplier)) {
        return next(new AppError('Invalid supplier ID format', 400));
      }
      filter.supplier = supplier;
    }

    // Stock status filter (Section 2 exact definitions)
    if (stockStatus === 'out_of_stock') {
      filter.currentStock = 0;
    } else if (stockStatus === 'low_stock') {
      filter.$expr = {
        $and: [
          { $gt: ['$currentStock', 0] },
          { $lte: ['$currentStock', '$minStockThreshold'] },
        ],
      };
    } else if (stockStatus === 'in_stock') {
      filter.$expr = { $gt: ['$currentStock', '$minStockThreshold'] };
    }

    const sortField = ALLOWED_SORT_FIELDS.includes(sortBy) ? sortBy : 'createdAt';
    const sortOrder = order === 'asc' ? 1 : -1;

    const { skip, limit } = getPagination(req.query, 0);

    const [totalItems, products] = await Promise.all([
      Product.countDocuments(filter),
      Product.find(filter)
        .populate('category', 'name status')
        .populate('supplier', 'name status')
        .sort({ [sortField]: sortOrder })
        .skip(skip)
        .limit(limit)
        .lean(),
    ]);

    const { paginationMeta } = getPagination(req.query, totalItems);

    return sendSuccess(res, 200, 'Products retrieved successfully', products, {
      pagination: paginationMeta,
    });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/v1/products/:id
 */
const getProductById = async (req, res, next) => {
  try {
    const product = await Product.findById(req.params.id)
      .populate('category', 'name status')
      .populate('supplier', 'name status')
      .lean();

    if (!product) {
      return next(new AppError('Product not found', 404));
    }

    return sendSuccess(res, 200, 'Product retrieved successfully', product);
  } catch (err) {
    next(err);
  }
};

/**
 * POST /api/v1/products
 * Always creates product with currentStock = 0.
 */
const createProduct = async (req, res, next) => {
  try {
    // Whitelist allowed fields (currentStock is intentionally excluded)
    const {
      name,
      sku,
      description,
      category,
      supplier,
      purchasePrice,
      sellingPrice,
      minStockThreshold,
      unit,
    } = req.body;

    // Verify category is active
    await ensureActiveCategory(category);

    // Verify supplier is active if provided
    if (supplier) {
      await ensureActiveSupplier(supplier);
    }

    const normalizedSku = sku.trim().toUpperCase();
    const existingSku = await Product.findOne({ sku: normalizedSku }).lean();
    if (existingSku) {
      return next(new AppError('A product with this SKU already exists.', 409));
    }

    const product = await Product.create({
      name,
      sku: normalizedSku,
      description,
      category,
      supplier: supplier || undefined,
      purchasePrice,
      sellingPrice,
      minStockThreshold,
      unit,
      currentStock: 0, // Always 0 on creation; stock arrives via Stock In
    });

    await product.populate([
      { path: 'category', select: 'name status' },
      { path: 'supplier', select: 'name status' },
    ]);

    logger.info(`Admin (${req.user._id}) created product: id=${product._id}, sku=${product.sku}`);
    return sendSuccess(res, 201, 'Product created successfully', product);
  } catch (err) {
    next(err);
  }
};

/**
 * PUT /api/v1/products/:id
 * Updates product metadata. Never modifies currentStock.
 */
const updateProduct = async (req, res, next) => {
  try {
    const {
      name,
      sku,
      description,
      category,
      supplier,
      purchasePrice,
      sellingPrice,
      minStockThreshold,
      unit,
    } = req.body;

    const product = await Product.findById(req.params.id);
    if (!product) {
      return next(new AppError('Product not found', 404));
    }

    if (category !== undefined) {
      await ensureActiveCategory(category);
      product.category = category;
    }

    if (supplier !== undefined) {
      if (supplier === null || supplier === '') {
        product.supplier = undefined;
      } else {
        await ensureActiveSupplier(supplier);
        product.supplier = supplier;
      }
    }

    if (sku !== undefined) {
      const normalizedSku = sku.trim().toUpperCase();
      const existingSku = await Product.findOne({
        sku: normalizedSku,
        _id: { $ne: product._id },
      }).lean();
      if (existingSku) {
        return next(new AppError('A product with this SKU already exists.', 409));
      }
      product.sku = normalizedSku;
    }

    if (name !== undefined) product.name = name;
    if (description !== undefined) product.description = description;
    if (purchasePrice !== undefined) product.purchasePrice = purchasePrice;
    if (sellingPrice !== undefined) product.sellingPrice = sellingPrice;
    if (minStockThreshold !== undefined) product.minStockThreshold = minStockThreshold;
    if (unit !== undefined) product.unit = unit;

    await product.save();

    await product.populate([
      { path: 'category', select: 'name status' },
      { path: 'supplier', select: 'name status' },
    ]);

    logger.info(`Admin (${req.user._id}) updated product: id=${product._id}`);
    return sendSuccess(res, 200, 'Product updated successfully', product);
  } catch (err) {
    next(err);
  }
};

/**
 * DELETE /api/v1/products/:id
 * Archives a product (soft delete: status = "archived").
 */
const archiveProduct = async (req, res, next) => {
  try {
    const product = await Product.findById(req.params.id);
    if (!product) {
      return next(new AppError('Product not found', 404));
    }

    product.status = 'archived';
    await product.save();

    logger.info(`Admin (${req.user._id}) archived product: id=${product._id}, sku=${product.sku}`);
    return sendSuccess(res, 200, 'Product archived successfully', product);
  } catch (err) {
    next(err);
  }
};

/**
 * PATCH /api/v1/products/:id/restore
 * Restores an archived product back to active status.
 */
const restoreProduct = async (req, res, next) => {
  try {
    const product = await Product.findById(req.params.id);
    if (!product) {
      return next(new AppError('Product not found', 404));
    }

    product.status = 'active';
    await product.save();

    logger.info(`Admin (${req.user._id}) restored product: id=${product._id}, sku=${product.sku}`);
    return sendSuccess(res, 200, 'Product restored successfully', product);
  } catch (err) {
    next(err);
  }
};

module.exports = {
  getProducts,
  getProductById,
  createProduct,
  updateProduct,
  archiveProduct,
  restoreProduct,
};

