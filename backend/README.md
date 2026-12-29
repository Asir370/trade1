# E26 Trade – Standalone Backend API

Standalone REST API backend for **E26 Trade – Distributor & Wholesale Management System** built with Node.js, Express.js, TypeScript, JWT, bcryptjs, and Zod.

> **Database:** The backend uses the local PostgreSQL database configured in `backend/.env` through Prisma. The in-memory store is hydrated from PostgreSQL at startup and persisted after successful API changes.

---

## Quick Start

```bash
cd backend
npm install
npm run db:deploy
npm run dev
```

- Server runs at: `http://localhost:5000`
- Health check: `GET http://localhost:5000/health`
- Build TypeScript: `npm run build`
- Run integration tests: `npm test`

When changing `DATABASE_URL` to a new PostgreSQL database, run `npm run db:deploy` once to create the schema. The application then reads only that database. An empty database stays empty: no admin, demo users, products, orders, or old local data are created automatically. Add the first user through Prisma or the application’s registration/administration flow.

---

## Demo Login Credentials (`POST /api/auth/login`)

To reset and seed a clean local test database, run `npm run db:seed:demo -- --reset` (disabled when `NODE_ENV=production`).

| Role | Email | Password | Access Scope |
| --- | --- | --- | --- |
| **ADMIN** | `admin@e26trade.local` | `DemoPass123!` | Full system & user management |
| **SALES** | `sales.demo@e26trade.local` | `DemoPass123!` | Assigned dealers, retailers, orders, pricing & targets |
| **INVENTORY** | `inventory.demo@e26trade.local` | `DemoPass123!` | Stock, warehouses, GRNs, adjustments, dispatch & returns |
| **FINANCE** | `finance.demo@e26trade.local` | `DemoPass123!` | Invoices, payments, refunds, returns & financial reports |
| **DEALER** | *(Create in Admin → Dealers & Users)* | — | Own catalog, live discounted prices, cart, orders, invoices & tracking |

---

## API Endpoints Overview

| Module | Base Path | Key Endpoints |
| --- | --- | --- |
| **Auth** | `/api/auth` | `POST /login`, `POST /logout`, `GET /me` |
| **Users** | `/api/users` | `GET /`, `POST /`, `GET /:id`, `PATCH /:id`, `PATCH /:id/role`, `PATCH /:id/status`, `DELETE /:id` |
| **Dealers** | `/api/dealers` | `GET /`, `POST /`, `GET /:id`, `PATCH /:id`, `PATCH /:id/assign-sales-rep`, `PATCH /:id/credit-limit`, `PATCH /:id/price-list`, `GET /:id/orders`, `GET /:id/balance` |
| **Retailers** | `/api/retailers` | `GET /`, `POST /`, `GET /:id`, `PATCH /:id` |
| **Products** | `/api/products` | `GET /`, `POST /`, `GET /:id`, `PATCH /:id`, `DELETE /:id` |
| **Suppliers** | `/api/suppliers` | `GET /`, `POST /`, `GET /:id`, `PATCH /:id`, `POST /:id/products`, `POST /:id/purchases` |
| **Pricing** | `/api/pricing` | `GET /`, `GET /calculate`, `POST /lists`, `POST /dealer-prices`, `POST /promotions` |
| **Orders** | `/api/orders` | `GET /`, `POST /`, `GET /:id`, `PATCH /:id/status` |
| **Inventory** | `/api/inventory` | `GET /`, `GET /alerts/low-stock`, `GET /movements`, `POST /adjust` |
| **Warehouse** | `/api/warehouse` | `GET /`, `POST /`, `POST /goods-receipt`, `GET /allocations`, `POST /allocations` |
| **Dispatch** | `/api/dispatch` | `GET /`, `POST /`, `GET /:id`, `PATCH /:id/status` |
| **Invoices** | `/api/invoices` | `GET /`, `POST /`, `GET /:id`, `PATCH /:id/status` |
| **Payments** | `/api/payments` | `GET /`, `GET /overdue`, `POST /`, `POST /refunds` |
| **Returns** | `/api/returns` | `GET /`, `POST /`, `PATCH /:id/review` |
| **Reports** | `/api/reports` | `GET /sales`, `/orders`, `/inventory`, `/dealers`, `/outstanding`, `/collections`, `/products`, `/sales-reps`, `/activity`, `/commissions`, `/profitability`, `/export/excel`, `/export/pdf` |
| **Core Operations** | `/api/operations` | `GET /`, `POST /`, `PATCH /:id` for bulk orders, purchase orders, quantity offers, delivery routes, picking lists, purchase returns, sales targets and commissions |

---

## Postman Testing

Import `postman/E26_Trade_Backend.postman_collection.json` into Postman.
Run **1. Authentication → Login (Admin)** first — it automatically saves the JWT to the collection variable `{{token}}` for all subsequent requests.
