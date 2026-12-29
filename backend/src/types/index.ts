export type UserRole = 'ADMIN' | 'SALES' | 'INVENTORY' | 'FINANCE' | 'DEALER';

export type AccountStatus = 'Active' | 'Inactive';

export interface User {
  id: string;
  fullName: string;
  email: string;
  phoneNumber: string;
  passwordHash: string;
  role: UserRole;
  status: AccountStatus;
  territory?: string;
  dealerId?: string;
  retailerId?: string;
  createdAt: string;
  updatedAt: string;
  lastLogin?: string;
}

export interface AuthPayload {
  userId: string;
  email: string;
  role: UserRole;
  dealerId?: string;
  retailerId?: string;
}

export interface Dealer {
  id: string;
  name: string;
  contactPerson: string;
  email: string;
  phone: string;
  address: string;
  region: string;
  tier: 'Platinum' | 'Gold' | 'Silver';
  creditLimit: number;
  outstandingBalance: number;
  priceListId?: string;
  assignedSalesRepId?: string;
  status: 'Active' | 'On Hold' | 'Inactive';
  createdAt: string;
  updatedAt: string;
}

export interface Retailer {
  id: string;
  storeName: string;
  ownerName: string;
  email: string;
  phone: string;
  city: string;
  address: string;
  linkedDealerId?: string;
  assignedSalesRepId?: string;
  status: 'Active' | 'Inactive';
  createdAt: string;
  updatedAt: string;
}

export interface Product {
  id: string;
  sku: string;
  name: string;
  category: string;
  description: string;
  unit: string;
  baseWholesalePrice: number;
  unitCost?: number;
  mrp: number;
  taxRate: number;
  reorderLevel?: number;
  supplierId?: string;
  status: 'Active' | 'Discontinued';
  createdAt: string;
  updatedAt: string;
}

export interface SupplierPurchaseRecord {
  id: string;
  poNumber: string;
  productId: string;
  quantity: number;
  unitCost: number;
  totalCost: number;
  date: string;
  status: 'Received' | 'Pending';
}

export interface Supplier {
  id: string;
  name: string;
  category: string;
  contactPerson: string;
  email: string;
  phone: string;
  address: string;
  leadTimeDays: number;
  productIds: string[];
  purchaseHistory: SupplierPurchaseRecord[];
  status: 'Active' | 'Inactive';
  createdAt: string;
  updatedAt: string;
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

export interface PriceList {
  id: string;
  name: string;
  tier: 'Platinum' | 'Gold' | 'Silver' | 'Standard';
  discountPercent: number;
  effectiveFrom: string;
  status: 'Active' | 'Draft';
  createdAt: string;
  updatedAt: string;
}

export type OrderStatus =
  | 'PENDING'
  | 'APPROVED'
  | 'REJECTED'
  | 'PROCESSING'
  | 'DISPATCHED'
  | 'DELIVERED'
  | 'CANCELLED';

export interface SalesOrderItem {
  productId: string;
  sku: string;
  productName: string;
  quantity: number;
  basePrice: number;
  appliedUnitPrice: number;
  discountPercent: number;
  taxRate: number;
  lineSubtotal: number;
  lineTax: number;
  lineTotal: number;
  freeQty?: number;
  offerCode?: string;
}

export interface SalesOrder {
  id: string;
  orderNumber: string;
  dealerId: string;
  dealerName: string;
  salesRepId?: string;
  warehouseId: string;
  promoCode?: string;
  items: SalesOrderItem[];
  subtotal: number;
  promoDiscountAmount: number;
  taxTotal: number;
  totalAmount: number;
  status: OrderStatus;
  stockReserved: boolean;
  notes?: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface Warehouse {
  id: string;
  code: string;
  name: string;
  location: string;
  managerName: string;
  capacityUnits: number;
  status: 'Active' | 'Inactive';
  createdAt: string;
}

export interface InventoryRecord {
  id: string;
  productId: string;
  warehouseId: string;
  onHandQty: number;
  reservedQty: number;
  reorderLevel: number;
  updatedAt: string;
}

export interface StockMovement {
  id: string;
  productId: string;
  warehouseId: string;
  type: 'GOODS_RECEIPT' | 'RESERVATION' | 'RELEASE_RESERVATION' | 'DISPATCH' | 'ADJUSTMENT' | 'RETURN_RESTOCK';
  quantity: number;
  referenceId: string;
  reason?: string;
  performedBy: string;
  createdAt: string;
}

export interface GoodsReceipt {
  id: string;
  grnNumber: string;
  warehouseId: string;
  supplierId?: string;
  items: { productId: string; quantity: number }[];
  receivedBy: string;
  createdAt: string;
}

export interface StockAllocation {
  id: string;
  orderId: string;
  warehouseId: string;
  pickingStatus: 'PENDING' | 'PICKED' | 'PACKED';
  assignedTo?: string;
  updatedAt: string;
}

export type DispatchStatus = 'PACKED' | 'IN_TRANSIT' | 'DELIVERED' | 'FAILED';

export interface DispatchRecord {
  id: string;
  challanNumber: string;
  orderId: string;
  orderNumber: string;
  dealerId: string;
  warehouseId: string;
  vehicleNumber: string;
  driverName: string;
  driverPhone: string;
  status: DispatchStatus;
  failureReason?: string;
  dispatchedAt: string;
  deliveredAt?: string;
  updatedAt: string;
}

export type InvoiceStatus = 'UNPAID' | 'PARTIAL' | 'PAID' | 'OVERDUE';

export interface Invoice {
  id: string;
  invoiceNumber: string;
  orderId: string;
  orderNumber: string;
  dealerId: string;
  dealerName: string;
  subtotal: number;
  taxAmount: number;
  totalAmount: number;
  paidAmount: number;
  outstandingAmount: number;
  issueDate: string;
  dueDate: string;
  status: InvoiceStatus;
  createdAt: string;
  updatedAt: string;
}

export interface Payment {
  id: string;
  receiptNumber: string;
  invoiceId: string;
  invoiceNumber: string;
  dealerId: string;
  amount: number;
  method: 'BANK_TRANSFER' | 'NEFT_RTGS' | 'UPI_CORPORATE' | 'CHEQUE';
  type: 'PAYMENT' | 'REFUND';
  reference?: string;
  recordedBy: string;
  createdAt: string;
}

export type ReturnStatus = 'REQUESTED' | 'APPROVED' | 'REJECTED';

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
  status: ReturnStatus;
  creditNoteId?: string;
  reviewedBy?: string;
  createdAt: string;
  updatedAt: string;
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

export interface ActivityLog {
  id: string;
  actorId: string;
  actorRole: UserRole | 'SYSTEM';
  action: string;
  entityType: string;
  entityId: string;
  details: string;
  createdAt: string;
}
