import bcrypt from 'bcryptjs';
import { prisma } from '../src/config/prisma';
import { env } from '../src/config/env';

/**
 * Cleanly resets and seeds a test/demo PostgreSQL database with documented role accounts.
 * Requires --reset flag to prevent accidental production wipes:
 *   npm run db:seed:demo -- --reset
 */
async function main() {
  if (!process.argv.includes('--reset')) {
    console.error('Refusing to wipe database without --reset flag. Run: npm run db:seed:demo -- --reset');
    process.exit(1);
  }
  if (env.nodeEnv === 'production') {
    console.error('Refusing to seed demo data in production mode.');
    process.exit(1);
  }

  const now = new Date();
  const passwordHash = await bcrypt.hash('DemoPass123!', 10);

  await prisma.$transaction([
    prisma.activity_logs.deleteMany(),
    prisma.token_blacklist.deleteMany(),
    prisma.core_operations.deleteMany(),
    prisma.credit_notes.deleteMany(),
    prisma.returns.deleteMany(),
    prisma.payments.deleteMany(),
    prisma.invoices.deleteMany(),
    prisma.dispatches.deleteMany(),
    prisma.stock_allocations.deleteMany(),
    prisma.goods_receipts.deleteMany(),
    prisma.stock_movements.deleteMany(),
    prisma.orders.deleteMany(),
    prisma.inventory.deleteMany(),
    prisma.dealer_product_prices.deleteMany(),
    prisma.promotions.deleteMany(),
    prisma.price_lists.deleteMany(),
    prisma.retailers.deleteMany(),
    prisma.dealers.deleteMany(),
    prisma.products.deleteMany(),
    prisma.suppliers.deleteMany(),
    prisma.warehouses.deleteMany(),
    prisma.users.deleteMany(),
  ]);

  await prisma.warehouses.create({
    data: {
      id: 'WH-1001',
      code: 'HUB-A',
      name: 'Central Hub A',
      location: 'Main Distribution Center',
      manager_name: 'Inventory Manager',
      capacity_units: 50000,
      status: 'Active',
      created_at: now,
    },
  });

  await prisma.users.createMany({
    data: [
      { id: 'USR-1001', full_name: 'System Administrator', email: 'admin@e26trade.local', phone_number: '9000000001', password_hash: passwordHash, role: 'ADMIN', status: 'Active', territory: 'All Regions', created_at: now, updated_at: now },
      { id: 'USR-1002', full_name: 'Sales Demo User', email: 'sales.demo@e26trade.local', phone_number: '9000000002', password_hash: passwordHash, role: 'SALES', status: 'Active', territory: 'South Territory', created_at: now, updated_at: now },
      { id: 'USR-1003', full_name: 'Inventory Demo User', email: 'inventory.demo@e26trade.local', phone_number: '9000000003', password_hash: passwordHash, role: 'INVENTORY', status: 'Active', territory: 'Central Warehouse', created_at: now, updated_at: now },
      { id: 'USR-1004', full_name: 'Finance Demo User', email: 'finance.demo@e26trade.local', phone_number: '9000000004', password_hash: passwordHash, role: 'FINANCE', status: 'Active', territory: 'Finance Desk', created_at: now, updated_at: now },
    ],
  });

  console.log('Clean test database seeded successfully.');
  console.log('Login password for all seeded demo accounts: DemoPass123!');
  console.log('  ADMIN:     admin@e26trade.local');
  console.log('  SALES:     sales.demo@e26trade.local');
  console.log('  INVENTORY: inventory.demo@e26trade.local');
  console.log('  FINANCE:   finance.demo@e26trade.local');
}

main()
  .catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
