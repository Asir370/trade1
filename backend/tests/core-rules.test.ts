import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { resetStore, store } from '../src/mock-data/store';
import {
  resetOperationsCache,
  syncOperationIntoCache,
} from '../src/modules/operations/operations.cache';
import { createDealerService } from '../src/modules/dealers/dealers.service';
import { createProductService } from '../src/modules/products/products.service';
import { createSupplierService, recordSupplierPurchaseService } from '../src/modules/suppliers/suppliers.service';
import { receiveGoodsService } from '../src/modules/warehouse/warehouse.service';
import { createOrderService } from '../src/modules/orders/orders.service';
import {
  commissionReportService,
  dealerProfitabilityReportService,
  profitabilityReportService,
  salespersonProfitabilityReportService,
} from '../src/modules/reports/reports.service';
import type { AuthPayload } from '../src/types';

const admin: AuthPayload = {
  userId: 'USR-1001',
  email: 'admin@e26trade.com',
  role: 'ADMIN',
};

describe('Completed core business rules', () => {
  beforeEach(() => {
    resetStore();
    resetOperationsCache();
  });

  it('blocks new orders when a dealer has overdue unpaid invoices', () => {
    const dealer = createDealerService(
      {
        name: 'Overdue Dealer',
        contactPerson: 'Owner',
        email: 'overdue@example.com',
        phone: '9999999999',
        address: '123 Main St',
        region: 'South',
        tier: 'Gold',
        creditLimit: 50000,
      },
      admin
    );
    const product = createProductService(
      {
        sku: 'SKU-OD-1',
        name: 'Widget A',
        category: 'General',
        description: '',
        unit: 'Units',
        baseWholesalePrice: 200,
        mrp: 300,
        taxRate: 0,
      },
      admin
    );
    receiveGoodsService(
      { warehouseId: 'WH-1001', items: [{ productId: product.id, quantity: 50 }] },
      admin
    );

    store.invoices.push({
      id: 'INV-OD-1',
      invoiceNumber: 'INV-2026-OD1',
      orderId: 'ORD-OLD',
      orderNumber: 'SO-OLD',
      dealerId: dealer.id,
      dealerName: dealer.name,
      subtotal: 1000,
      taxAmount: 0,
      totalAmount: 1000,
      paidAmount: 200,
      outstandingAmount: 800,
      issueDate: '2026-01-01',
      dueDate: '2026-01-31',
      status: 'OVERDUE',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });

    assert.throws(
      () =>
        createOrderService(
          {
            dealerId: dealer.id,
            warehouseId: 'WH-1001',
            items: [{ productId: product.id, quantity: 5 }],
          },
          admin
        ),
      /overdue invoice/i
    );
  });

  it('automatically applies quantity offer discounts and free offer units', () => {
    const dealer = createDealerService(
      {
        name: 'Offer Dealer',
        contactPerson: 'Owner',
        email: 'offer@example.com',
        phone: '9999999999',
        address: '123 Main St',
        region: 'West',
        tier: 'Gold',
        creditLimit: 50000,
      },
      admin
    );
    const product = createProductService(
      {
        sku: 'SKU-OF-1',
        name: 'Soap Pack',
        category: 'FMCG',
        description: '',
        unit: 'Boxes',
        baseWholesalePrice: 100,
        mrp: 150,
        taxRate: 0,
      },
      admin
    );
    receiveGoodsService(
      { warehouseId: 'WH-1001', items: [{ productId: product.id, quantity: 100 }] },
      admin
    );

    syncOperationIntoCache({
      id: 'OPS-OFFER-1',
      operation_type: 'QUANTITY_OFFER',
      owner_id: admin.userId,
      status: 'OPEN',
      payload: {
        code: 'BULK10',
        name: 'Buy 10 get 1 free + 10% off',
        productId: product.id,
        minQuantity: 10,
        offerQuantity: 1,
        discountPercent: 10,
      },
      updated_at: new Date(),
    });

    const order = createOrderService(
      {
        dealerId: dealer.id,
        warehouseId: 'WH-1001',
        items: [{ productId: product.id, quantity: 20 }],
      },
      admin
    );

    assert.equal(order.items[0].appliedUnitPrice, 90);
    assert.equal(order.items[0].freeQty, 2);
    assert.equal(order.items[0].offerCode, 'BULK10');
    assert.equal(order.totalAmount, 1800);
  });

  it('uses custom salesperson commission rates and real supplier PO unitCost for profitability', () => {
    store.users.push({
      id: 'USR-REP-1',
      fullName: 'Rep One',
      email: 'rep1@e26trade.com',
      phoneNumber: '9999999999',
      passwordHash: 'hash',
      role: 'SALES',
      status: 'Active',
      territory: 'North',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
    const dealer = createDealerService(
      {
        name: 'Margin Dealer',
        contactPerson: 'Owner',
        email: 'margin@example.com',
        phone: '9999999999',
        address: '456 Market Rd',
        region: 'North',
        tier: 'Gold',
        creditLimit: 50000,
        assignedSalesRepId: 'USR-REP-1',
      },
      admin
    );
    const product = createProductService(
      {
        sku: 'SKU-PR-1',
        name: 'Oil Tin',
        category: 'Grocery',
        description: '',
        unit: 'Tins',
        baseWholesalePrice: 200,
        mrp: 250,
        taxRate: 0,
      },
      admin
    );
    const supplier = createSupplierService(
      {
        name: 'Real Supplier',
        category: 'Grocery',
        contactPerson: 'Sup',
        email: 'sup@example.com',
        phone: '8888888888',
        address: 'Industrial Area',
        leadTimeDays: 3,
        productIds: [product.id],
      },
      admin
    );
    recordSupplierPurchaseService(
      supplier.id,
      { productId: product.id, quantity: 50, unitCost: 140 },
      admin
    );
    receiveGoodsService(
      { warehouseId: 'WH-1001', supplierId: supplier.id, items: [{ productId: product.id, quantity: 50 }] },
      admin
    );

    syncOperationIntoCache({
      id: 'OPS-COMM-1',
      operation_type: 'SALES_COMMISSION',
      owner_id: 'USR-REP-1',
      status: 'OPEN',
      payload: {
        ownerId: 'USR-REP-1',
        commissionRate: 5,
      },
      updated_at: new Date(),
    });

    createOrderService(
      {
        dealerId: dealer.id,
        warehouseId: 'WH-1001',
        items: [{ productId: product.id, quantity: 10 }],
      },
      admin
    );

    // Product profitability uses supplier PO unitCost 140 vs wholesale price 200 => profit 600 (30%)
    const prodProfit = profitabilityReportService();
    assert.equal(prodProfit[0].unitCost, 140);
    assert.equal(prodProfit[0].costSource, 'SUPPLIER_PO');
    assert.equal(prodProfit[0].grossProfit, 600);
    assert.equal(prodProfit[0].marginPercent, 30);

    // Dealer profitability matches real PO cost
    const dealerProfit = dealerProfitabilityReportService();
    assert.equal(dealerProfit[0].costSource, 'SUPPLIER_PO');
    assert.equal(dealerProfit[0].grossProfit, 600);

    // Commission uses custom 5% rate (2000 * 0.05 = 100)
    const comms = commissionReportService();
    assert.equal(comms[0].commissionRate, 0.05);
    assert.equal(comms[0].commission, 100);

    const repProfit = salespersonProfitabilityReportService();
    assert.equal(repProfit[0].commissionRate, 0.05);
    assert.equal(repProfit[0].commission, 100);
    assert.equal(repProfit[0].netContribution, 1900);
  });
});
