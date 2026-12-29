import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import fs from 'node:fs';
import path from 'node:path';

import authRoutes from './modules/auth/auth.routes';
import usersRoutes from './modules/users/users.routes';
import dealersRoutes from './modules/dealers/dealers.routes';
import retailersRoutes from './modules/retailers/retailers.routes';
import productsRoutes from './modules/products/products.routes';
import suppliersRoutes from './modules/suppliers/suppliers.routes';
import pricingRoutes from './modules/pricing/pricing.routes';
import ordersRoutes from './modules/orders/orders.routes';
import inventoryRoutes from './modules/inventory/inventory.routes';
import warehouseRoutes from './modules/warehouse/warehouse.routes';
import dispatchRoutes from './modules/dispatch/dispatch.routes';
import invoicesRoutes from './modules/invoices/invoices.routes';
import paymentsRoutes from './modules/payments/payments.routes';
import returnsRoutes from './modules/returns/returns.routes';
import reportsRoutes from './modules/reports/reports.routes';
import operationsRoutes from './modules/operations/operations.routes';

import { errorHandler, notFoundHandler } from './middleware/error.middleware';
import { env } from './config/env';
import { checkPrismaConnection } from './config/prisma';
import { isPostgresEnabled, persistStoreToPostgres } from './config/pgStore';
import { saveStore } from './mock-data/store';

export const app = express();

app.use(helmet({ contentSecurityPolicy: false }));
app.use(cors({ origin: env.frontendUrl, credentials: true }));
app.use(express.json({ limit: '10mb' }));
if (process.env.NODE_ENV !== 'test') {
  app.use(morgan('dev'));
}

app.use((req, res, next) => {
  if (req.method !== 'GET' && req.method !== 'HEAD' && req.method !== 'OPTIONS') {
    res.on('finish', () => {
      if (res.statusCode < 400) {
        if (isPostgresEnabled()) {
          void persistStoreToPostgres();
        } else {
          saveStore();
        }
      }
    });
  }
  next();
});

app.get('/health', async (_req, res) => {
  if (process.env.NODE_ENV === 'test' || !isPostgresEnabled()) {
    res.json({
      success: true,
      service: 'E26 Trade Backend API',
      database: isPostgresEnabled() ? 'postgresql' : 'in-memory',
      timestamp: new Date().toISOString(),
    });
    return;
  }
  try {
    const ok = await checkPrismaConnection();
    res.json({
      success: true,
      service: 'E26 Trade Backend API',
      database: ok ? 'postgresql' : 'disconnected',
      orm: 'prisma',
      host: 'localhost:5432/e26trade',
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    res.status(503).json({
      success: false,
      service: 'E26 Trade Backend API',
      database: 'disconnected',
      error: err instanceof Error ? err.message : 'Database check failed',
    });
  }
});

app.use('/api/auth', authRoutes);
app.use('/api/users', usersRoutes);
app.use('/api/dealers', dealersRoutes);
app.use('/api/retailers', retailersRoutes);
app.use('/api/products', productsRoutes);
app.use('/api/suppliers', suppliersRoutes);
app.use('/api/pricing', pricingRoutes);
app.use('/api/orders', ordersRoutes);
app.use('/api/inventory', inventoryRoutes);
app.use('/api/warehouse', warehouseRoutes);
app.use('/api/dispatch', dispatchRoutes);
app.use('/api/invoices', invoicesRoutes);
app.use('/api/payments', paymentsRoutes);
app.use('/api/returns', returnsRoutes);
app.use('/api/reports', reportsRoutes);
app.use('/api/operations', operationsRoutes);

// Serve the built React frontend so the complete app runs on one single URL
const frontendDistDir = path.resolve(__dirname, '../../dist');
const frontendIndexPath = path.join(frontendDistDir, 'index.html');
if (process.env.NODE_ENV !== 'test' && fs.existsSync(frontendIndexPath)) {
  app.use(express.static(frontendDistDir));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api') || req.path === '/health') {
      return next();
    }
    res.sendFile(frontendIndexPath);
  });
}

app.use(notFoundHandler);
app.use(errorHandler);
