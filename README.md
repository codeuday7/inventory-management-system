# STX Inventory — Spatial Telemetry

![Node.js](https://img.shields.io/badge/Node.js-LTS-339933?style=flat-square&logo=nodedotjs&logoColor=white)
![Express](https://img.shields.io/badge/Express.js-4.x-000000?style=flat-square&logo=express&logoColor=white)
![MongoDB](https://img.shields.io/badge/MongoDB-Atlas-47A248?style=flat-square&logo=mongodb&logoColor=white)
![React](https://img.shields.io/badge/React-18-61DAFB?style=flat-square&logo=react&logoColor=black)
![Vite](https://img.shields.io/badge/Vite-5-646CFF?style=flat-square&logo=vite&logoColor=white)
![Vercel](https://img.shields.io/badge/Frontend-Vercel-000000?style=flat-square&logo=vercel&logoColor=white)
![Render](https://img.shields.io/badge/Backend-Render-46E3B7?style=flat-square&logo=render&logoColor=black)

A full-stack, role-scoped inventory management and warehouse telemetry platform built with Node.js, Express, MongoDB Atlas, and React (Vite), featuring concurrency-safe stock operations, realized sales analytics, and audit-ready CSV/PDF exports.

---

## Live Demo & One-Click Access

- **Live App (Vercel):** https://inventory-management-system-gamma-umber.vercel.app/
- **Live API (Render):** https://inventory-management-system-ug99.onrender.com
- **Health Check:** https://inventory-management-system-ug99.onrender.com/api/v1/health

> **Note:** The backend runs on Render's free tier and may take ~30–50 seconds to wake up on the first request after 15 minutes of inactivity.

### One-Click Demo Credentials

Both accounts are available directly on the login screen via the **Quick Demo Access** buttons:

| Role | Name | Email | Password | Capabilities |
|---|---|---|---|---|
| **Demo Admin** | Alex Mercer | `admin@stx-demo.com` | `Admin@1234` | Full financial telemetry (`Purchase Value`, `Selling Value`, `Total Sales Revenue`, `Realized Profit`), user management, stock adjustments, and complete audit exports |
| **Demo Staff** | Sam Rivera | `staff@stx-demo.com` | `Staff@1234` | Operations terminal, Stock In / Stock Out, own-transaction history, and financial columns strictly stripped |

---

## UI Preview

**Admin Telemetry Dashboard** — Real-time KPI strip, realized sales & profit metrics, 3D isometric Stock-by-Category visualizer, and live transaction feed:

![STX Inventory Admin Telemetry Dashboard](./docs/screenshots/admin-dashboard.jpg)

**Products Catalog & Segmented LED Stock Bars** — Live debounced search, multi-filter toolbar, 10-segment LED stock indicators, and role-scoped admin controls:

![STX Inventory Products Catalog](./docs/screenshots/products-catalog.jpg)

---

## Core Features & Engineering Highlights

- **Spatial Telemetry Obsidian UI:** Custom dark-glass dashboard (`#070B10` matte obsidian + frosted slate cards) with a 3D isometric SVG Stock-by-Category visualizer, 14-day Stock Velocity chart, 10-segment LED stock indicators, `⌘K` / `Ctrl+K` global command palette, and stale-while-revalidate (SWR) client caching keyed by `userId`.
- **Strict Role-Based Access Control (RBAC):** Server-enforced Admin vs. Staff boundaries across all routes, dashboard financial aggregations, transaction history scoping (Staff see only their own records), and CSV/PDF export columns.
- **Concurrency-Safe Stock Operations:** Atomic `STOCK_IN`, `STOCK_OUT`, and `ADJUSTMENT` workflows executed inside MongoDB multi-document transactions (`session.withTransaction`). Stock Out uses conditional `$gte` atomic updates to prevent overselling, supports variable custom selling prices (`unitSellingPrice`), and snapshots `unitCost` and `totalValue` for accurate historical profit tracking.
- **Immutable Audit Trail:** `StockTransaction` is append-only—no `PUT`/`PATCH`/`DELETE` routes exist, and Mongoose schema hooks block updates and deletes at the database layer.
- **Smart Analytics:** 30-day outbound burn-rate aggregation (`Days-of-Stock-Left` runway badges: `critical`, `warning`, `healthy`), 14-day inbound vs. outbound movement velocity, and Top 5 Movers ranking.
- **Audit-Ready CSV & PDF Exports:** Server-side `pdfkit` landscape reports with dynamic multi-line row heights and formula-injection-safe CSV exports (`=`, `+`, `-`, `@` escaping) for both Transactions and Low/Out-of-Stock reports.
- **Protected Demo Mode:** `DEMO_MODE=true` middleware (`protectDemoAccounts`) prevents modification or deactivation of demo accounts and isolates Demo Admin's user list to `@stx-demo.com` accounts only.

---

## Tech Stack & Project Architecture

| Layer | Technologies |
|---|---|
| **Frontend** | React 18, Vite 5, Custom CSS (Design Tokens & Glassmorphism), Axios, Lucide React |
| **Backend** | Node.js (LTS), Express.js, Mongoose ODM, JSON Web Tokens (`jsonwebtoken`), `bcrypt`, `pdfkit` |
| **Security & Middleware** | `helmet`, `cors`, `express-rate-limit`, `express-validator`, `morgan`, NoSQL `$`/`.` key sanitizer |
| **Database** | MongoDB Atlas (replica set supporting multi-document ACID transactions) |
| **Deployment** | Vercel (Frontend SPA) + Render (Backend API) |

### Repository Structure

```text
inventory-management-system/
├── config/
│   └── db.js                   # MongoDB Atlas connection with Windows SRV DNS fallback
├── controllers/                # Thin HTTP controllers (auth, users, products, categories, suppliers, stock, transactions, dashboard)
├── middleware/
│   ├── authMiddleware.js       # JWT verification, passwordChangedAt check & protectDemoAccounts
│   ├── errorMiddleware.js      # 404 handler & central Mongoose/JWT/AppError mapper
│   ├── roleMiddleware.js       # authorizeRoles(...roles) RBAC guard
│   └── validationMiddleware.js # express-validator collector, ObjectId check, NoSQL sanitizer, escapeRegex
├── models/                     # Mongoose schemas (User, Category, Supplier, Product, StockTransaction)
├── routes/                     # Express routers mounted under /api/v1
├── services/
│   └── stockService.js         # Atomic stockIn, stockOut, and adjustStock inside MongoDB transactions
├── utils/                      # AppError, apiResponse, exportHelper (CSV/PDF), generateToken, logger, pagination
├── validators/                 # express-validator rule sets (auth, product/category/supplier, stock)
├── scripts/
│   ├── seedAdmin.js            # One-time CLI admin seeder (npm run seed:admin)
│   ├── seedDemo.js             # Idempotent rich demo seeder (npm run seed:demo [--clean])
│   └── concurrencyTest.js      # Parallel Stock Out race-condition test script
├── client/                     # React + Vite frontend
│   ├── src/
│   │   ├── api/client.js       # Axios instance, JWT interceptor, 401 handler, SWR cache, blob download
│   │   ├── components/         # CategoryVisualizer, CommandPalette, Sparklines, StockBar, ToastContainer, VelocityChart
│   │   ├── pages/              # Login, Dashboard, Products, Categories, Suppliers, Stock, Transactions, Users
│   │   └── styles/             # Spatial Telemetry Obsidian design tokens
│   ├── vercel.json             # SPA rewrite rule for client-side routing
│   └── .env.example            # Frontend environment template
├── app.js                      # Express app setup (helmet, cors, rate limiters, routes)
├── server.js                   # Env validation, DB connect, HTTP listen, graceful shutdown
├── .env.example                # Backend environment template
└── package.json                # Backend dependencies & scripts
```

---

## API Endpoints Overview

All endpoints are prefixed with `/api/v1`. Protected routes require `Authorization: Bearer <token>`.

| Resource Group | Key Endpoints | Access Level |
|---|---|---|
| **Health** | `GET /health` | Public |
| **Auth** | `POST /auth/register`, `POST /auth/login` | Public (rate-limited: 10 req / 15 min) |
| **Profile** | `GET /auth/me`, `PUT /auth/me`, `PUT /auth/change-password`, `POST /auth/logout` | Staff & Admin |
| **Users** | `GET /users`, `GET /users/:id`, `POST /users`, `PUT /users/:id`, `DELETE /users/:id` | Admin Only |
| **Categories** | `GET /categories`, `GET /categories/:id` \| `POST`, `PUT`, `DELETE` | Staff & Admin (Read) / Admin Only (Write) |
| **Suppliers** | `GET /suppliers`, `GET /suppliers/:id` \| `POST`, `PUT`, `DELETE` | Staff & Admin (Read) / Admin Only (Write) |
| **Products** | `GET /products`, `GET /products/:id` \| `POST`, `PUT`, `DELETE`, `PATCH /:id/restore` | Staff & Admin (Read) / Admin Only (Write) |
| **Stock Ops** | `POST /stock/in`, `POST /stock/out` \| `POST /stock/adjust` | Staff & Admin (`in`/`out`) / Admin Only (`adjust`) |
| **Transactions** | `GET /transactions`, `GET /transactions/:id`, `GET /transactions/product/:productId`, `GET /transactions/export?format=csv\|pdf` | Staff (own only) & Admin (all) |
| **Dashboard** | `GET /dashboard/summary`, `GET /dashboard/analytics`, `GET /dashboard/low-stock`, `GET /dashboard/low-stock/export?format=csv\|pdf`, `GET /dashboard/recent-transactions` | Staff (non-financial) & Admin (full financials) |

---

## Local Setup & Installation

### Prerequisites
- **Node.js** v18+ (LTS)
- **MongoDB Atlas** cluster (or a local MongoDB replica set—required for multi-document transactions)

### 1. Clone & Install Dependencies

```bash
git clone https://github.com/codeuday7/inventory-management-system.git
cd inventory-management-system

# Install backend dependencies
npm install

# Install frontend dependencies
cd client && npm install && cd ..
```

### 2. Configure Environment Variables

**Backend (`.env` at repository root):**
```bash
cp .env.example .env
```
Fill in `MONGO_URI` (your MongoDB Atlas connection string) and `JWT_SECRET` (at least 32 random characters). Keep `CORS_ORIGIN=http://localhost:5173` and `DEMO_MODE=true` for local development.

**Frontend (`client/.env`):**
```bash
cp client/.env.example client/.env
```
Default values work out of the box (`VITE_API_URL=http://localhost:5000/api/v1`, `VITE_ENABLE_DEMO_LOGIN=true`).

### 3. Seed Demo Data & Start Servers

```bash
# Populate demo users, categories, suppliers, 18 products, and 45 historical transactions
npm run seed:demo

# Terminal 1: Start Express API (http://localhost:5000)
npm run dev

# Terminal 2: Start React + Vite frontend (http://localhost:5173)
cd client && npm run dev
```

*(Optional)* Run the concurrency stress test against a running server to verify zero overselling:
```bash
node scripts/concurrencyTest.js admin@stx-demo.com Admin@1234
```

---

## Deployment Guide (Render + Vercel)

### Backend on Render (Web Service)
1. Create a new **Web Service** on Render connected to the GitHub repo (leave **Root Directory** blank / `.`).
2. **Build Command:** `npm install`
3. **Start Command:** `npm start`
4. **Health Check Path:** `/api/v1/health`
5. Set environment variables: `NODE_ENV=production`, `MONGO_URI`, `JWT_SECRET`, `JWT_EXPIRES_IN=1d`, `CORS_ORIGIN=https://your-app.vercel.app`, `BCRYPT_SALT_ROUNDS=10`, `DEMO_MODE=true`.

### Frontend on Vercel
1. Import the same GitHub repository in Vercel and set **Root Directory** to `client`.
2. **Framework Preset:** `Vite` (`npm run build`, output directory `dist`).
3. Set environment variables: `VITE_API_URL=https://your-render-service.onrender.com/api/v1` and `VITE_ENABLE_DEMO_LOGIN=true`.
4. [`client/vercel.json`](client/vercel.json) handles SPA rewrites automatically so refreshing any route works cleanly.
