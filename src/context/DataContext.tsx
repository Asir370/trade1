import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { useAuth } from './AuthContext';
import { apiRequest } from '../lib/api';
import { getAuthToken } from '../lib/session';
import { formatCurrency } from '../utils/currency';
import type {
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
  UserRole,
  DealerProductPrice,
  Promotion,
  QuantityOffer,
  Warehouse,
  DispatchInfo,
  ReturnRequest,
  CreditNote,
} from '../types';

const STORAGE_KEYS = {
  dealers: 'e26_trade_dealers_v3',
  retailers: 'e26_trade_retailers_v3',
  products: 'e26_trade_products_v3',
  suppliers: 'e26_trade_suppliers_v3',
  priceLists: 'e26_trade_pricelists_v3',
  orders: 'e26_trade_orders_v3',
  stockMovements: 'e26_trade_movements_v3',
  invoices: 'e26_trade_invoices_v3',
  payments: 'e26_trade_payments_v3',
  followUps: 'e26_trade_followups_v3',
} as const;

function mapApiOrderStatus(status: string): Order['status'] {
  const s = status.toUpperCase();
  if (s === 'DISPATCHED') return 'Dispatched';
  if (s === 'DELIVERED') return 'Delivered';
  if (s === 'PROCESSING' || s === 'APPROVED') return 'Processing';
  if (s === 'CANCELLED' || s === 'REJECTED') return 'Cancelled';
  return 'Pending';
}

function mapUiOrderStatusToApi(status: Order['status']): string {
  if (status === 'Processing') return 'APPROVED';
  if (status === 'Cancelled') return 'CANCELLED';
  return status.toUpperCase();
}

function mapApiInvoiceStatus(status: string): Invoice['status'] {
  const s = status.toUpperCase();
  if (s === 'PAID') return 'Paid';
  if (s === 'PARTIAL') return 'Partial';
  if (s === 'OVERDUE') return 'Overdue';
  return 'Pending';
}

function mapApiPaymentMethod(method: string): PaymentRecord['method'] {
  if (method === 'NEFT_RTGS') return 'NEFT/RTGS';
  if (method === 'UPI_CORPORATE') return 'UPI Corporate';
  if (method === 'CHEQUE') return 'Cheque';
  return 'Bank Transfer';
}

function mapUiPaymentMethodToApi(method: PaymentRecord['method']): string {
  if (method === 'NEFT/RTGS') return 'NEFT_RTGS';
  if (method === 'UPI Corporate') return 'UPI_CORPORATE';
  if (method === 'Cheque') return 'CHEQUE';
  return 'BANK_TRANSFER';
}

function mapApiMovementType(type: string): StockMovement['type'] {
  if (type === 'GOODS_RECEIPT') return 'Goods Received';
  if (type === 'DISPATCH') return 'Dispatch';
  if (type === 'RETURN_RESTOCK') return 'Return';
  if (type === 'RESERVATION') return 'Reservation';
  if (type === 'RELEASE_RESERVATION') return 'Release';
  return 'Adjustment';
}

function canAccess(role: UserRole, allowed: UserRole[]): boolean {
  return allowed.includes(role);
}

interface BulkImportResult {
  createdCount: number;
  skippedCount: number;
  errors: Array<{ row: number; sku: string; reason: string }>;
}

interface DataContextValue {
  dealers: Dealer[];
  retailers: Retailer[];
  products: Product[];
  suppliers: Supplier[];
  priceLists: PriceList[];
  dealerSpecificPrices: DealerProductPrice[];
  promotions: Promotion[];
  quantityOffers: QuantityOffer[];
  warehouses: Warehouse[];
  dispatches: DispatchInfo[];
  returns: ReturnRequest[];
  creditNotes: CreditNote[];
  orders: Order[];
  stockMovements: StockMovement[];
  invoices: Invoice[];
  payments: PaymentRecord[];
  followUps: FollowUp[];
  loading: boolean;
  refreshData: () => Promise<void>;
  addDealer: (dealer: Omit<Dealer, 'id'>) => Promise<void>;
  updateDealer: (id: string, updates: Partial<Omit<Dealer, 'id'>>) => Promise<void>;
  addRetailer: (retailer: Omit<Retailer, 'id'>) => Promise<void>;
  updateRetailer: (id: string, updates: Partial<Omit<Retailer, 'id'>>) => Promise<void>;
  addProduct: (product: Omit<Product, 'id' | 'status'>) => Promise<void>;
  updateProduct: (id: string, updates: Partial<Omit<Product, 'id'>>) => Promise<void>;
  deleteProduct: (id: string) => Promise<void>;
  bulkImportProducts: (rows: Array<Record<string, unknown>>) => Promise<BulkImportResult>;
  importProductsExcel: (fileName: string, base64: string) => Promise<BulkImportResult>;
  addSupplier: (supplier: Omit<Supplier, 'id'>) => Promise<void>;
  mapSupplierProducts: (supplierId: string, productIds: string[]) => Promise<void>;
  addPriceList: (priceList: Omit<PriceList, 'id'>) => Promise<void>;
  setDealerProductPrice: (dealerId: string, productId: string, customPrice: number) => Promise<void>;
  createPromotion: (promo: Omit<Promotion, 'id' | 'active'>) => Promise<void>;
  createWarehouse: (wh: Omit<Warehouse, 'id' | 'status' | 'createdAt'>) => Promise<void>;
  updateWarehouse: (id: string, updates: Partial<Omit<Warehouse, 'id' | 'createdAt'>>) => Promise<void>;
  deleteWarehouse: (id: string) => Promise<void>;
  receiveGoods: (input: { warehouseId: string; supplierId?: string; items: { productId: string; quantity: number }[] }) => Promise<{ grnNumber?: string }>;
  adjustStock: (input: { productId: string; warehouseId: string; quantityDelta: number; reason: string }) => Promise<void>;
  createOrder: (input: {
    dealerId?: string;
    warehouseId?: string;
    promoCode?: string;
    notes?: string;
    items: { productId: string; quantity: number }[];
  }) => Promise<Order>;
  updateOrderStatus: (orderId: string, status: Order['status']) => Promise<void>;
  placeDealerOrder: (customerName: string, product: Product, quantity: number, promoCode?: string) => Promise<Order>;
  dispatchOrder: (orderId: string, details?: { vehicleNumber?: string; driverName?: string; driverPhone?: string }) => Promise<void>;
  generateInvoice: (orderId: string) => Promise<Invoice>;
  recordPayment: (invoiceId: string, amount: number, method?: PaymentRecord['method']) => Promise<void>;
  recordRefund: (invoiceId: string, amount: number, method?: PaymentRecord['method'], reference?: string) => Promise<void>;
  createReturn: (orderId: string, items: { productId: string; quantity: number; reason: string }[]) => Promise<void>;
  reviewReturn: (id: string, decision: 'APPROVED' | 'REJECTED') => Promise<void>;
  addFollowUp: (followUp: Omit<FollowUp, 'id' | 'status'>) => void;
  toggleFollowUpStatus: (id: string) => void;
  deleteFollowUp: (id: string) => void;
  recordStockMovement: (movement: Omit<StockMovement, 'id' | 'date'>) => Promise<void>;
  markInvoicePaid: (invoiceId: string) => Promise<void>;
}

