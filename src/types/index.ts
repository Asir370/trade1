export type UserRole = 'ADMIN' | 'SALES' | 'INVENTORY' | 'FINANCE' | 'DEALER';

export type UserStatus = 'Active' | 'Inactive';

export interface User {
  id: string;
  fullName: string;
  email: string;
  phoneNumber: string;
  password: string;
  role: UserRole;
  status: UserStatus;
  createdAt: string;
  lastLogin?: string;
  territory?: string;
  companyName?: string;
  dealerId?: string;
  retailerId?: string;
}

export interface Dealer {
  id: string;
  name: string;
  contactPerson: string;
  email: string;
  phone: string;
  address?: string;
  region: string;
  tier: 'Platinum' | 'Gold' | 'Silver';
  creditLimit: number;
  priceListId?: string;
  outstandingBalance: number;
  status: 'Active' | 'On Hold' | 'Inactive';
  assignedSalesRep: string;
  assignedSalesRepId?: string;
}

export interface Retailer {
  id: string;
  storeName: string;
  ownerName: string;
  email: string;
  phone: string;
  city: string;
  address?: string;
  linkedDealer: string;
  linkedDealerId?: string;
  monthlyVolume: number;
  status: 'Active' | 'Inactive';
  assignedSalesRep: string;
  assignedSalesRepId?: string;
}

export interface Product {
  id: string;
  sku: string;
  name: string;
  category: string;
  description?: string;
  supplier: string;
  supplierId?: string;
  wholesalePrice: number;
  unitCost?: number;
  mrp: number;
  taxRate?: number;
  stockQty: number;
  reservedQty?: number;
  availableQty?: number;
  reorderLevel: number;
  unit: string;
  status: 'In Stock' | 'Low Stock' | 'Out of Stock';
}

export interface DealerProductPrice {
  dealerId: string;
  productId: string;
  customPrice: number;
}

export interface Promotion {
  id: string;
  code: string;
  name: string;
  discountPercent: number;
  minOrderAmount: number;
  validFrom: string;
  validTo: string;
  active: boolean;
}

export interface QuantityOffer {
  id: string;
  code: string;
  name: string;
  productId: string;
  minQuantity: number;
  offerQuantity: number;
  discountPercent: number;
  validFrom?: string;
  validTo?: string;
  status: string;
}

export interface Warehouse {
  id: string;
  code: string;
  name: string;
  location: string;
  managerName: string;
  capacityUnits: number;
  status: 'Active' | 'Inactive';
  createdAt?: string;
}

export interface DispatchInfo {
  id: string;
  challanNumber: string;
  orderId: string;
  orderNumber: string;
  dealerId: string;
  warehouseId: string;
  vehicleNumber: string;
  driverName: string;
  driverPhone: string;
  status: string;
  dispatchedAt: string;
  deliveredAt?: string;
}

export interface ReturnItem {
  productId: string;
  quantity: number;
  unitPrice: number;
  reason: string;
}

export interface ReturnRequest {
  id: string;
  returnNumber: string;
  orderId: string;
  dealerId: string;
  warehouseId: string;
  items: ReturnItem[];
  totalReturnAmount: number;
  status: 'REQUESTED' | 'APPROVED' | 'REJECTED';
  creditNoteId?: string;
  reviewedBy?: string;
  createdAt: string;
}

export interface CreditNote {
  id: string;
  creditNoteNumber: string;
  returnId: string;
  dealerId: string;
  amount: number;
  status: 'ISSUED' | 'REFUNDED';
  createdAt: string;
}

export interface SupplierPurchaseRecord {
  id: string;
  poNumber: string;
  productId: string;
  quantity: number;
  unitCost: number;
  totalCost: number;
  date: string;
  status: 'Received' | 'Pending' | 'Cancelled' | string;
}

export interface Supplier {
  id: string;
  name: string;
  category: string;
  contactPerson: string;
  email: string;
  phone: string;
  address?: string;
  leadTimeDays: number;
  rating: number;
  status: 'Active' | 'Review';
  productIds?: string[];
  purchaseHistory?: SupplierPurchaseRecord[];
  createdAt?: string;
  updatedAt?: string;
}

export interface PriceList {
  id: string;
  name: string;
  tier: 'Platinum' | 'Gold' | 'Silver' | 'Retail Standard';
  discountPercent: number;
  effectiveFrom: string;
  productsCount: number;
  status: 'Active' | 'Draft';
}

export interface OrderLineItem {
  productId: string;
  sku: string;
  productName: string;
  quantity: number;
  appliedUnitPrice: number;
  lineTotal: number;
  freeQty?: number;
  offerCode?: string;
}

export interface Order {
  id: string;
  orderNumber: string;
  dealerId?: string;
  customerName: string;
  customerType: 'Dealer' | 'Retailer';
  date: string;
  itemsCount: number;
  totalAmount: number;
  status: 'Pending' | 'Processing' | 'Dispatched' | 'Delivered' | 'Cancelled';
  paymentStatus: 'Paid' | 'Partial' | 'Unpaid';
  trackingCode?: string;
  assignedRep: string;
  assignedSalesRepId?: string;
  productId?: string;
  quantity?: number;
  items?: OrderLineItem[];
  invoiceId?: string;
}

export interface StockMovement {
  id: string;
  date: string;
  sku: string;
  productName: string;
  type: 'Goods Received' | 'Dispatch' | 'Adjustment' | 'Return' | 'Reservation' | 'Release';
  quantity: number;
  warehouse: string;
  reference: string;
  performedBy: string;
}

export interface Invoice {
  id: string;
  invoiceNumber: string;
  orderId?: string;
  orderNumber: string;
  dealerId?: string;
  customerName: string;
  issueDate: string;
  dueDate: string;
  totalAmount: number;
  paidAmount: number;
  status: 'Paid' | 'Partial' | 'Overdue' | 'Pending';
}

export interface PaymentRecord {
  id: string;
  receiptNo: string;
  invoiceId?: string;
  invoiceNumber: string;
  dealerId?: string;
  customerName: string;
  date: string;
  amount: number;
  type?: 'PAYMENT' | 'REFUND';
  method: 'Bank Transfer' | 'NEFT/RTGS' | 'UPI Corporate' | 'Cheque';
  status: 'Cleared' | 'Processing';
}

export interface FollowUp {
  id: string;
  accountName: string;
  accountType: 'Dealer' | 'Retailer';
  topic: string;
  dueDate: string;
  priority: 'High' | 'Medium' | 'Low';
  status: 'Scheduled' | 'Completed' | 'Overdue';
}

export const ROLE_LABELS: Record<UserRole, string> = {
  ADMIN: 'Admin',
  SALES: 'Sales Team',
  INVENTORY: 'Inventory & Dispatch',
  FINANCE: 'Finance',
  DEALER: 'Dealer / Retailer',
};

export const ROLE_ROUTES: Record<UserRole, string> = {
  ADMIN: '/admin/dashboard',
  SALES: '/sales/dashboard',
  INVENTORY: '/inventory/dashboard',
  FINANCE: '/finance/dashboard',
  DEALER: '/dealer/dashboard',
};
