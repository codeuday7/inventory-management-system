/**
 * scripts/concurrencyTest.js
 *
 * Tests that concurrent Stock Out requests can NEVER oversell or produce
 * negative stock.
 *
 * How it works:
 *   1. Logs in as an admin (reads credentials from CLI args or .env).
 *   2. Creates a temporary category and product (starting at stock 0).
 *   3. Stocks In 10 units.
 *   4. Fires 20 parallel Stock Out requests of quantity 1 at the exact same time.
 *   5. Verifies:
 *        - Exactly 10 requests succeed (201)
 *        - Exactly 10 requests fail with 409 (Insufficient stock)
 *        - Final product currentStock is 0
 *        - Exactly 10 STOCK_OUT transactions exist for the product
 *
 * Usage (with server already running):
 *   node scripts/concurrencyTest.js <adminEmail> <adminPassword> [baseUrl]
 * Or via environment variables:
 *   CONCURRENCY_EMAIL=... CONCURRENCY_PASSWORD=... node scripts/concurrencyTest.js
 */

require('dotenv').config();

const BASE_URL = process.argv[4] || process.env.CONCURRENCY_BASE_URL || 'http://localhost:5000/api/v1';
const EMAIL = process.argv[2] || process.env.CONCURRENCY_EMAIL || process.env.ADMIN_EMAIL;
const PASSWORD = process.argv[3] || process.env.CONCURRENCY_PASSWORD || process.env.ADMIN_PASSWORD;

const INITIAL_STOCK = 10;
const PARALLEL_REQUESTS = 20;

const apiRequest = async (method, path, body = null, token = null) => {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${BASE_URL}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });

  const data = await res.json().catch(() => ({}));
  return { status: res.status, data };
};

const run = async () => {
  if (!EMAIL || !PASSWORD) {
    console.error(
      'Usage: node scripts/concurrencyTest.js <adminEmail> <adminPassword> [baseUrl]\n' +
        'Or set CONCURRENCY_EMAIL and CONCURRENCY_PASSWORD in your environment.'
    );
    process.exit(1);
  }

  console.log(`\n=== Concurrency Test (${PARALLEL_REQUESTS} parallel Stock Out of qty=1 vs stock=${INITIAL_STOCK}) ===`);
  console.log(`Target API: ${BASE_URL}\n`);

  // 1. Login
  const loginRes = await apiRequest('POST', '/auth/login', { email: EMAIL, password: PASSWORD });
  if (loginRes.status !== 200 || !loginRes.data?.data?.token) {
    console.error('Login failed:', loginRes.status, loginRes.data);
    process.exit(1);
  }
  const token = loginRes.data.data.token;
  console.log('1. Logged in successfully.');

  const tag = Date.now();

  // 2. Create temporary category & product
  const catRes = await apiRequest(
    'POST',
    '/categories',
    { name: `ConcurrencyCat-${tag}`, description: 'Temporary category for concurrency test' },
    token
  );
  if (catRes.status !== 201) {
    console.error('Failed to create test category:', catRes.status, catRes.data);
    process.exit(1);
  }
  const categoryId = catRes.data.data._id;

  const prodRes = await apiRequest(
    'POST',
    '/products',
    {
      name: `Concurrency Product ${tag}`,
      sku: `CONC-${tag}`,
      category: categoryId,
      purchasePrice: 10,
      sellingPrice: 15,
    },
    token
  );
  if (prodRes.status !== 201) {
    console.error('Failed to create test product:', prodRes.status, prodRes.data);
    process.exit(1);
  }
  const productId = prodRes.data.data._id;
  console.log(`2. Created test product: ${prodRes.data.data.sku} (id=${productId})`);

  // 3. Stock In 10 units
  const inRes = await apiRequest(
    'POST',
    '/stock/in',
    { productId, quantity: INITIAL_STOCK, reason: 'Initial stock for concurrency test' },
    token
  );
  if (inRes.status !== 201) {
    console.error('Stock In failed:', inRes.status, inRes.data);
    process.exit(1);
  }
  console.log(`3. Stocked In ${INITIAL_STOCK} units. Current stock: ${inRes.data.data.product.currentStock}`);

  // 4. Fire 20 parallel Stock Out requests of quantity 1
  console.log(`4. Firing ${PARALLEL_REQUESTS} parallel Stock Out requests…`);
  const requests = Array.from({ length: PARALLEL_REQUESTS }, (_, idx) =>
    apiRequest(
      'POST',
      '/stock/out',
      { productId, quantity: 1, reason: `Concurrency test #${idx + 1}` },
      token
    )
  );

  const results = await Promise.all(requests);

  const succeeded = results.filter((r) => r.status === 201).length;
  const conflicts = results.filter((r) => r.status === 409).length;
  const other = results.filter((r) => r.status !== 201 && r.status !== 409);

  // 5. Verify final product stock and transaction count
  const prodCheck = await apiRequest('GET', `/products/${productId}`, null, token);
  const txCheck = await apiRequest(
    'GET',
    `/transactions/product/${productId}?type=STOCK_OUT&limit=50`,
    null,
    token
  );

  const finalStock = prodCheck.data?.data?.currentStock;
  const stockOutTxCount = txCheck.data?.pagination?.totalItems;

  console.log('\n--- Results ---');
  console.log(`Succeeded (201):       ${succeeded} (expected ${INITIAL_STOCK})`);
  console.log(`Conflict  (409):       ${conflicts} (expected ${PARALLEL_REQUESTS - INITIAL_STOCK})`);
  console.log(`Other statuses:        ${other.length}`);
  console.log(`Final product stock:   ${finalStock} (expected 0)`);
  console.log(`STOCK_OUT tx count:    ${stockOutTxCount} (expected ${INITIAL_STOCK})`);

  const passed =
    succeeded === INITIAL_STOCK &&
    conflicts === PARALLEL_REQUESTS - INITIAL_STOCK &&
    other.length === 0 &&
    finalStock === 0 &&
    stockOutTxCount === INITIAL_STOCK;

  if (passed) {
    console.log('\nPASS: Zero overselling! Stock consistency verified.');
    process.exit(0);
  } else {
    console.error('\nFAIL: Concurrency invariants were violated!', other);
    process.exit(1);
  }
};

run().catch((err) => {
  console.error('Concurrency test error:', err);
  process.exit(1);
});

