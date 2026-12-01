/**
 * scripts/seedDemo.js
 *
 * Idempotent production-grade demo seeder.
 * Run with: npm run seed:demo
 *
 * Populates:
 *   - 2 demo users (admin@stx-demo.com / staff@stx-demo.com)
 *   - 5 categories
 *   - 4 B2B suppliers (with required email, phone, address, contactPerson)
 *   - 18 products (11 healthy, 5 low stock, 2 out of stock)
 *   - ~40 historical StockTransactions spread over the last 14 days
 *     (STOCK_IN, STOCK_OUT with variable pricing, ADJUSTMENT)
 */

require('dotenv').config();
const mongoose = require('mongoose');
const connectDB = require('../config/db');
const User = require('../models/User');
const Category = require('../models/Category');
const Supplier = require('../models/Supplier');
const Product = require('../models/Product');
const StockTransaction = require('../models/StockTransaction');

const daysAgo = (days, hourOffset = 10) => {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() - days);
  d.setUTCHours(hourOffset, (days * 17) % 60, 0, 0);
  return d;
};

const round2 = (n) => Math.round(n * 100) / 100;

const upsertUser = async ({ name, email, password, role }) => {
  let user = await User.findOne({ email }).select('+password');
  if (!user) {
    user = await User.create({ name, email, password, role, isActive: true });
    console.log(`  [+] Created demo ${role}: ${email}`);
  } else {
    user.name = name;
    user.role = role;
    user.isActive = true;
    user.password = password;
    await user.save();
    console.log(`  [=] Verified demo ${role}: ${email}`);
  }
  return user;
};

const upsertCategory = async ({ name, description }) => {
  let cat = await Category.findOne({ name }).collation({ locale: 'en', strength: 2 });
  if (!cat) {
    cat = await Category.create({ name, description, status: 'active' });
  }
  return cat;
};

const upsertSupplier = async (data) => {
  let sup = await Supplier.findOne({ name: data.name }).collation({ locale: 'en', strength: 2 });
  if (!sup) {
    sup = await Supplier.create({ ...data, status: 'active' });
  }
  return sup;
};

