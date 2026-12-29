import type {
  User,
  Dealer,
  Retailer,
  Product,
  Supplier,
  PriceList,
  Order,
  StockMovement,
  Invoice,
  PaymentRecord,
  FollowUp,
} from '../types';

export const INITIAL_USERS: User[] = [];

export const MOCK_DEALERS: Dealer[] = [];
export const MOCK_RETAILERS: Retailer[] = [];
export const MOCK_PRODUCTS: Product[] = [];
export const MOCK_SUPPLIERS: Supplier[] = [];
export const MOCK_PRICE_LISTS: PriceList[] = [];
export const MOCK_ORDERS: Order[] = [];
export const MOCK_STOCK_MOVEMENTS: StockMovement[] = [];
export const MOCK_INVOICES: Invoice[] = [];
export const MOCK_PAYMENTS: PaymentRecord[] = [];
export const MOCK_FOLLOW_UPS: FollowUp[] = [];

export const REVENUE_CHART_DATA = [
  { month: 'Jul', revenue: 0, orders: 0, target: 0 },
  { month: 'Aug', revenue: 0, orders: 0, target: 0 },
  { month: 'Sep', revenue: 0, orders: 0, target: 0 },
  { month: 'Oct', revenue: 0, orders: 0, target: 0 },
  { month: 'Nov', revenue: 0, orders: 0, target: 0 },
  { month: 'Dec', revenue: 0, orders: 0, target: 0 },
];

export const INVENTORY_CHART_DATA = [
  { day: 'Mon', received: 0, dispatched: 0 },
  { day: 'Tue', received: 0, dispatched: 0 },
  { day: 'Wed', received: 0, dispatched: 0 },
  { day: 'Thu', received: 0, dispatched: 0 },
  { day: 'Fri', received: 0, dispatched: 0 },
  { day: 'Sat', received: 0, dispatched: 0 },
];

export const FINANCE_CHART_DATA = [
  { month: 'Jul', collected: 0, outstanding: 0 },
  { month: 'Aug', collected: 0, outstanding: 0 },
  { month: 'Sep', collected: 0, outstanding: 0 },
  { month: 'Oct', collected: 0, outstanding: 0 },
  { month: 'Nov', collected: 0, outstanding: 0 },
  { month: 'Dec', collected: 0, outstanding: 0 },
];
