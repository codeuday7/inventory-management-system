/**
 * controllers/categoryController.js
 *
 * CRUD operations for product categories.
 *   - GET    /api/v1/categories     (auth, any role)
 *   - GET    /api/v1/categories/:id (auth, any role)
 *   - POST   /api/v1/categories     (admin)
 *   - PUT    /api/v1/categories/:id (admin)
 *   - DELETE /api/v1/categories/:id (admin — hard delete only if no active products reference it)
 */

const Category = require('../models/Category');
const Product = require('../models/Product');
const AppError = require('../utils/AppError');
const { sendSuccess } = require('../utils/apiResponse');
const { getPagination } = require('../utils/pagination');
const { escapeRegex } = require('../middleware/validationMiddleware');
const logger = require('../utils/logger');

const ALLOWED_SORT_FIELDS = ['name', 'status', 'createdAt'];

/**
 * GET /api/v1/categories
 */
const getCategories = async (req, res, next) => {
  try {
    const { search, status, sortBy = 'name', order = 'asc' } = req.query;

    const filter = {};
    if (search && search.trim()) {
      const regex = new RegExp(escapeRegex(search.trim()), 'i');
      filter.$or = [{ name: regex }, { description: regex }];
    }
    if (status && ['active', 'inactive'].includes(status)) {
      filter.status = status;
    }

    const sortField = ALLOWED_SORT_FIELDS.includes(sortBy) ? sortBy : 'name';
    const sortOrder = order === 'desc' ? -1 : 1;

    const { skip, limit } = getPagination(req.query, 0);

    const [totalItems, categories] = await Promise.all([
      Category.countDocuments(filter),
      Category.find(filter)
        .sort({ [sortField]: sortOrder })
        .skip(skip)
        .limit(limit)
        .lean(),
    ]);

    const { paginationMeta } = getPagination(req.query, totalItems);

    return sendSuccess(res, 200, 'Categories retrieved successfully', categories, {
      pagination: paginationMeta,
    });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/v1/categories/:id
 */
const getCategoryById = async (req, res, next) => {
  try {
    const category = await Category.findById(req.params.id).lean();
    if (!category) {
      return next(new AppError('Category not found', 404));
    }
    return sendSuccess(res, 200, 'Category retrieved successfully', category);
  } catch (err) {
    next(err);
  }
};

/**
 * POST /api/v1/categories
 */
const createCategory = async (req, res, next) => {
  try {
    const { name, description, status } = req.body;

    // Case-insensitive duplicate check using collation strength 2
    const existing = await Category.findOne({ name: name.trim() })
      .collation({ locale: 'en', strength: 2 })
      .lean();
    if (existing) {
      return next(new AppError('A category with this name already exists.', 409));
    }

    const category = await Category.create({ name, description, status });
    logger.info(`Admin (${req.user._id}) created category: id=${category._id}, name=${category.name}`);

    return sendSuccess(res, 201, 'Category created successfully', category);
  } catch (err) {
    next(err);
  }
};

/**
 * PUT /api/v1/categories/:id
 */
const updateCategory = async (req, res, next) => {
  try {
    const { name, description, status } = req.body;

    const category = await Category.findById(req.params.id);
    if (!category) {
      return next(new AppError('Category not found', 404));
    }

    if (name !== undefined) {
      const existing = await Category.findOne({
        name: name.trim(),
        _id: { $ne: category._id },
      })
        .collation({ locale: 'en', strength: 2 })
        .lean();
      if (existing) {
        return next(new AppError('A category with this name already exists.', 409));
      }
      category.name = name;
    }

    if (description !== undefined) category.description = description;
    if (status !== undefined) category.status = status;

    await category.save();
    logger.info(`Admin (${req.user._id}) updated category: id=${category._id}`);

    return sendSuccess(res, 200, 'Category updated successfully', category);
  } catch (err) {
    next(err);
  }
};

/**
 * DELETE /api/v1/categories/:id
 * Hard-deletes the category ONLY if no non-archived products reference it.
 */
const deleteCategory = async (req, res, next) => {
  try {
    const category = await Category.findById(req.params.id);
    if (!category) {
      return next(new AppError('Category not found', 404));
    }

    // Per Section 2: a category is referenced if any non-archived product uses it
    const activeProductRef = await Product.exists({
      category: category._id,
      status: { $ne: 'archived' },
    });

    if (activeProductRef) {
      return next(
        new AppError(
          'Category is referenced by active products. Set its status to "inactive" instead.',
          409
        )
      );
    }

    await Category.findByIdAndDelete(category._id);
    logger.info(`Admin (${req.user._id}) deleted category: id=${category._id}`);

    return sendSuccess(res, 200, 'Category deleted successfully');
  } catch (err) {
    next(err);
  }
};

module.exports = {
  getCategories,
  getCategoryById,
  createCategory,
  updateCategory,
  deleteCategory,
};