const seedDemo = async () => {
  if (!process.env.MONGO_URI) {
    console.error('[ERROR] MONGO_URI is missing in .env');
    process.exit(1);
  }

  const isClean = process.argv.includes('--clean');
  await connectDB();

  try {
    console.log('\n=== Seeding STX Inventory Demo Environment ===');

    if (isClean) {
      console.log('  [!] --clean flag detected: removing non-demo data...');
      await StockTransaction.collection.deleteMany({});
      await Product.deleteMany({});
      await Category.deleteMany({});
      await Supplier.deleteMany({});
      await User.deleteMany({ email: { $not: /@stx-demo\.com$/i } });
      console.log('  [!] Non-demo records cleared.');
    }

    // 1. Demo Users (core + 2 extra @stx-demo.com staff for a realistic Users table)
    const demoAdmin = await upsertUser({
      name: 'Alex Mercer',
      email: 'admin@stx-demo.com',
      password: 'Admin@1234',
      role: 'admin',
    });
    const demoStaff = await upsertUser({
      name: 'Sam Rivera',
      email: 'staff@stx-demo.com',
      password: 'Staff@1234',
      role: 'staff',
    });
    await upsertUser({
      name: 'Maya Lin',
      email: 'maya@stx-demo.com',
      password: 'Staff@1234',
      role: 'staff',
    });
    await upsertUser({
      name: 'Liam Vance',
      email: 'liam@stx-demo.com',
      password: 'Staff@1234',
      role: 'staff',
    });

    // 2. Categories (5)
    const categorySpecs = [
      { name: 'Electronics', description: 'Computers, peripherals, displays, and smart devices' },
      { name: 'Industrial Hardware', description: 'Power tools, fasteners, and safety equipment' },
      { name: 'Office Ergonomics', description: 'Standing desks, monitor arms, and seating' },
      { name: 'Networking & Cabling', description: 'Switches, Cat6a patch cables, and SFP+ optics' },
      { name: 'Packaging & Supplies', description: 'Shipping cartons, thermal labels, and tape' },
    ];
    const catMap = {};
    for (const spec of categorySpecs) {
      const cat = await upsertCategory(spec);
      catMap[spec.name] = cat;
    }
    console.log(`  [+] Categories ready: ${Object.keys(catMap).length}`);

    // 3. Suppliers (4)
    const supplierSpecs = [
      {
        name: 'Apex Tech Distributors',
        contactPerson: 'Elena Vance',
        email: 'orders@apextech-dist.com',
        phone: '+1 415-890-2310',
        address: { street: '440 Market St', city: 'San Francisco', state: 'CA', postalCode: '94111', country: 'USA' },
        companyDetails: { companyName: 'Apex Tech Distributors Inc.', taxId: 'US-94-332190', website: 'https://apextech-dist.example.com' },
      },
      {
        name: 'Nordic Precision Corp',
        contactPerson: 'Soren Lindqvist',
        email: 'supply@nordicprecision.io',
        phone: '+46 8 501 240 90',
        address: { street: 'Sveavägen 52', city: 'Stockholm', state: 'ST', postalCode: '11134', country: 'Sweden' },
        companyDetails: { companyName: 'Nordic Precision AB', taxId: 'SE-556912-8801' },
      },
      {
        name: 'Vanguard Logistics Supply',
        contactPerson: 'Marcus Thorne',
        email: 'dispatch@vanguardlogistics.co',
        phone: '+1 312-774-8820',
        address: { street: '1200 W Fulton Market', city: 'Chicago', state: 'IL', postalCode: '60607', country: 'USA' },
        companyDetails: { companyName: 'Vanguard Logistics LLC', taxId: 'US-36-991042' },
      },
      {
        name: 'Meridian Cable Systems',
        contactPerson: 'Priya Nair',
        email: 'sales@meridiancables.net',
        phone: '+1 512-604-3911',
        address: { street: '800 Congress Ave', city: 'Austin', state: 'TX', postalCode: '78701', country: 'USA' },
        companyDetails: { companyName: 'Meridian Cable Systems Ltd.', taxId: 'US-74-510293' },
      },
    ];
    const supMap = {};
    for (const spec of supplierSpecs) {
      const sup = await upsertSupplier(spec);
      supMap[spec.name] = sup;
    }
    console.log(`  [+] Suppliers ready: ${Object.keys(supMap).length}`);

    // 4. Products (18) + deterministic 14-day transaction timelines
    // Engineered final states: 11 healthy, 5 low stock, 2 out of stock
    const productPlans = [
      // Electronics (4)
      {
        sku: 'ELX-101', name: 'Mechanical Keyboard Pro', cat: 'Electronics', sup: 'Apex Tech Distributors',
        buy: 68, sell: 119, min: 12, unit: 'pcs',
        txs: [
          { days: 13, type: 'STOCK_IN', qty: 80, by: 'admin', ref: 'PO-4011', reason: 'Q4 restock' },
          { days: 10, type: 'STOCK_OUT', qty: 14, price: 119, by: 'staff', ref: 'SO-9001', reason: 'Retail batch' },
          { days: 6, type: 'STOCK_OUT', qty: 18, price: 109, by: 'staff', ref: 'SO-9019', reason: 'Corporate discount' },
          { days: 2, type: 'STOCK_OUT', qty: 10, price: 119, by: 'admin', ref: 'SO-9040', reason: 'Direct order' },
        ],
      },
      {
        sku: 'ELX-102', name: '4K USB-C Hub Dock', cat: 'Electronics', sup: 'Apex Tech Distributors',
        buy: 42, sell: 79, min: 10, unit: 'pcs',
        txs: [
          { days: 12, type: 'STOCK_IN', qty: 40, by: 'admin', ref: 'PO-4014' },
          { days: 7, type: 'STOCK_OUT', qty: 22, price: 79, by: 'staff', ref: 'SO-9012', reason: 'Enterprise rollout' },
          { days: 2, type: 'STOCK_OUT', qty: 14, price: 74, by: 'staff', ref: 'SO-9044', reason: 'Bundle pricing' },
        ], // final: 4 (LOW STOCK <= 10)
      },
      {
        sku: 'ELX-103', name: 'Wireless Barcode Scanner', cat: 'Electronics', sup: 'Apex Tech Distributors',
        buy: 55, sell: 95, min: 8, unit: 'pcs',
        txs: [
          { days: 11, type: 'STOCK_IN', qty: 25, by: 'admin', ref: 'PO-4018' },
          { days: 5, type: 'STOCK_OUT', qty: 15, price: 95, by: 'staff', ref: 'SO-9025', reason: 'Warehouse order' },
          { days: 1, type: 'STOCK_OUT', qty: 10, price: 95, by: 'staff', ref: 'SO-9051', reason: 'Urgent dispatch' },
        ], // final: 0 (OUT OF STOCK)
      },
      {
        sku: 'ELX-104', name: '27-inch IPS Monitor', cat: 'Electronics', sup: 'Apex Tech Distributors',
        buy: 195, sell: 310, min: 6, unit: 'pcs',
        txs: [
          { days: 12, type: 'STOCK_IN', qty: 36, by: 'admin', ref: 'PO-4019' },
          { days: 4, type: 'STOCK_OUT', qty: 8, price: 299, by: 'admin', ref: 'SO-9031', reason: 'Studio setup' },
        ], // final: 28 (HEALTHY)
      },

      // Industrial Hardware (4)
      {
        sku: 'IND-201', name: 'Cordless Impact Driver 20V', cat: 'Industrial Hardware', sup: 'Nordic Precision Corp',
        buy: 92, sell: 159, min: 10, unit: 'pcs',
        txs: [
          { days: 13, type: 'STOCK_IN', qty: 50, by: 'admin', ref: 'PO-4022' },
          { days: 8, type: 'STOCK_OUT', qty: 12, price: 159, by: 'staff', ref: 'SO-9015', reason: 'Contractor fleet' },
          { days: 3, type: 'ADJUSTMENT', newQty: 36, by: 'admin', reason: 'Cycle count damaged 2 units' },
        ], // final: 36 (HEALTHY)
      },
      {
        sku: 'IND-202', name: 'Laser Distance Meter 50m', cat: 'Industrial Hardware', sup: 'Nordic Precision Corp',
        buy: 38, sell: 69, min: 10, unit: 'pcs',
        txs: [
          { days: 11, type: 'STOCK_IN', qty: 30, by: 'admin', ref: 'PO-4024' },
          { days: 6, type: 'STOCK_OUT', qty: 15, price: 69, by: 'staff', ref: 'SO-9021', reason: 'Site engineers' },
          { days: 1, type: 'STOCK_OUT', qty: 10, price: 65, by: 'staff', ref: 'SO-9053', reason: 'Partner rate' },
        ], // final: 5 (LOW STOCK <= 10)
      },
      {
        sku: 'IND-203', name: 'Heavy-Duty Safety Gloves', cat: 'Industrial Hardware', sup: 'Vanguard Logistics Supply',
        buy: 6.5, sell: 14, min: 25, unit: 'pack',
        txs: [
          { days: 10, type: 'STOCK_IN', qty: 120, by: 'staff', ref: 'PO-4029' },
          { days: 5, type: 'STOCK_OUT', qty: 30, price: 14, by: 'staff', ref: 'SO-9028', reason: 'Floor crew issue' },
        ], // final: 90 (HEALTHY)
      },
      {
        sku: 'IND-204', name: 'Torque Wrench Set 1/2"', cat: 'Industrial Hardware', sup: 'Nordic Precision Corp',
        buy: 74, sell: 128, min: 6, unit: 'box',
        txs: [
          { days: 9, type: 'STOCK_IN', qty: 24, by: 'admin', ref: 'PO-4031' },
          { days: 3, type: 'STOCK_OUT', qty: 4, price: 128, by: 'staff', ref: 'SO-9037', reason: 'Maintenance bay' },
        ], // final: 20 (HEALTHY)
      },

      // Office Ergonomics (4)
      {
        sku: 'ERG-301', name: 'Dual Monitor Gas Arm', cat: 'Office Ergonomics', sup: 'Apex Tech Distributors',
        buy: 48, sell: 89, min: 8, unit: 'pcs',
        txs: [
          { days: 12, type: 'STOCK_IN', qty: 45, by: 'admin', ref: 'PO-4035' },
          { days: 6, type: 'STOCK_OUT', qty: 15, price: 89, by: 'staff', ref: 'SO-9022', reason: 'Office expansion' },
        ], // final: 30 (HEALTHY)
      },
      {
        sku: 'ERG-302', name: 'Standing Desk Frame Dual-Motor', cat: 'Office Ergonomics', sup: 'Nordic Precision Corp',
        buy: 210, sell: 349, min: 5, unit: 'pcs',
        txs: [
          { days: 10, type: 'STOCK_IN', qty: 16, by: 'admin', ref: 'PO-4039' },
          { days: 4, type: 'STOCK_OUT', qty: 8, price: 335, by: 'admin', ref: 'SO-9033', reason: 'Bulk B2B' },
          { days: 1, type: 'STOCK_OUT', qty: 5, price: 349, by: 'staff', ref: 'SO-9055', reason: 'Customer pickup' },
        ], // final: 3 (LOW STOCK <= 5)
      },
      {
        sku: 'ERG-303', name: 'Lumbar Mesh Task Chair', cat: 'Office Ergonomics', sup: 'Vanguard Logistics Supply',
        buy: 135, sell: 229, min: 8, unit: 'pcs',
        txs: [
          { days: 13, type: 'STOCK_IN', qty: 32, by: 'admin', ref: 'PO-4040' },
          { days: 5, type: 'STOCK_OUT', qty: 6, price: 229, by: 'staff', ref: 'SO-9029', reason: 'Client order' },
        ], // final: 26 (HEALTHY)
      },
      {
        sku: 'ERG-304', name: 'Anti-Fatigue Standing Mat', cat: 'Office Ergonomics', sup: 'Vanguard Logistics Supply',
        buy: 18, sell: 35, min: 10, unit: 'pcs',
        txs: [
          { days: 8, type: 'STOCK_IN', qty: 18, by: 'staff', ref: 'PO-4044' },
          { days: 2, type: 'STOCK_OUT', qty: 18, price: 32, by: 'staff', ref: 'SO-9048', reason: 'Fulfilled full PO' },
        ], // final: 0 (OUT OF STOCK)
      },

      // Networking & Cabling (3)
      {
        sku: 'NET-401', name: '24-Port Gigabit PoE+ Switch', cat: 'Networking & Cabling', sup: 'Meridian Cable Systems',
        buy: 165, sell: 279, min: 6, unit: 'pcs',
        txs: [
          { days: 11, type: 'STOCK_IN', qty: 24, by: 'admin', ref: 'PO-4051' },
          { days: 4, type: 'STOCK_OUT', qty: 5, price: 279, by: 'admin', ref: 'SO-9035', reason: 'Rack upgrade' },
        ], // final: 19 (HEALTHY)
      },
      {
        sku: 'NET-402', name: 'Cat6a Shielded Patch Cable 2m', cat: 'Networking & Cabling', sup: 'Meridian Cable Systems',
        buy: 4.5, sell: 11, min: 30, unit: 'pcs',
        txs: [
          { days: 12, type: 'STOCK_IN', qty: 180, by: 'staff', ref: 'PO-4053' },
          { days: 7, type: 'STOCK_OUT', qty: 45, price: 11, by: 'staff', ref: 'SO-9017', reason: 'Data center cabling' },
          { days: 2, type: 'STOCK_OUT', qty: 25, price: 9.5, by: 'staff', ref: 'SO-9049', reason: 'Volume tier' },
        ], // final: 110 (HEALTHY)
      },
      {
        sku: 'NET-403', name: '10G SFP+ Fiber Transceiver', cat: 'Networking & Cabling', sup: 'Meridian Cable Systems',
        buy: 29, sell: 54, min: 12, unit: 'pcs',
        txs: [
          { days: 9, type: 'STOCK_IN', qty: 28, by: 'admin', ref: 'PO-4056' },
          { days: 3, type: 'STOCK_OUT', qty: 22, price: 54, by: 'staff', ref: 'SO-9039', reason: 'Core uplink swap' },
        ], // final: 6 (LOW STOCK <= 12)
      },

      // Packaging & Supplies (3)
      {
        sku: 'PKG-501', name: 'Corrugated Shipping Box 12x10x8', cat: 'Packaging & Supplies', sup: 'Vanguard Logistics Supply',
        buy: 1.2, sell: 2.8, min: 50, unit: 'pcs',
        txs: [
          { days: 13, type: 'STOCK_IN', qty: 220, by: 'staff', ref: 'PO-4060' },
          { days: 6, type: 'STOCK_OUT', qty: 60, price: 2.8, by: 'staff', ref: 'SO-9023', reason: 'Weekly fulfillment' },
        ], // final: 160 (HEALTHY)
      },
      {
        sku: 'PKG-502', name: 'Thermal Shipping Labels (1000/roll)', cat: 'Packaging & Supplies', sup: 'Vanguard Logistics Supply',
        buy: 8.5, sell: 17, min: 15, unit: 'pack',
        txs: [
          { days: 10, type: 'STOCK_IN', qty: 50, by: 'staff', ref: 'PO-4063' },
          { days: 5, type: 'STOCK_OUT', qty: 38, price: 17, by: 'staff', ref: 'SO-9030', reason: 'Dispatch printers' },
          { days: 1, type: 'ADJUSTMENT', newQty: 8, by: 'admin', reason: 'Damaged 4 rolls in storage' },
        ], // final: 8 (LOW STOCK <= 15)
      },
      {
        sku: 'PKG-503', name: 'Heavy-Duty Packing Tape 48mm', cat: 'Packaging & Supplies', sup: 'Vanguard Logistics Supply',
        buy: 2.1, sell: 4.5, min: 20, unit: 'dozen',
        txs: [
          { days: 11, type: 'STOCK_IN', qty: 60, by: 'staff', ref: 'PO-4065' },
          { days: 3, type: 'STOCK_OUT', qty: 12, price: 4.5, by: 'staff', ref: 'SO-9041', reason: 'Packing station 2' },
        ], // final: 48 (HEALTHY)
      },
    ];

    let createdProducts = 0;
    let createdTransactions = 0;

    for (const plan of productPlans) {
      let product = await Product.findOne({ sku: plan.sku });
      if (!product) {
        product = await Product.create({
          name: plan.name,
          sku: plan.sku,
          category: catMap[plan.cat]._id,
          supplier: supMap[plan.sup]._id,
          purchasePrice: plan.buy,
          sellingPrice: plan.sell,
          minStockThreshold: plan.min,
          unit: plan.unit,
          currentStock: 0,
          status: 'active',
        });
        createdProducts++;
      }

      const existingTxCount = await StockTransaction.countDocuments({ product: product._id });
      if (existingTxCount === 0) {
        let runningStock = 0;

        for (const t of plan.txs) {
          const performer = t.by === 'admin' ? demoAdmin._id : demoStaff._id;
          const prev = runningStock;
          let qty = t.qty;
          let nextStock = prev;

          if (t.type === 'STOCK_IN') {
            nextStock = prev + qty;
          } else if (t.type === 'STOCK_OUT') {
            nextStock = Math.max(0, prev - qty);
          } else if (t.type === 'ADJUSTMENT') {
            nextStock = t.newQty;
            qty = Math.abs(nextStock - prev);
          }

          runningStock = nextStock;

          const txDoc = {
            product: product._id,
            productName: product.name,
            productSku: product.sku,
            type: t.type,
            quantity: qty,
            previousStock: prev,
            newStock: nextStock,
            unitCost: product.purchasePrice,
            reason: t.reason,
            reference: t.ref,
            performedBy: performer,
            createdAt: daysAgo(t.days, t.by === 'admin' ? 10 : 15),
          };

          if (t.type === 'STOCK_IN') {
            txDoc.supplier = supMap[plan.sup]._id;
            txDoc.totalValue = round2(qty * product.purchasePrice);
          } else if (t.type === 'STOCK_OUT') {
            const sellPrice = t.price !== undefined ? t.price : product.sellingPrice;
            txDoc.unitSellingPrice = sellPrice;
            txDoc.totalValue = round2(qty * sellPrice);
          }

          await StockTransaction.create(txDoc);
          createdTransactions++;
        }

        product.currentStock = runningStock;
        await product.save();
      }
    }

    console.log(`  [+] Products created: ${createdProducts} (total demo plan: ${productPlans.length})`);
    console.log(`  [+] Historical transactions seeded: ${createdTransactions}`);
    console.log('\n[SUCCESS] Demo environment is ready!\n');
  } catch (err) {
    console.error(`[ERROR] Demo seed failed: ${err.message}`);
    process.exitCode = 1;
  } finally {
    await mongoose.connection.close();
    console.log('[INFO] Database connection closed.');
  }
};

seedDemo();