const DataContext = createContext<DataContextValue | undefined>(undefined);

export const DataProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { currentUser, users } = useAuth();
  const [dealers, setDealers] = useState<Dealer[]>([]);
  const [retailers, setRetailers] = useState<Retailer[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [priceLists, setPriceLists] = useState<PriceList[]>([]);
  const [dealerSpecificPrices, setDealerSpecificPrices] = useState<DealerProductPrice[]>([]);
  const [promotions, setPromotions] = useState<Promotion[]>([]);
  const [quantityOffers, setQuantityOffers] = useState<QuantityOffer[]>([]);
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [dispatches, setDispatches] = useState<DispatchInfo[]>([]);
  const [returns, setReturns] = useState<ReturnRequest[]>([]);
  const [creditNotes, setCreditNotes] = useState<CreditNote[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [stockMovements, setStockMovements] = useState<StockMovement[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [followUps, setFollowUps] = useState<FollowUp[]>([]);
  const [loading, setLoading] = useState(false);

  const followUpKey = currentUser ? `e26_trade_followups_${currentUser.id}` : '';

  const clearAll = useCallback(() => {
    setDealers([]);
    setRetailers([]);
    setProducts([]);
    setSuppliers([]);
    setPriceLists([]);
    setDealerSpecificPrices([]);
    setPromotions([]);
    setQuantityOffers([]);
    setWarehouses([]);
    setDispatches([]);
    setReturns([]);
    setCreditNotes([]);
    setOrders([]);
    setStockMovements([]);
    setInvoices([]);
    setPayments([]);
    setFollowUps([]);
  }, []);

  const refreshData = useCallback(async () => {
    if (!currentUser) {
      clearAll();
      return;
    }

    const token = getAuthToken();
    if (!token) {
      // Fallback for offline/local-only accounts without a backend JWT
      return;
    }

    const role = currentUser.role;
    setLoading(true);

    const safeGet = async <T,>(path: string, allowed: UserRole[]): Promise<T | null> => {
      if (!canAccess(role, allowed)) return null;
      try {
        return await apiRequest<T>(path);
      } catch {
        return null;
      }
    };

    try {
      const [
        dealerData,
        retailerData,
        productData,
        supplierData,
        pricingData,
        warehouseData,
        inventoryData,
        movementData,
        orderData,
        dispatchData,
        invoiceData,
        paymentData,
        returnsData,
      ] = await Promise.all([
        safeGet<Array<Record<string, any>>>('/api/dealers', ['ADMIN', 'SALES', 'FINANCE', 'INVENTORY', 'DEALER']),
        safeGet<Array<Record<string, any>>>('/api/retailers', ['ADMIN', 'SALES', 'DEALER']),
        safeGet<Array<Record<string, any>>>('/api/products', ['ADMIN', 'SALES', 'INVENTORY', 'FINANCE', 'DEALER']),
        safeGet<Array<Record<string, any>>>('/api/suppliers', ['ADMIN', 'INVENTORY']),
        safeGet<{
          priceLists: Array<Record<string, any>>;
          dealerSpecificPrices?: Array<Record<string, any>>;
          promotions?: Array<Record<string, any>>;
          quantityOffers?: Array<Record<string, any>>;
        }>('/api/pricing', ['ADMIN', 'SALES', 'FINANCE', 'DEALER']),
        safeGet<Array<Record<string, any>>>('/api/warehouse', ['ADMIN', 'INVENTORY', 'SALES', 'FINANCE', 'DEALER']),
        safeGet<Array<Record<string, any>>>('/api/inventory', ['ADMIN', 'INVENTORY', 'SALES', 'DEALER']),
        safeGet<Array<Record<string, any>>>('/api/inventory/movements', ['ADMIN', 'INVENTORY']),
        safeGet<Array<Record<string, any>>>('/api/orders', ['ADMIN', 'SALES', 'INVENTORY', 'FINANCE', 'DEALER']),
        safeGet<Array<Record<string, any>>>('/api/dispatch', ['ADMIN', 'INVENTORY', 'SALES', 'DEALER']),
        safeGet<Array<Record<string, any>>>('/api/invoices', ['ADMIN', 'FINANCE', 'SALES', 'DEALER']),
        safeGet<Array<Record<string, any>>>('/api/payments', ['ADMIN', 'FINANCE', 'DEALER']),
        safeGet<{ returns: Array<Record<string, any>>; creditNotes: Array<Record<string, any>> }>('/api/returns', ['ADMIN', 'SALES', 'INVENTORY', 'FINANCE', 'DEALER']),
      ]);

      const userById = new Map(users.map((u) => [u.id, u.fullName]));

      const mappedDealers: Dealer[] = (dealerData || []).map((d) => ({
        id: String(d.id),
        name: String(d.name),
        contactPerson: String(d.contactPerson || ''),
        email: String(d.email || ''),
        phone: String(d.phone || ''),
        address: d.address ? String(d.address) : undefined,
        region: String(d.region || ''),
        tier: (d.tier as Dealer['tier']) || 'Gold',
        creditLimit: Number(d.creditLimit || 0),
        outstandingBalance: Number(d.outstandingBalance || 0),
        priceListId: d.priceListId ? String(d.priceListId) : undefined,
        assignedSalesRepId: d.assignedSalesRepId ? String(d.assignedSalesRepId) : undefined,
        assignedSalesRep: d.assignedSalesRepId
          ? userById.get(String(d.assignedSalesRepId)) || String(d.assignedSalesRepId)
          : 'Unassigned',
        status: (d.status as Dealer['status']) || 'Active',
      }));
      setDealers(mappedDealers);

      const dealerById = new Map(mappedDealers.map((d) => [d.id, d]));

      setRetailers(
        (retailerData || []).map((r) => ({
          id: String(r.id),
          storeName: String(r.storeName),
          ownerName: String(r.ownerName || ''),
          email: String(r.email || ''),
          phone: String(r.phone || ''),
          city: String(r.city || ''),
          address: r.address ? String(r.address) : undefined,
          linkedDealerId: r.linkedDealerId ? String(r.linkedDealerId) : undefined,
          linkedDealer: r.linkedDealerId
            ? dealerById.get(String(r.linkedDealerId))?.name || String(r.linkedDealerId)
            : 'Direct',
          monthlyVolume: Number(r.monthlyVolume || 0),
          status: (r.status as Retailer['status']) || 'Active',
          assignedSalesRepId: r.assignedSalesRepId ? String(r.assignedSalesRepId) : undefined,
          assignedSalesRep: r.assignedSalesRepId
            ? userById.get(String(r.assignedSalesRepId)) || String(r.assignedSalesRepId)
            : 'Unassigned',
        }))
      );

      const invByProduct = new Map<string, { onHand: number; reserved: number; reorder: number }>();
      for (const rec of inventoryData || []) {
        const pid = String(rec.productId);
        const prev = invByProduct.get(pid) || { onHand: 0, reserved: 0, reorder: Number(rec.reorderLevel || 50) };
        invByProduct.set(pid, {
          onHand: prev.onHand + Number(rec.onHandQty || 0),
          reserved: prev.reserved + Number(rec.reservedQty || 0),
          reorder: Number(rec.reorderLevel || prev.reorder),
        });
      }

      const mappedSuppliers: Supplier[] = (supplierData || []).map((s) => ({
        id: String(s.id),
        name: String(s.name),
        category: String(s.category || ''),
        contactPerson: String(s.contactPerson || ''),
        email: String(s.email || ''),
        phone: String(s.phone || ''),
        address: String(s.address || ''),
        leadTimeDays: Number(s.leadTimeDays || 0),
        rating: 5.0,
        status: s.status === 'Inactive' ? 'Review' : 'Active',
        productIds: Array.isArray(s.productIds) ? s.productIds.map(String) : [],
        purchaseHistory: Array.isArray(s.purchaseHistory) ? s.purchaseHistory : [],
        createdAt: s.createdAt,
        updatedAt: s.updatedAt,
      }));
      setSuppliers(mappedSuppliers);
      const supplierById = new Map(mappedSuppliers.map((s) => [s.id, s]));

      const mappedProducts: Product[] = (productData || []).map((p) => {
        const agg = invByProduct.get(String(p.id)) || { onHand: 0, reserved: 0, reorder: Number(p.reorderLevel ?? 50) };
        const effectiveReorder = p.reorderLevel !== undefined && p.reorderLevel !== null ? Number(p.reorderLevel) : agg.reorder;
        const available = Math.max(0, agg.onHand - agg.reserved);
        const status: Product['status'] =
          agg.onHand === 0 ? 'Out of Stock' : available <= effectiveReorder ? 'Low Stock' : 'In Stock';
        const supId = p.supplierId ? String(p.supplierId) : undefined;
        return {
          id: String(p.id),
          sku: String(p.sku),
          name: String(p.name),
          category: String(p.category || ''),
          description: p.description ? String(p.description) : '',
          supplierId: supId,
          supplier: (supId && supplierById.get(supId)?.name) || '',
          wholesalePrice: Number(p.baseWholesalePrice || 0),
          unitCost: p.unitCost !== undefined && p.unitCost !== null ? Number(p.unitCost) : undefined,
          mrp: Number(p.mrp || 0),
          taxRate: Number(p.taxRate || 0),
          stockQty: agg.onHand,
          reservedQty: agg.reserved,
          availableQty: available,
          reorderLevel: effectiveReorder,
          unit: String(p.unit || 'Units'),
          status,
        };
      });
      setProducts(mappedProducts);

      const productById = new Map(mappedProducts.map((p) => [p.id, p]));

      setWarehouses(
        (warehouseData || []).map((w) => ({
          id: String(w.id),
          code: String(w.code || ''),
          name: String(w.name || ''),
          location: String(w.location || ''),
          managerName: String(w.managerName || ''),
          capacityUnits: Number(w.capacityUnits || 0),
          status: (w.status as Warehouse['status']) || 'Active',
          createdAt: w.createdAt ? String(w.createdAt) : undefined,
        }))
      );

      setDispatches(
        (dispatchData || []).map((dp) => ({
          id: String(dp.id),
          challanNumber: String(dp.challanNumber || ''),
          orderId: String(dp.orderId || ''),
          orderNumber: String(dp.orderNumber || ''),
          dealerId: String(dp.dealerId || ''),
          warehouseId: String(dp.warehouseId || ''),
          vehicleNumber: String(dp.vehicleNumber || ''),
          driverName: String(dp.driverName || ''),
          driverPhone: String(dp.driverPhone || ''),
          status: String(dp.status || ''),
          dispatchedAt: String(dp.dispatchedAt || ''),
          deliveredAt: dp.deliveredAt ? String(dp.deliveredAt) : undefined,
        }))
      );

      setReturns(
        (returnsData?.returns || []).map((r) => ({
          id: String(r.id),
          returnNumber: String(r.returnNumber || ''),
          orderId: String(r.orderId || ''),
          dealerId: String(r.dealerId || ''),
          warehouseId: String(r.warehouseId || ''),
          items: Array.isArray(r.items) ? r.items : [],
          totalReturnAmount: Number(r.totalReturnAmount || 0),
          status: (r.status as ReturnRequest['status']) || 'REQUESTED',
          creditNoteId: r.creditNoteId ? String(r.creditNoteId) : undefined,
          reviewedBy: r.reviewedBy ? String(r.reviewedBy) : undefined,
          createdAt: String(r.createdAt || ''),
        }))
      );

      setCreditNotes(
        (returnsData?.creditNotes || []).map((cn) => ({
          id: String(cn.id),
          creditNoteNumber: String(cn.creditNoteNumber || ''),
          returnId: String(cn.returnId || ''),
          dealerId: String(cn.dealerId || ''),
          amount: Number(cn.amount || 0),
          status: (cn.status as CreditNote['status']) || 'ISSUED',
          createdAt: String(cn.createdAt || ''),
        }))
      );

      setPriceLists(
        (pricingData?.priceLists || []).map((item) => ({
          id: String(item.id),
          name: String(item.name),
          tier: (item.tier === 'Standard' ? 'Retail Standard' : item.tier) as PriceList['tier'],
          discountPercent: Number(item.discountPercent || 0),
          effectiveFrom: String(item.effectiveFrom || ''),
          productsCount: mappedProducts.length,
          status: (item.status as PriceList['status']) || 'Active',
        }))
      );

      setDealerSpecificPrices(
        (pricingData?.dealerSpecificPrices || []).map((dp) => ({
          dealerId: String(dp.dealerId),
          productId: String(dp.productId),
          customPrice: Number(dp.customPrice),
        }))
      );

      setPromotions(
        (pricingData?.promotions || []).map((pr) => ({
          id: String(pr.id),
          code: String(pr.code),
          name: String(pr.name),
          discountPercent: Number(pr.discountPercent || 0),
          minOrderAmount: Number(pr.minOrderAmount || 0),
          validFrom: String(pr.validFrom || ''),
          validTo: String(pr.validTo || ''),
          active: Boolean(pr.active),
        }))
      );

      setQuantityOffers(
        (pricingData?.quantityOffers || []).map((q) => ({
          id: String(q.id),
          code: String(q.code),
          name: String(q.name),
          productId: String(q.productId),
          minQuantity: Number(q.minQuantity || 0),
          offerQuantity: Number(q.offerQuantity || 0),
          discountPercent: Number(q.discountPercent || 0),
          validFrom: q.validFrom ? String(q.validFrom) : undefined,
          validTo: q.validTo ? String(q.validTo) : undefined,
          status: String(q.status || 'ACTIVE'),
        }))
      );

      const mappedInvoices: Invoice[] = (invoiceData || []).map((inv) => ({
        id: String(inv.id),
        invoiceNumber: String(inv.invoiceNumber),
        orderId: String(inv.orderId || ''),
        orderNumber: String(inv.orderNumber),
        dealerId: String(inv.dealerId || ''),
        customerName: String(inv.dealerName || dealerById.get(String(inv.dealerId))?.name || ''),
        issueDate: String(inv.issueDate),
        dueDate: String(inv.dueDate),
        totalAmount: Number(inv.totalAmount || 0),
        paidAmount: Number(inv.paidAmount || 0),
        status: mapApiInvoiceStatus(String(inv.status || 'UNPAID')),
      }));
      setInvoices(mappedInvoices);

      const invoiceByOrderId = new Map(mappedInvoices.map((i) => [i.orderId || '', i]));
      const invoiceByNumber = new Map(mappedInvoices.map((i) => [i.invoiceNumber, i]));
      const dispatchByOrderId = new Map((dispatchData || []).map((d) => [String(d.orderId), d]));

      setOrders(
        (orderData || []).map((order) => {
          const first = Array.isArray(order.items) ? order.items[0] : undefined;
          const inv = invoiceByOrderId.get(String(order.id));
          const disp = dispatchByOrderId.get(String(order.id));
          const dealer = dealerById.get(String(order.dealerId));
          const paymentStatus: Order['paymentStatus'] = inv
            ? inv.status === 'Paid'
              ? 'Paid'
              : inv.status === 'Partial'
              ? 'Partial'
              : 'Unpaid'
            : 'Unpaid';

          return {
            id: String(order.id),
            orderNumber: String(order.orderNumber),
            dealerId: String(order.dealerId || ''),
            customerName: String(order.dealerName || dealer?.name || ''),
            customerType: 'Dealer',
            date: String(order.createdAt || '').slice(0, 10),
            itemsCount: Array.isArray(order.items)
              ? order.items.reduce((sum: number, line: any) => sum + Number(line.quantity || 0), 0)
              : 0,
            totalAmount: Number(order.totalAmount || 0),
            status: mapApiOrderStatus(String(order.status || 'PENDING')),
            paymentStatus,
            trackingCode: disp?.challanNumber ? String(disp.challanNumber) : undefined,
            assignedSalesRepId: order.salesRepId ? String(order.salesRepId) : dealer?.assignedSalesRepId,
            assignedRep:
              (order.salesRepId && userById.get(String(order.salesRepId))) ||
              dealer?.assignedSalesRep ||
              'Unassigned',
            productId: first?.productId ? String(first.productId) : undefined,
            quantity: first?.quantity ? Number(first.quantity) : undefined,
            items: Array.isArray(order.items)
              ? order.items.map((line: any) => ({
                  productId: String(line.productId || ''),
                  sku: String(line.sku || ''),
                  productName: String(line.productName || line.sku || line.productId || 'Product'),
                  quantity: Number(line.quantity || 0),
                  appliedUnitPrice: Number(line.appliedUnitPrice ?? line.basePrice ?? 0),
                  lineTotal: Number(line.lineTotal ?? line.lineSubtotal ?? 0),
                  freeQty: line.freeQty ? Number(line.freeQty) : undefined,
                  offerCode: line.offerCode ? String(line.offerCode) : undefined,
                }))
              : [],
            invoiceId: inv?.id,
          };
        })
      );

      setPayments(
        (paymentData || []).map((p) => {
          const inv = invoiceByNumber.get(String(p.invoiceNumber));
          const dealer = dealerById.get(String(p.dealerId));
          return {
            id: String(p.id),
            receiptNo: String(p.receiptNumber),
            invoiceId: p.invoiceId ? String(p.invoiceId) : undefined,
            invoiceNumber: String(p.invoiceNumber),
            dealerId: String(p.dealerId || ''),
            customerName: inv?.customerName || dealer?.name || 'Dealer Account',
            date: String(p.createdAt || '').slice(0, 10),
            amount: Number(p.amount || 0),
            type: (p.type as PaymentRecord['type']) || 'PAYMENT',
            method: mapApiPaymentMethod(String(p.method || 'BANK_TRANSFER')),
            status: 'Cleared',
          };
        })
      );

      setStockMovements(
        (movementData || []).map((m) => {
          const prod = productById.get(String(m.productId));
          return {
            id: String(m.id),
            date: String(m.createdAt || '').slice(0, 16).replace('T', ' '),
            sku: prod?.sku || String(m.productId),
            productName: prod?.name || String(m.productId),
            type: mapApiMovementType(String(m.type)),
            quantity: Number(m.quantity || 0),
            warehouse: String(m.warehouseId || 'WH-1001'),
            reference: String(m.referenceId || ''),
            performedBy: userById.get(String(m.performedBy)) || String(m.performedBy || ''),
          };
        })
      );
    } finally {
      setLoading(false);
    }
  }, [currentUser, users, clearAll]);

  // Clear stale data on user switch / logout, then fetch role-scoped live PostgreSQL data
  useEffect(() => {
    clearAll();
    if (!currentUser) {
      Object.values(STORAGE_KEYS).forEach((k) => localStorage.removeItem(k));
      return;
    }
    try {
      const saved = JSON.parse(localStorage.getItem(`e26_trade_followups_${currentUser.id}`) || '[]');
      if (Array.isArray(saved)) setFollowUps(saved);
    } catch {
      setFollowUps([]);
    }
    void refreshData();
  }, [currentUser?.id, currentUser?.role]);

  // Helper to update state with backend sync when JWT is present
  const hasToken = () => Boolean(getAuthToken());

  const addDealer = async (dealer: Omit<Dealer, 'id'>) => {
    if (hasToken()) {
      await apiRequest('/api/dealers', {
        method: 'POST',
        body: JSON.stringify({
          name: dealer.name.trim(),
          contactPerson: dealer.contactPerson.trim(),
          email: dealer.email.trim(),
          phone: dealer.phone.trim(),
          address: dealer.address?.trim() || dealer.region.trim() || 'Not specified',
          region: dealer.region.trim(),
          tier: dealer.tier,
          creditLimit: Number(dealer.creditLimit) || 0,
          ...(dealer.priceListId ? { priceListId: dealer.priceListId } : {}),
          ...(dealer.assignedSalesRepId ? { assignedSalesRepId: dealer.assignedSalesRepId } : {}),
        }),
      });
      await refreshData();
      return;
    }
    setDealers((prev) => [{ ...dealer, id: `DLR-${100 + prev.length + 1}` }, ...prev]);
  };

  const updateDealer = async (id: string, updates: Partial<Omit<Dealer, 'id'>>) => {
    if (hasToken()) {
      await apiRequest(`/api/dealers/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          ...(updates.name !== undefined ? { name: updates.name.trim() } : {}),
          ...(updates.contactPerson !== undefined ? { contactPerson: updates.contactPerson.trim() } : {}),
          ...(updates.email !== undefined ? { email: updates.email.trim() } : {}),
          ...(updates.phone !== undefined ? { phone: updates.phone.trim() } : {}),
          ...(updates.address !== undefined ? { address: updates.address.trim() || updates.region || 'Not specified' } : {}),
          ...(updates.region !== undefined ? { region: updates.region.trim() } : {}),
          ...(updates.tier !== undefined ? { tier: updates.tier } : {}),
          ...(updates.creditLimit !== undefined ? { creditLimit: Number(updates.creditLimit) } : {}),
          ...(updates.status !== undefined ? { status: updates.status } : {}),
          ...(updates.assignedSalesRepId !== undefined
            ? { assignedSalesRepId: updates.assignedSalesRepId || null }
            : {}),
          ...(updates.priceListId !== undefined
            ? { priceListId: updates.priceListId || null }
            : {}),
        }),
      });
      await refreshData();
      return;
    }
    setDealers((prev) => prev.map((d) => (d.id === id ? { ...d, ...updates } : d)));
  };

  const addRetailer = async (retailer: Omit<Retailer, 'id'>) => {
    if (hasToken()) {
      await apiRequest('/api/retailers', {
        method: 'POST',
        body: JSON.stringify({
          storeName: retailer.storeName.trim(),
          ownerName: retailer.ownerName.trim(),
          email: retailer.email.trim(),
          phone: retailer.phone.trim() || '0000000000',
          city: retailer.city.trim(),
          address: (() => {
            const addr = retailer.address?.trim() || retailer.city.trim();
            return addr.length >= 3 ? addr : 'Not specified';
          })(),
          ...(retailer.linkedDealerId ? { linkedDealerId: retailer.linkedDealerId } : {}),
          ...(retailer.assignedSalesRepId ? { assignedSalesRepId: retailer.assignedSalesRepId } : {}),
        }),
      });
      await refreshData();
      return;
    }
    setRetailers((prev) => [{ ...retailer, id: `RTL-${100 + prev.length + 1}` }, ...prev]);
  };

  const updateRetailer = async (id: string, updates: Partial<Omit<Retailer, 'id'>>) => {
    if (hasToken()) {
      await apiRequest(`/api/retailers/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          ...(updates.storeName !== undefined ? { storeName: updates.storeName.trim() } : {}),
          ...(updates.ownerName !== undefined ? { ownerName: updates.ownerName.trim() } : {}),
          ...(updates.email !== undefined ? { email: updates.email.trim() } : {}),
          ...(updates.phone !== undefined ? { phone: updates.phone.trim() } : {}),
          ...(updates.city !== undefined ? { city: updates.city.trim() } : {}),
          ...(updates.address !== undefined ? { address: updates.address.trim() } : {}),
          ...(updates.linkedDealerId !== undefined ? { linkedDealerId: updates.linkedDealerId || null } : {}),
          ...(updates.assignedSalesRepId !== undefined ? { assignedSalesRepId: updates.assignedSalesRepId || null } : {}),
          ...(updates.status !== undefined ? { status: updates.status } : {}),
        }),
      });
      await refreshData();
      return;
    }
    setRetailers((prev) => prev.map((r) => (r.id === id ? { ...r, ...updates } : r)));
  };

  const addProduct = async (product: Omit<Product, 'id' | 'status'>) => {
    if (hasToken()) {
      await apiRequest('/api/products', {
        method: 'POST',
        body: JSON.stringify({
          sku: product.sku.trim(),
          name: product.name.trim(),
          category: product.category.trim(),
          description: product.description || '',
          unit: product.unit || 'Units',
          baseWholesalePrice: Number(product.wholesalePrice),
          ...(product.unitCost !== undefined && product.unitCost >= 0 ? { unitCost: Number(product.unitCost) } : {}),
          mrp: Number(product.mrp) > 0 ? Number(product.mrp) : Number(product.wholesalePrice),
          taxRate: Number(product.taxRate) || 0,
          reorderLevel: Math.max(0, Math.floor(Number(product.reorderLevel ?? 50))),
          supplierId: product.supplierId || null,
          initialStockQty: Math.max(0, Math.floor(Number(product.stockQty) || 0)),
        }),
      });
      await refreshData();
      return;
    }
    const status: Product['status'] =
      product.stockQty === 0
        ? 'Out of Stock'
        : product.stockQty <= product.reorderLevel
        ? 'Low Stock'
        : 'In Stock';
    setProducts((prev) => [{ ...product, id: `PRD-${100 + prev.length + 1}`, status }, ...prev]);
  };

  const updateProduct = async (id: string, updates: Partial<Omit<Product, 'id'>>) => {
    if (hasToken()) {
      await apiRequest(`/api/products/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          ...(updates.sku !== undefined ? { sku: updates.sku.trim() } : {}),
          ...(updates.name !== undefined ? { name: updates.name.trim() } : {}),
          ...(updates.category !== undefined ? { category: updates.category.trim() } : {}),
          ...(updates.description !== undefined ? { description: updates.description } : {}),
          ...(updates.unit !== undefined ? { unit: updates.unit } : {}),
          ...(updates.wholesalePrice !== undefined ? { baseWholesalePrice: Number(updates.wholesalePrice) } : {}),
          ...(updates.unitCost !== undefined ? { unitCost: Number(updates.unitCost) } : {}),
          ...(updates.mrp !== undefined ? { mrp: Number(updates.mrp) } : {}),
          ...(updates.taxRate !== undefined ? { taxRate: Number(updates.taxRate) } : {}),
          ...(updates.reorderLevel !== undefined ? { reorderLevel: Math.max(0, Math.floor(Number(updates.reorderLevel))) } : {}),
          ...(updates.supplierId !== undefined ? { supplierId: updates.supplierId || null } : {}),
        }),
      });
      await refreshData();
      return;
    }
    setProducts((prev) => prev.map((p) => (p.id === id ? { ...p, ...updates } : p)));
  };

  const deleteProduct = async (id: string) => {
    if (hasToken()) {
      await apiRequest(`/api/products/${id}`, { method: 'DELETE' });
      await refreshData();
      return;
    }
    setProducts((prev) => prev.filter((p) => p.id !== id));
  };

  const bulkImportProducts = async (rows: Array<Record<string, unknown>>): Promise<BulkImportResult> => {
    const result = await apiRequest<BulkImportResult>('/api/products/bulk', {
      method: 'POST',
      body: JSON.stringify({ products: rows }),
    });
    await refreshData();
    return result;
  };

  const importProductsExcel = async (fileName: string, base64: string): Promise<BulkImportResult> => {
    const result = await apiRequest<BulkImportResult>('/api/products/import-excel', {
      method: 'POST',
      body: JSON.stringify({ fileName, base64 }),
    });
    await refreshData();
    return result;
  };

  const addSupplier = async (supplier: Omit<Supplier, 'id'>) => {
    if (hasToken()) {
      await apiRequest('/api/suppliers', {
        method: 'POST',
        body: JSON.stringify({
          name: supplier.name.trim(),
          category: supplier.category.trim(),
          contactPerson: supplier.contactPerson.trim(),
          email: supplier.email.trim(),
          phone: supplier.phone.trim(),
          address: 'Not specified',
          leadTimeDays: Math.max(1, Math.floor(supplier.leadTimeDays || 5)),
          productIds: [],
        }),
      });
      await refreshData();
      return;
    }
    setSuppliers((prev) => [{ ...supplier, id: `SUP-${100 + prev.length + 1}` }, ...prev]);
  };

  const mapSupplierProducts = async (supplierId: string, productIds: string[]) => {
    await apiRequest(`/api/suppliers/${supplierId}/products`, {
      method: 'POST',
      body: JSON.stringify({ productIds }),
    });
    await refreshData();
  };

  const setDealerProductPrice = async (dealerId: string, productId: string, customPrice: number) => {
    await apiRequest('/api/pricing/dealer-prices', {
      method: 'POST',
      body: JSON.stringify({ dealerId, productId, customPrice }),
    });
    await refreshData();
  };

  const createPromotion = async (promo: Omit<Promotion, 'id' | 'active'>) => {
    await apiRequest('/api/pricing/promotions', {
      method: 'POST',
      body: JSON.stringify({
        code: promo.code.trim().toUpperCase(),
        name: promo.name.trim(),
        discountPercent: Number(promo.discountPercent),
        minOrderAmount: Number(promo.minOrderAmount || 0),
        validFrom: promo.validFrom,
        validTo: promo.validTo,
      }),
    });
    await refreshData();
  };

  const createWarehouse = async (wh: Omit<Warehouse, 'id' | 'status' | 'createdAt'>) => {
    await apiRequest('/api/warehouse', {
      method: 'POST',
      body: JSON.stringify({
        code: wh.code.trim().toUpperCase(),
        name: wh.name.trim(),
        location: wh.location.trim(),
        managerName: wh.managerName.trim(),
        capacityUnits: Math.max(1, Math.floor(Number(wh.capacityUnits) || 1000)),
      }),
    });
    await refreshData();
  };

  const updateWarehouse = async (id: string, updates: Partial<Omit<Warehouse, 'id' | 'createdAt'>>) => {
    await apiRequest(`/api/warehouse/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(updates),
    });
    await refreshData();
  };

  const deleteWarehouse = async (id: string) => {
    await apiRequest(`/api/warehouse/${id}`, { method: 'DELETE' });
    await refreshData();
  };

  const receiveGoods = async (input: { warehouseId: string; supplierId?: string; items: { productId: string; quantity: number }[] }) => {
    const res = await apiRequest<{ grnNumber?: string }>('/api/warehouse/goods-receipt', {
      method: 'POST',
      body: JSON.stringify({
        warehouseId: input.warehouseId,
        ...(input.supplierId ? { supplierId: input.supplierId } : {}),
        items: input.items,
      }),
    });
    await refreshData();
    return res || {};
  };

  const adjustStock = async (input: { productId: string; warehouseId: string; quantityDelta: number; reason: string }) => {
    await apiRequest('/api/inventory/adjust', {
      method: 'POST',
      body: JSON.stringify({
        productId: input.productId,
        warehouseId: input.warehouseId,
        quantityDelta: Math.floor(Number(input.quantityDelta)),
        reason: input.reason.trim() || 'Manual stock adjustment',
      }),
    });
    await refreshData();
  };

  const createOrder = async (input: {
    dealerId?: string;
    warehouseId?: string;
    promoCode?: string;
    notes?: string;
    items: { productId: string; quantity: number }[];
  }): Promise<Order> => {
    const whId = input.warehouseId || warehouses[0]?.id || 'WH-1001';
    const remote = await apiRequest<any>('/api/orders', {
      method: 'POST',
      body: JSON.stringify({
        ...(input.dealerId ? { dealerId: input.dealerId } : {}),
        warehouseId: whId,
        ...(input.promoCode?.trim() ? { promoCode: input.promoCode.trim().toUpperCase() } : {}),
        ...(input.notes?.trim() ? { notes: input.notes.trim() } : {}),
        items: input.items,
      }),
    });
    await refreshData();
    return {
      id: String(remote.id),
      orderNumber: String(remote.orderNumber),
      dealerId: String(remote.dealerId),
      customerName: String(remote.dealerName),
      customerType: 'Dealer',
      date: String(remote.createdAt).slice(0, 10),
      itemsCount: input.items.reduce((s, i) => s + i.quantity, 0),
      totalAmount: Number(remote.totalAmount),
      status: 'Pending',
      paymentStatus: 'Unpaid',
      assignedRep: '',
    };
  };

  const addPriceList = async (priceList: Omit<PriceList, 'id'>) => {
    if (hasToken()) {
      await apiRequest('/api/pricing/lists', {
        method: 'POST',
        body: JSON.stringify({
          name: priceList.name.trim(),
          tier: priceList.tier === 'Retail Standard' ? 'Standard' : priceList.tier,
          discountPercent: Number(priceList.discountPercent),
          effectiveFrom: priceList.effectiveFrom || new Date().toISOString().slice(0, 10),
          status: priceList.status,
        }),
      });
      await refreshData();
      return;
    }
    setPriceLists((prev) => [{ ...priceList, id: `PL-${100 + prev.length + 1}` }, ...prev]);
  };

  const updateOrderStatus = async (orderId: string, status: Order['status']) => {
    if (hasToken()) {
      if (status === 'Dispatched') {
        await dispatchOrder(orderId);
        return;
      }
      if (status === 'Delivered') {
        const dispatches = await apiRequest<Array<{ id: string; orderId: string }>>('/api/dispatch');
        const match = dispatches.find((d) => d.orderId === orderId);
        if (match) {
          await apiRequest(`/api/dispatch/${match.id}/status`, {
            method: 'PATCH',
            body: JSON.stringify({ status: 'DELIVERED' }),
          });
          await refreshData();
          return;
        }
      }
      await apiRequest(`/api/orders/${orderId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: mapUiOrderStatusToApi(status) }),
      });
      await refreshData();
      return;
    }
    setOrders((prev) => prev.map((o) => (o.id === orderId ? { ...o, status } : o)));
  };

  const placeDealerOrder = async (customerName: string, product: Product, quantity: number, promoCode?: string): Promise<Order> => {
    if (!Number.isInteger(quantity) || quantity < 1) {
      throw new Error('Order quantity must be a positive whole number.');
    }
    const available = product.availableQty ?? product.stockQty;
    if (quantity > available) {
      throw new Error(`Only ${available} units are currently available.`);
    }

    if (currentUser && hasToken()) {
      if (!currentUser.dealerId) {
        throw new Error('This login is not linked to a Dealer account in PostgreSQL yet.');
      }
      return createOrder({
        dealerId: currentUser.dealerId,
        warehouseId: warehouses[0]?.id || 'WH-1001',
        promoCode,
        items: [{ productId: product.id, quantity }],
      });
    }

    const totalAmount = Number((product.wholesalePrice * quantity).toFixed(2));
    const newOrder: Order = {
      id: `ORD-${100 + orders.length + 1}`,
      orderNumber: `SO-${new Date().getFullYear()}-${1001 + orders.length}`,
      customerName,
      customerType: 'Dealer',
      date: new Date().toISOString().slice(0, 10),
      itemsCount: quantity,
      totalAmount,
      status: 'Pending',
      paymentStatus: 'Unpaid',
      trackingCode: `TRK-E26-${1000 + orders.length + 1}`,
      assignedRep: 'Unassigned',
      productId: product.id,
      quantity,
    };
    setOrders((prev) => [newOrder, ...prev]);
    return newOrder;
  };

  const dispatchOrder = async (
    orderId: string,
    details?: { vehicleNumber?: string; driverName?: string; driverPhone?: string }
  ): Promise<void> => {
    const order = orders.find((item) => item.id === orderId);
    if (!order) throw new Error('Order not found.');
    if (order.status !== 'Pending' && order.status !== 'Processing') {
      throw new Error('Only pending or processing orders can be dispatched.');
    }

    if (currentUser && hasToken()) {
      if (order.status === 'Pending') {
        await apiRequest(`/api/orders/${orderId}/status`, {
          method: 'PATCH',
          body: JSON.stringify({ status: 'APPROVED' }),
        });
      }
      await apiRequest('/api/dispatch', {
        method: 'POST',
        body: JSON.stringify({
          orderId,
          vehicleNumber: details?.vehicleNumber?.trim() || 'MH-04-E26',
          driverName: details?.driverName?.trim() || currentUser.fullName || 'Dispatch Driver',
          driverPhone: details?.driverPhone?.trim() || currentUser.phoneNumber || '9999999999',
        }),
      });
      await refreshData();
      return;
    }

    if (!order.productId || !order.quantity) {
      throw new Error('This order does not contain dispatchable item details.');
    }
    const product = products.find((item) => item.id === order.productId);
    if (!product || product.stockQty < order.quantity) {
      throw new Error('Insufficient stock to dispatch this order.');
    }
    const nextQty = product.stockQty - order.quantity;
    const nextStatus: Product['status'] =
      nextQty === 0 ? 'Out of Stock' : nextQty <= product.reorderLevel ? 'Low Stock' : 'In Stock';
    setProducts((prev) =>
      prev.map((item) => (item.id === product.id ? { ...item, stockQty: nextQty, status: nextStatus } : item))
    );
    setOrders((prev) => prev.map((item) => (item.id === orderId ? { ...item, status: 'Dispatched' } : item)));
  };

  const generateInvoice = async (orderId: string): Promise<Invoice> => {
    const order = orders.find((item) => item.id === orderId);
    if (!order) throw new Error('Order not found.');
    if (order.status !== 'Dispatched' && order.status !== 'Delivered') {
      throw new Error('Goods must be dispatched before generating an invoice.');
    }
    const existing = invoices.find((item) => item.orderNumber === order.orderNumber);
    if (existing) return existing;

    if (currentUser && hasToken()) {
      const remote = await apiRequest<any>('/api/invoices', {
        method: 'POST',
        body: JSON.stringify({ orderId, dueDays: 30 }),
      });
      await refreshData();
      return {
        id: String(remote.id),
        invoiceNumber: String(remote.invoiceNumber),
        orderId: String(remote.orderId),
        orderNumber: String(remote.orderNumber),
        dealerId: String(remote.dealerId),
        customerName: String(remote.dealerName),
        issueDate: String(remote.issueDate),
        dueDate: String(remote.dueDate),
        totalAmount: Number(remote.totalAmount),
        paidAmount: Number(remote.paidAmount),
        status: mapApiInvoiceStatus(String(remote.status || 'UNPAID')),
      };
    }

    const newInvoice: Invoice = {
      id: `INV-${100 + invoices.length + 1}`,
      invoiceNumber: `INV-${new Date().getFullYear()}-${1001 + invoices.length}`,
      orderNumber: order.orderNumber,
      customerName: order.customerName,
      issueDate: new Date().toISOString().slice(0, 10),
      dueDate: new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10),
      totalAmount: order.totalAmount,
      paidAmount: 0,
      status: 'Pending',
    };
    setInvoices((prev) => [newInvoice, ...prev]);
    return newInvoice;
  };

  const recordPayment = async (
    invoiceId: string,
    amount: number,
    method: PaymentRecord['method'] = 'Bank Transfer'
  ) => {
    const invoice = invoices.find((item) => item.id === invoiceId);
    if (!invoice) throw new Error('Invoice not found.');
    const outstanding = invoice.totalAmount - invoice.paidAmount;
    if (!Number.isFinite(amount) || amount <= 0 || amount > outstanding) {
      throw new Error(`Collection must be between ${formatCurrency(0.01)} and ${formatCurrency(Number(outstanding.toFixed(2)))}.`);
    }

    if (currentUser && hasToken()) {
      await apiRequest('/api/payments', {
        method: 'POST',
        body: JSON.stringify({
          invoiceId,
          amount,
          method: mapUiPaymentMethodToApi(method),
        }),
      });
      await refreshData();
      return;
    }

    const nextPaid = Number((invoice.paidAmount + amount).toFixed(2));
    const nextStatus: Invoice['status'] = nextPaid === invoice.totalAmount ? 'Paid' : 'Partial';
    setInvoices((prev) =>
      prev.map((item) => (item.id === invoiceId ? { ...item, paidAmount: nextPaid, status: nextStatus } : item))
    );
  };

  const recordRefund = async (
    invoiceId: string,
    amount: number,
    method: PaymentRecord['method'] = 'Bank Transfer',
    reference?: string
  ) => {
    await apiRequest('/api/payments/refunds', {
      method: 'POST',
      body: JSON.stringify({
        invoiceId,
        amount,
        method: mapUiPaymentMethodToApi(method),
        ...(reference?.trim() ? { reference: reference.trim() } : {}),
      }),
    });
    await refreshData();
  };

  const createReturn = async (orderId: string, items: { productId: string; quantity: number; reason: string }[]) => {
    await apiRequest('/api/returns', {
      method: 'POST',
      body: JSON.stringify({ orderId, items }),
    });
    await refreshData();
  };

  const reviewReturn = async (id: string, decision: 'APPROVED' | 'REJECTED') => {
    await apiRequest(`/api/returns/${id}/review`, {
      method: 'PATCH',
      body: JSON.stringify({ decision }),
    });
    await refreshData();
  };

  const addFollowUp = (followUp: Omit<FollowUp, 'id' | 'status'>) => {
    const nextItem: FollowUp = {
      ...followUp,
      id: `FU-${Date.now()}`,
      status: 'Scheduled',
    };
    setFollowUps((prev) => {
      const next = [nextItem, ...prev];
      if (followUpKey) localStorage.setItem(followUpKey, JSON.stringify(next));
      return next;
    });
  };

  const toggleFollowUpStatus = (id: string) => {
    setFollowUps((prev) => {
      const next: FollowUp[] = prev.map((f) =>
        f.id === id ? { ...f, status: (f.status === 'Completed' ? 'Scheduled' : 'Completed') as FollowUp['status'] } : f
      );
      if (followUpKey) localStorage.setItem(followUpKey, JSON.stringify(next));
      return next;
    });
  };

  const deleteFollowUp = (id: string) => {
    setFollowUps((prev) => {
      const next = prev.filter((f) => f.id !== id);
      if (followUpKey) localStorage.setItem(followUpKey, JSON.stringify(next));
      return next;
    });
  };

  const recordStockMovement = async (movement: Omit<StockMovement, 'id' | 'date'>) => {
    const prod = products.find((p) => p.sku === movement.sku);
    if (currentUser && hasToken() && prod) {
      if (movement.type === 'Goods Received' && movement.quantity > 0) {
        await apiRequest('/api/warehouse/goods-receipt', {
          method: 'POST',
          body: JSON.stringify({
            warehouseId: 'WH-1001',
            items: [{ productId: prod.id, quantity: Math.floor(movement.quantity) }],
          }),
        });
      } else {
        await apiRequest('/api/inventory/adjust', {
          method: 'POST',
          body: JSON.stringify({
            productId: prod.id,
            warehouseId: 'WH-1001',
            quantityDelta: Math.floor(movement.quantity),
            reason: movement.reference || 'Manual stock adjustment',
          }),
        });
      }
      await refreshData();
      return;
    }

    const now = new Date();
    const formattedDate = `${now.toISOString().slice(0, 10)} ${now.toTimeString().slice(0, 5)}`;
    setStockMovements((prev) => [
      { ...movement, id: `MOV-${100 + prev.length + 1}`, date: formattedDate },
      ...prev,
    ]);
    setProducts((prev) =>
      prev.map((p) => {
        if (p.sku !== movement.sku) return p;
        const nextQty = Math.max(0, p.stockQty + movement.quantity);
        const nextStatus: Product['status'] =
          nextQty === 0 ? 'Out of Stock' : nextQty <= p.reorderLevel ? 'Low Stock' : 'In Stock';
        return { ...p, stockQty: nextQty, status: nextStatus };
      })
    );
  };

  const markInvoicePaid = async (invoiceId: string) => {
    const invoice = invoices.find((item) => item.id === invoiceId);
    if (invoice) await recordPayment(invoiceId, invoice.totalAmount - invoice.paidAmount);
  };

  return (
    <DataContext.Provider
      value={{
        dealers,
        retailers,
        products,
        suppliers,
        priceLists,
        dealerSpecificPrices,
        promotions,
        quantityOffers,
        warehouses,
        dispatches,
        returns,
        creditNotes,
        orders,
        stockMovements,
        invoices,
        payments,
        followUps,
        loading,
        refreshData,
        addDealer,
        updateDealer,
        addRetailer,
        updateRetailer,
        addProduct,
        updateProduct,
        deleteProduct,
        bulkImportProducts,
        importProductsExcel,
        addSupplier,
        mapSupplierProducts,
        addPriceList,
        setDealerProductPrice,
        createPromotion,
        createWarehouse,
        updateWarehouse,
        deleteWarehouse,
        receiveGoods,
        adjustStock,
        createOrder,
        updateOrderStatus,
        placeDealerOrder,
        dispatchOrder,
        generateInvoice,
        recordPayment,
        recordRefund,
        createReturn,
        reviewReturn,
        addFollowUp,
        toggleFollowUpStatus,
        deleteFollowUp,
        recordStockMovement,
        markInvoicePaid,
      }}
    >
      {children}
    </DataContext.Provider>
  );
};

export const useData = () => {
  const ctx = useContext(DataContext);
  if (!ctx) throw new Error('useData must be used within DataProvider');
  return ctx;
};
