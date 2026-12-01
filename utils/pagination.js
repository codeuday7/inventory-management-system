/**
 * utils/pagination.js
 *
 * Reusable pagination helper.
 *
 * How pagination works in this API:
 *   - Client sends ?page=2&limit=20 as query parameters.
 *   - We calculate how many documents to skip: skip = (page - 1) * limit
 *   - We run the DB query with .skip(skip).limit(limit)
 *   - We also run a count query to find totalItems.
 *   - We return a "pagination" object alongside the data array.
 *
 * Response pagination shape:
 *   {
 *     "page": 2,
 *     "limit": 20,
 *     "totalItems": 53,
 *     "totalPages": 3
 *   }
 *
 * Defaults: page=1, limit=10, maximum limit=100.
 */

/**
 * Parse and validate pagination query parameters, and build the meta object.
 *
 * @param {object} query      - Express req.query object.
 * @param {number} totalItems - Total number of documents matching the filter
 *                              (from a separate count query).
 * @returns {{
 *   skip: number,
 *   limit: number,
 *   page: number,
 *   paginationMeta: { page: number, limit: number, totalItems: number, totalPages: number }
 * }}
 *
 * Usage in a controller:
 *   const total = await Product.countDocuments(filter);
 *   const { skip, limit, page, paginationMeta } = getPagination(req.query, total);
 *   const products = await Product.find(filter).skip(skip).limit(limit);
 *   return sendSuccess(res, 200, 'Products retrieved', products, { pagination: paginationMeta });
 */
const getPagination = (query, totalItems) => {
  // Parse page; ensure it is at least 1
  const page = Math.max(1, parseInt(query.page, 10) || 1);

  // Parse limit; cap between 1 and 100
  const limit = Math.min(100, Math.max(1, parseInt(query.limit, 10) || 10));

  // Number of documents to skip to reach the requested page
  const skip = (page - 1) * limit;

  // Total pages needed to show all matching documents
  const totalPages = totalItems === 0 ? 1 : Math.ceil(totalItems / limit);

  return {
    skip,
    limit,
    page,
    paginationMeta: {
      page,
      limit,
      totalItems,
      totalPages,
    },
  };
};

module.exports = { getPagination };

