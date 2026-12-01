/**
 * controllers/supplierController.js
 *
 * CRUD operations for suppliers.
 *   - GET    /api/v1/suppliers     (auth, any role)
 *   - GET    /api/v1/suppliers/:id (auth, any role)
 *   - POST   /api/v1/suppliers     (admin)
 *   - PUT    /api/v1/suppliers/:id (admin)
 *   - DELETE /api/v1/suppliers/:id (admin — hard delete only if unreferenced)
 */

const mongoose = require('mongoose');
const Supplier = require('../models/Supplier');
const Product = require('../models/Product');
const AppError = require('../utils/AppError');
const { sendSuccess } = require('../utils/apiResponse');
const { getPagination } = require('../utils/pagination');
const { escapeRegex } = require('../middleware/validationMiddleware');
const logger = require('../utils/logger');

const ALLOWED_SORT_FIELDS = ['name', 'status', 'createdAt'];

// Helper to whitelist nested address and companyDetails objects
const pickAddress = (addr) => {
  if (!addr || typeof addr !== 'object') return undefined;
  return {
    street: addr.street,
    city: addr.city,
    state: addr.state,
    postalCode: addr.postalCode,
    country: addr.country,
  };
};

const pickCompanyDetails = (cd) => {
  if (!cd || typeof cd !== 'object') return undefined;
  return {
    companyName: cd.companyName,
    taxId: cd.taxId,
    website: cd.website,
  };
};

/**
 * GET /api/v1/suppliers
 */
const getSuppliers = async (req, res, next) => {
  try {
    const { search, status, sortBy = 'name', order = 'asc' } = req.query;

    const filter = {};
    if (search && search.trim()) {
      const regex = new RegExp(escapeRegex(search.trim()), 'i');
      filter.$or = [{ name: regex }, { contactPerson: regex }, { email: regex }];
    }
    if (status && ['active', 'inactive'].includes(status)) {
      filter.status = status;
    }

    const sortField = ALLOWED_SORT_FIELDS.includes(sortBy) ? sortBy : 'name';
    const sortOrder = order === 'desc' ? -1 : 1;

    const { skip, limit } = getPagination(req.query, 0);

    const [totalItems, suppliers] = await Promise.all([
      Supplier.countDocuments(filter),
      Supplier.find(filter)
        .sort({ [sortField]: sortOrder })
        .skip(skip)
        .limit(limit)
        .lean(),
    ]);

    const { paginationMeta } = getPagination(req.query, totalItems);

    return sendSuccess(res, 200, 'Suppliers retrieved successfully', suppliers, {
      pagination: paginationMeta,
    });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/v1/suppliers/:id
 */
const getSupplierById = async (req, res, next) => {
  try {
    const supplier = await Supplier.findById(req.params.id).lean();
    if (!supplier) {
      return next(new AppError('Supplier not found', 404));
    }
    return sendSuccess(res, 200, 'Supplier retrieved successfully', supplier);
  } catch (err) {
    next(err);
  }
};

/**
 * POST /api/v1/suppliers
 */
const createSupplier = async (req, res, next) => {
  try {
    const { name, contactPerson, email, phone, address, companyDetails, status } = req.body;

    const existingName = await Supplier.findOne({ name: name.trim() })
      .collation({ locale: 'en', strength: 2 })
      .lean();
    if (existingName) {
      return next(new AppError('A supplier with this name already exists.', 409));
    }

    if (email) {
      const existingEmail = await Supplier.findOne({ email: email.toLowerCase().trim() }).lean();
      if (existingEmail) {
        return next(new AppError('A supplier with this email already exists.', 409));
      }
    }

    const supplier = await Supplier.create({
      name,
      contactPerson,
      email,
      phone,
      address: pickAddress(address),
      companyDetails: pickCompanyDetails(companyDetails),
      status,
    });

    logger.info(`Admin (${req.user._id}) created supplier: id=${supplier._id}, name=${supplier.name}`);
    return sendSuccess(res, 201, 'Supplier created successfully', supplier);
  } catch (err) {
    next(err);
  }
};

/**
 * PUT /api/v1/suppliers/:id
 */
const updateSupplier = async (req, res, next) => {
  try {
    const { name, contactPerson, email, phone, address, companyDetails, status } = req.body;

    const supplier = await Supplier.findById(req.params.id);
    if (!supplier) {
      return next(new AppError('Supplier not found', 404));
    }

    if (name !== undefined) {
      const existingName = await Supplier.findOne({
        name: name.trim(),
        _id: { $ne: supplier._id },
      })
        .collation({ locale: 'en', strength: 2 })
        .lean();
      if (existingName) {
        return next(new AppError('A supplier with this name already exists.', 409));
      }
      supplier.name = name;
    }

    if (email !== undefined) {
      const normalized = email.toLowerCase().trim();
      const existingEmail = await Supplier.findOne({
        email: normalized,
        _id: { $ne: supplier._id },
      }).lean();
      if (existingEmail) {
        return next(new AppError('A supplier with this email already exists.', 409));
      }
      supplier.email = normalized;
    }

    if (contactPerson !== undefined) supplier.contactPerson = contactPerson;
    if (phone !== undefined) supplier.phone = phone;
    if (address !== undefined) supplier.address = pickAddress(address);
    if (companyDetails !== undefined) supplier.companyDetails = pickCompanyDetails(companyDetails);
    if (status !== undefined) supplier.status = status;

    await supplier.save();
    logger.info(`Admin (${req.user._id}) updated supplier: id=${supplier._id}`);

    return sendSuccess(res, 200, 'Supplier updated successfully', supplier);
  } catch (err) {
    next(err);
  }
};

/**
 * DELETE /api/v1/suppliers/:id
 * Hard-deletes ONLY if unreferenced by ANY product (including archived)
 * and ANY StockTransaction.
 */
const deleteSupplier = async (req, res, next) => {
  try {
    const supplier = await Supplier.findById(req.params.id);
    if (!supplier) {
      return next(new AppError('Supplier not found', 404));
    }

    const StockTransaction = mongoose.models.StockTransaction;
    const [productRef, txRef] = await Promise.all([
      Product.exists({ supplier: supplier._id }),
      StockTransaction ? StockTransaction.exists({ supplier: supplier._id }) : Promise.resolve(null),
    ]);

    if (productRef || txRef) {
      return next(
        new AppError(
          'Supplier is referenced by products or stock transactions. Set its status to "inactive" instead.',
          409
        )
      );
    }

    await Supplier.findByIdAndDelete(supplier._id);
    logger.info(`Admin (${req.user._id}) deleted supplier: id=${supplier._id}`);

    return sendSuccess(res, 200, 'Supplier deleted successfully');
  } catch (err) {
    next(err);
  }
};

module.exports = {
  getSuppliers,
  getSupplierById,
  createSupplier,
  updateSupplier,
  deleteSupplier,
};

