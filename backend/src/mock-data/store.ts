import fs from 'node:fs';
import path from 'node:path';
import bcrypt from 'bcryptjs';
import {
  User, Dealer, Retailer, Product, Supplier, PriceList, DealerProductPrice, Promotion,
  SalesOrder, Warehouse, InventoryRecord, StockMovement, GoodsReceipt, StockAllocation,
  DispatchRecord, Invoice, Payment, ReturnRequest, CreditNote, ActivityLog,
} from '../types';

const nowIso = () => new Date().toISOString();
const DB_DIR = path.resolve(__dirname, '../../data');
export const LOCAL_DB_PATH = path.join(DB_DIR, 'local-db.json');

export interface InMemoryStore {
  users: User[]; tokenBlacklist: Set<string>; dealers: Dealer[]; retailers: Retailer[];
  products: Product[]; suppliers: Supplier[]; priceLists: PriceList[];
  dealerProductPrices: DealerProductPrice[]; promotions: Promotion[]; orders: SalesOrder[];
  warehouses: Warehouse[]; inventory: InventoryRecord[]; stockMovements: StockMovement[];
  goodsReceipts: GoodsReceipt[]; stockAllocations: StockAllocation[]; dispatches: DispatchRecord[];
  invoices: Invoice[]; payments: Payment[]; returns: ReturnRequest[]; creditNotes: CreditNote[];
  activityLogs: ActivityLog[];
}

export function createInitialStore(): InMemoryStore {
  const ts = nowIso();
  const admin: User = {
    id: 'USR-1001', fullName: 'System Administrator', email: 'admin@e26trade.com',
    phoneNumber: '', passwordHash: bcrypt.hashSync('password123', 10), role: 'ADMIN',
    status: 'Active', territory: 'All Regions', createdAt: ts, updatedAt: ts,
  };
  const defaultWarehouse: Warehouse = {
    id: 'WH-1001', code: 'HUB-A', name: 'Central Hub A',
    location: 'Main Distribution Center', managerName: 'Inventory Manager',
    capacityUnits: 50000, status: 'Active', createdAt: ts,
  };
  return {
    users: [admin], tokenBlacklist: new Set<string>(), dealers: [], retailers: [], products: [],
    suppliers: [], priceLists: [], dealerProductPrices: [], promotions: [], orders: [],
    warehouses: [defaultWarehouse], inventory: [], stockMovements: [], goodsReceipts: [], stockAllocations: [],
    dispatches: [], invoices: [], payments: [], returns: [], creditNotes: [], activityLogs: [],
  };
}

function loadLocalDb(): InMemoryStore {
  const fallback = createInitialStore();
  if (process.env.NODE_ENV === 'test') return fallback;

  try {
    if (!fs.existsSync(DB_DIR)) {
      fs.mkdirSync(DB_DIR, { recursive: true });
    }
    if (fs.existsSync(LOCAL_DB_PATH)) {
      const raw = fs.readFileSync(LOCAL_DB_PATH, 'utf-8');
      const parsed = JSON.parse(raw) as Partial<Omit<InMemoryStore, 'tokenBlacklist'>> & {
        tokenBlacklist?: string[];
      };
      return {
        ...fallback,
        ...parsed,
        tokenBlacklist: new Set<string>(parsed.tokenBlacklist || []),
      };
    }
  } catch (err) {
    console.warn('Could not read local DB, initializing fresh store:', err);
  }
  return fallback;
}

export const store: InMemoryStore = loadLocalDb();

export function saveStore(): void {
  if (process.env.NODE_ENV === 'test' || process.env.DATABASE_URL) return;
  try {
    if (!fs.existsSync(DB_DIR)) {
      fs.mkdirSync(DB_DIR, { recursive: true });
    }
    const serializable = {
      ...store,
      tokenBlacklist: Array.from(store.tokenBlacklist),
    };
    fs.writeFileSync(LOCAL_DB_PATH, JSON.stringify(serializable, null, 2), 'utf-8');
  } catch (err) {
    console.error('Failed to persist local DB:', err);
  }
}

export function resetStore(): void {
  Object.assign(store, createInitialStore());
}
