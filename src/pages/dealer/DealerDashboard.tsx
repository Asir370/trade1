import React, { useMemo, useState } from 'react';
import {
  LayoutDashboard,
  Package,
  ShoppingCart,
  Truck,
  FileText,
  CreditCard,
  Wallet,
  Plus,
  Search,
  Trash2,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  Tag,
} from 'lucide-react';
import { DashboardLayout, type NavItem } from '../../components/layout/DashboardLayout';
import { StatCard } from '../../components/ui/StatCard';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { Modal } from '../../components/ui/Modal';
import { HeroBanner } from '../../components/ui/HeroBanner';
import { useAuth } from '../../context/AuthContext';
import { useData } from '../../context/DataContext';
import { useToast } from '../../context/ToastContext';
import { formatCurrency, useCurrency } from '../../utils/currency';
import type { Order, Product } from '../../types';

export const DEALER_NAV_ITEMS: NavItem[] = [
  { label: 'Partner Overview', to: '/dealer/dashboard', icon: LayoutDashboard },
  { label: 'Available Products', to: '/dealer/catalog', icon: Package },
  { label: 'My Orders', to: '/dealer/orders', icon: ShoppingCart },
  { label: 'Order Tracking', to: '/dealer/tracking', icon: Truck },
  { label: 'My Invoices', to: '/dealer/invoices', icon: FileText },
  { label: 'Payment History', to: '/dealer/payments', icon: CreditCard },
];

export const DealerDashboard: React.FC<{ section?: string }> = ({ section = 'overview' }) => {
  const { currentUser } = useAuth();
  const {
    dealers,
    priceLists,
    dealerSpecificPrices,
    quantityOffers,
    products,
    orders,
    invoices,
    payments,
    placeDealerOrder,
    createOrder,
    createReturn,
  } = useData();
  const { showToast } = useToast();
  const currency = useCurrency();

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [page, setPage] = useState(1);
  const pageSize = 24;

  const [orderProduct, setOrderProduct] = useState<Product | null>(null);
  const [orderQty, setOrderQty] = useState(10);
  const [orderPromo, setOrderPromo] = useState('');

  const [cart, setCart] = useState<Array<{ product: Product; quantity: number }>>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [cartPromo, setCartPromo] = useState('');

  const [returnOrder, setReturnOrder] = useState<Order | null>(null);
  const [returnQty, setReturnQty] = useState(1);
  const [returnReason, setReturnReason] = useState('');

  const myDealer = useMemo(
    () =>
      dealers.find((d) =>
        currentUser?.dealerId ? d.id === currentUser.dealerId : false
      ),
    [dealers, currentUser?.dealerId]
  );

  const myPriceList = useMemo(
    () =>
      myDealer?.priceListId
        ? priceLists.find((pl) => pl.id === myDealer.priceListId && pl.status === 'Active')
        : undefined,
    [myDealer?.priceListId, priceLists]
  );

  const accountName = myDealer?.name || currentUser?.companyName || currentUser?.fullName || 'Dealer Account';

  const getDealerUnitPricing = (product: Product, qty = 1) => {
    const custom = myDealer
      ? dealerSpecificPrices.find((dp) => dp.dealerId === myDealer.id && dp.productId === product.id)
      : undefined;
    let unitPrice = product.wholesalePrice;
    let discountLabel = '';
    if (custom) {
      unitPrice = custom.customPrice;
      discountLabel = 'Special Contract Price';
    } else if (myPriceList && myPriceList.discountPercent > 0) {
      unitPrice = Number((product.wholesalePrice * (1 - myPriceList.discountPercent / 100)).toFixed(2));
      discountLabel = `${myPriceList.name} (${myPriceList.discountPercent}% off)`;
    }

    const bestOffer = quantityOffers
      .filter((q) => q.productId === product.id && qty >= q.minQuantity)
      .sort((a, b) => b.discountPercent - a.discountPercent)[0];
    const anyOffer = quantityOffers.find((q) => q.productId === product.id);
    if (bestOffer && bestOffer.discountPercent > 0) {
      unitPrice = Number((unitPrice * (1 - bestOffer.discountPercent / 100)).toFixed(2));
      discountLabel = discountLabel
        ? `${discountLabel} + ${bestOffer.code}`
        : `${bestOffer.code} (${bestOffer.discountPercent}% off ${bestOffer.minQuantity}+)`;
    }
    return { unitPrice, discountLabel, anyOffer, hasDiscount: unitPrice < product.wholesalePrice };
  };

  // Strict dealer isolation: only show records belonging to this dealer
  const displayOrders = orders.filter((o) =>
    currentUser?.dealerId
      ? o.dealerId === currentUser.dealerId
      : o.customerName.toLowerCase() === accountName.toLowerCase()
  );

  const displayInvoices = invoices.filter((i) =>
    currentUser?.dealerId
      ? i.dealerId === currentUser.dealerId
      : i.customerName.toLowerCase() === accountName.toLowerCase()
  );

  const displayPayments = payments.filter((p) =>
    currentUser?.dealerId
      ? p.dealerId === currentUser.dealerId
      : p.customerName.toLowerCase() === accountName.toLowerCase()
  );

  const outstandingBalance = displayInvoices.reduce(
    (sum, inv) => sum + (inv.totalAmount - inv.paidAmount),
    0
  );
  const creditLimit = myDealer?.creditLimit ?? 0;
  const availableCredit = Math.max(0, creditLimit - outstandingBalance);

  const categories = useMemo(
    () => Array.from(new Set(products.map((p) => p.category).filter(Boolean))).sort(),
    [products]
  );

  const filteredProducts = products.filter((p) => {
    const q = search.trim().toLowerCase();
    const matchesSearch =
      !q ||
      p.name.toLowerCase().includes(q) ||
      p.sku.toLowerCase().includes(q) ||
      p.category.toLowerCase().includes(q);
    const matchesCat = !categoryFilter || p.category === categoryFilter;
    return matchesSearch && matchesCat;
  });

  const totalPages = Math.max(1, Math.ceil(filteredProducts.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pagedProducts = filteredProducts.slice((safePage - 1) * pageSize, safePage * pageSize);

  const cartTotal = cart.reduce((sum, item) => {
    const pricing = getDealerUnitPricing(item.product, item.quantity);
    return sum + pricing.unitPrice * item.quantity;
  }, 0);

  const addToCart = (product: Product) => {
    setCart((prev) => {
      const existing = prev.find((it) => it.product.id === product.id);
      if (existing) {
        return prev.map((it) =>
          it.product.id === product.id ? { ...it, quantity: it.quantity + 10 } : it
        );
      }
      return [...prev, { product, quantity: 10 }];
    });
    showToast('Added to cart', `${product.name} added to your wholesale cart.`, 'info');
  };

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!orderProduct || orderQty < 1) return;
    try {
      const created = await placeDealerOrder(accountName, orderProduct, orderQty, orderPromo || undefined);
      showToast(
        'Wholesale order placed',
        `Order ${created.orderNumber} (${formatCurrency(created.totalAmount, currency.option)}) submitted.`,
        'success'
      );
      setOrderProduct(null);
      setOrderQty(10);
      setOrderPromo('');
    } catch (error) {
      showToast('Order blocked', error instanceof Error ? error.message : 'Unable to place order.', 'error');
    }
  };

  const handleCheckoutCart = async (e: React.FormEvent) => {
    e.preventDefault();
    if (cart.length === 0) return;
    try {
      const created = await createOrder({
        promoCode: cartPromo || undefined,
        items: cart.map((c) => ({ productId: c.product.id, quantity: c.quantity })),
      });
      showToast(
        'Order placed',
        `Order ${created.orderNumber} for ${cart.length} product(s) (${formatCurrency(created.totalAmount, currency.option)}) submitted.`,
        'success'
      );
      setCart([]);
      setCartPromo('');
      setCartOpen(false);
    } catch (error) {
      showToast('Order blocked', error instanceof Error ? error.message : 'Unable to place cart order.', 'error');
    }
  };

  const pageMeta: Record<string, { title: string; subtitle: string }> = {
    overview: {
      title: 'Dealer / Retailer Portal',
      subtitle: `Welcome, ${accountName} • ${myPriceList ? `${myPriceList.name} (${myPriceList.discountPercent}% off)` : 'Standard wholesale pricing'}`,
    },
    catalog: {
      title: 'Available Products',
      subtitle: 'Live dealer-discounted prices, active offers, and multi-item wholesale cart',
    },
    orders: {
      title: 'My Orders',
      subtitle: 'Wholesale orders placed from your account',
    },
    tracking: {
      title: 'Order Tracking',
      subtitle: 'Live shipment tracking and delivery challan status',
    },
    invoices: {
      title: 'My Invoices',
      subtitle: 'Invoices, due dates, remaining balances, and payment requests',
    },
    payments: {
      title: 'Payment History',
      subtitle: 'Recorded receipts and payment confirmations',
    },
  };
  const currentMeta = pageMeta[section] || pageMeta.overview;

  return (
    <DashboardLayout
      navItems={DEALER_NAV_ITEMS}
      pageTitle={currentMeta.title}
      pageSubtitle={currentMeta.subtitle}
    >
      {/* Persistent Cart Trigger */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          {myPriceList && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 font-semibold text-emerald-800">
              <Tag className="h-3.5 w-3.5" />
              {myPriceList.name} · {myPriceList.discountPercent}% OFF
            </span>
          )}
          {myDealer && (
            <span className="rounded-full border border-sky-200 bg-sky-50 px-3 py-1 font-semibold text-sky-800">
              Credit Limit: {formatCurrency(creditLimit, currency.option)} · Avail: {formatCurrency(availableCredit, currency.option)}
            </span>
          )}
        </div>
        <button
          onClick={() => setCartOpen(true)}
          className="inline-flex items-center gap-2 rounded-xl bg-sky-600 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-700"
        >
          <ShoppingCart className="h-4 w-4" />
          Wholesale Cart ({cart.reduce((s, c) => s + c.quantity, 0)})
        </button>
      </div>

      {section === 'overview' && (
        <>
          <HeroBanner
            subtitle="Browse your discounted wholesale catalog, check credit limit, place multi-item orders, and track shipments."
            quote="Reliable supply, transparent pricing, and seamless fulfillment."
            tagline="ORDER · TRACK · PROSPER"
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <StatCard
              index={0}
              to="/dealer/catalog"
              title="Available Products"
              value={products.filter((p) => (p.availableQty ?? p.stockQty) > 0).length}
              subtitle="ready for dispatch"
              icon={Package}
              accentClass="bg-sky-50 text-sky-600"
            />
            <StatCard
              index={1}
              to="/dealer/orders"
              title="My Orders"
              value={displayOrders.length}
              subtitle={`${displayOrders.filter((o) => o.status !== 'Delivered' && o.status !== 'Cancelled').length} active`}
              icon={ShoppingCart}
              accentClass="bg-cyan-50 text-cyan-600"
            />
            <StatCard
              index={2}
              to="/dealer/dashboard"
              title="Credit Limit"
              value={formatCurrency(creditLimit, currency.option)}
              subtitle={`Available: ${formatCurrency(availableCredit, currency.option)}`}
              icon={CreditCard}
              accentClass="bg-indigo-50 text-indigo-600"
            />
            <StatCard
              index={3}
              to="/dealer/invoices"
              title="Outstanding Balance"
              value={formatCurrency(outstandingBalance, currency.option)}
              subtitle={`${displayInvoices.length} invoice${displayInvoices.length === 1 ? '' : 's'} • Net-30`}
              icon={Wallet}
              accentClass="bg-amber-50 text-amber-600"
            />
          </div>
        </>
      )}

      {/* Available Products Catalog */}
      {(section === 'overview' || section === 'catalog') && (
        <div className={`${section === 'overview' ? 'mt-6' : ''} rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm`}>
          <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
            <div>
              <h2 className="text-base font-bold text-slate-900 font-display">Available Wholesale Products</h2>
              <p className="text-xs text-slate-500">Prices reflect your assigned tier, custom overrides, and active quantity offers</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
                <input
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Search SKU or name..."
                  className="rounded-xl border border-slate-200 bg-slate-50 pl-8 pr-3 py-1.5 text-xs"
                />
              </div>
              <select
                value={categoryFilter}
                onChange={(e) => {
                  setCategoryFilter(e.target.value);
                  setPage(1);
                }}
                className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs"
              >
                <option value="">All Categories</option>
                {categories.map((cat) => <option key={cat} value={cat}>{cat}</option>)}
              </select>
            </div>
          </div>

          {pagedProducts.length === 0 ? (
            <p className="py-10 text-center text-xs text-slate-500">No matching products found.</p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {pagedProducts.map((p) => {
                const pricing = getDealerUnitPricing(p, 1);
                return (
                  <div key={p.id} className="rounded-xl border border-slate-200/80 p-4 flex flex-col justify-between hover:border-sky-300 transition-colors">
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-[11px] font-mono font-semibold text-slate-400">{p.sku}</span>
                        <StatusBadge label={p.status} />
                      </div>
                      <h3 className="mt-1.5 text-sm font-bold text-slate-900">{p.name}</h3>
                      <p className="text-xs text-slate-500 mt-0.5">{p.category} • Stock: {p.availableQty ?? p.stockQty}</p>
                      {pricing.anyOffer && (
                        <p className="mt-1.5 inline-flex items-center gap-1 rounded bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                          <Tag className="h-3 w-3" /> {pricing.anyOffer.code}: {pricing.anyOffer.discountPercent}% off qty {pricing.anyOffer.minQuantity}+
                        </p>
                      )}
                    </div>
                    <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                      <div>
                        <span className="text-base font-extrabold text-slate-900">{formatCurrency(pricing.unitPrice, currency.option)}</span>
                        <span className="text-xs text-slate-400 ml-1">/ {p.unit.replace(/s$/i, '')}</span>
                        {pricing.hasDiscount && (
                          <span className="block text-[10px] text-slate-400 line-through">
                            Base {formatCurrency(p.wholesalePrice, currency.option)}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          disabled={(p.availableQty ?? p.stockQty) === 0}
                          onClick={() => addToCart(p)}
                          className="rounded-lg border border-sky-200 bg-sky-50 px-2.5 py-1.5 text-[11px] font-semibold text-sky-700 hover:bg-sky-100 disabled:opacity-40"
                        >
                          + Cart
                        </button>
                        <button
                          disabled={(p.availableQty ?? p.stockQty) === 0}
                          onClick={() => {
                            setOrderProduct(p);
                            setOrderQty(10);
                            setOrderPromo('');
                          }}
                          className="inline-flex items-center gap-1 rounded-lg bg-sky-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-sky-700 disabled:opacity-40"
                        >
                          <Plus className="h-3.5 w-3.5" /> Order
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {totalPages > 1 && (
            <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4 text-xs text-slate-600">
              <span>Page <strong>{safePage}</strong> of <strong>{totalPages}</strong> ({filteredProducts.length} items)</span>
              <div className="flex gap-2">
                <button disabled={safePage <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))} className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 disabled:opacity-40">
                  <ChevronLeft className="h-3.5 w-3.5" /> Prev
                </button>
                <button disabled={safePage >= totalPages} onClick={() => setPage((p) => Math.min(totalPages, p + 1))} className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 disabled:opacity-40">
                  Next <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Orders & Tracking */}
      {(section === 'overview' || section === 'orders' || section === 'tracking') && (
        <div className={`${section === 'overview' ? 'mt-6' : ''} rounded-2xl border border-slate-200/80 bg-white shadow-sm overflow-hidden`}>
          <div className="px-6 py-4 border-b border-slate-100">
            <h3 className="text-sm font-bold text-slate-900 font-display">
              {section === 'tracking' ? 'Live Shipment Tracking' : 'My Orders'}
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 uppercase">
                <tr>
                  <th className="px-6 py-3 font-semibold">Order #</th>
                  <th className="px-4 py-3 font-semibold">Date</th>
                  <th className="px-4 py-3 font-semibold">Items</th>
                  <th className="px-4 py-3 font-semibold">Total</th>
                  <th className="px-4 py-3 font-semibold">Tracking ID</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-6 py-3 font-semibold text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {displayOrders.length === 0 ? (
                  <tr><td colSpan={7} className="px-6 py-8 text-center text-xs text-slate-500">You have no orders yet.</td></tr>
                ) : displayOrders.map((o) => (
                  <tr key={o.id} className="hover:bg-slate-50/70">
                    <td className="px-6 py-3.5 font-bold text-slate-900">{o.orderNumber}</td>
                    <td className="px-4 py-3.5 text-slate-600">{o.date}</td>
                    <td className="px-4 py-3.5 text-slate-700">{o.itemsCount}</td>
                    <td className="px-4 py-3.5 font-semibold text-slate-900">{formatCurrency(o.totalAmount, currency.option)}</td>
                    <td className="px-4 py-3.5 font-mono text-sky-700">{o.trackingCode || '—'}</td>
                    <td className="px-4 py-3.5"><StatusBadge label={o.status} dot /></td>
                    <td className="px-6 py-3.5 text-right">
                      {(o.status === 'Dispatched' || o.status === 'Delivered') && o.items && o.items.length > 0 && (
                        <button
                          onClick={() => {
                            setReturnOrder(o);
                            setReturnQty(1);
                            setReturnReason('');
                          }}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          <RotateCcw className="h-3 w-3" /> Return
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Invoices & Payment History */}
      {(section === 'overview' || section === 'invoices' || section === 'payments') && (
        <div className={`${section === 'overview' ? 'mt-6 grid-cols-1 lg:grid-cols-2' : 'grid-cols-1'} grid gap-6`}>
          {(section === 'overview' || section === 'invoices') && (
            <div className="rounded-2xl border border-slate-200/80 bg-white shadow-sm overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-100">
                <h3 className="text-sm font-bold text-slate-900 font-display">My Invoices</h3>
              </div>
              <div className="divide-y divide-slate-100">
                {displayInvoices.length === 0 ? (
                  <p className="p-8 text-center text-xs text-slate-500">No invoices issued for your account yet.</p>
                ) : displayInvoices.map((inv) => {
                  const remaining = Math.max(0, Number((inv.totalAmount - inv.paidAmount).toFixed(2)));
                  return (
                    <div key={inv.id} className="p-4 flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <p className="text-xs font-bold text-slate-900">{inv.invoiceNumber}</p>
                        <p className="text-[11px] text-slate-500">Issued {inv.issueDate} • Due {inv.dueDate}</p>
                        <p className="text-[11px] text-slate-600 mt-0.5">
                          Paid: <strong className="text-emerald-700">{formatCurrency(inv.paidAmount, currency.option)}</strong> • Balance: <strong className="text-rose-600">{formatCurrency(remaining, currency.option)}</strong>
                        </p>
                      </div>
                      <div className="text-right space-y-1.5">
                        <p className="text-xs font-bold text-slate-900">{formatCurrency(inv.totalAmount, currency.option)}</p>
                        <div className="flex items-center justify-end gap-2">
                          <StatusBadge label={inv.status} dot />
                          {remaining > 0 && (
                            <button
                              type="button"
                              onClick={() =>
                                showToast(
                                  'Payment confirmation requested',
                                  `Finance has been notified regarding ${inv.invoiceNumber} (${formatCurrency(remaining, currency.option)} due).`,
                                  'info'
                                )
                              }
                              className="rounded-lg border border-sky-200 bg-sky-50 px-2.5 py-1 text-[10px] font-semibold text-sky-700 hover:bg-sky-100"
                            >
                              Request Payment
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {(section === 'overview' || section === 'payments') && (
            <div className="rounded-2xl border border-slate-200/80 bg-white shadow-sm overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-100">
                <h3 className="text-sm font-bold text-slate-900 font-display">Payment History</h3>
              </div>
              <div className="divide-y divide-slate-100">
                {displayPayments.length === 0 ? (
                  <p className="p-8 text-center text-xs text-slate-500">No payments recorded yet.</p>
                ) : displayPayments.map((p) => (
                  <div key={p.id} className="p-4 flex items-center justify-between">
                    <div>
                      <p className="text-xs font-bold text-slate-900">{p.receiptNo}</p>
                      <p className="text-[11px] text-slate-500">{p.invoiceNumber} • {p.method} • {p.date}</p>
                    </div>
                    <div className="text-right">
                      <p className={`text-xs font-bold ${p.type === 'REFUND' ? 'text-rose-600' : 'text-emerald-600'}`}>
                        {p.type === 'REFUND' ? '-' : ''}{formatCurrency(p.amount, currency.option)}
                      </p>
                      <StatusBadge label={p.type === 'REFUND' ? 'Refund' : p.status} />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Quick Order Modal (Live Discounted Preview!) */}
      <Modal
        isOpen={Boolean(orderProduct)}
        onClose={() => setOrderProduct(null)}
        title="Place Wholesale Order"
        subtitle={orderProduct?.name}
        maxWidth="max-w-md"
      >
        {orderProduct && (() => {
          const pricing = getDealerUnitPricing(orderProduct, orderQty);
          return (
            <form onSubmit={handlePlaceOrder} className="space-y-4">
              <div className="rounded-xl bg-slate-50 p-3.5 text-xs space-y-1">
                <p className="font-semibold text-slate-900">SKU: {orderProduct.sku}</p>
                <p className="text-slate-600">
                  Your Unit Price: <strong className="text-emerald-700">{formatCurrency(pricing.unitPrice, currency.option)}</strong>
                  {pricing.hasDiscount && <span className="ml-2 text-slate-400 line-through">{formatCurrency(orderProduct.wholesalePrice, currency.option)}</span>}
                </p>
                {pricing.discountLabel && <p className="text-[11px] font-semibold text-emerald-700">{pricing.discountLabel}</p>}
                <p className="text-slate-600">Available Stock: {orderProduct.availableQty ?? orderProduct.stockQty}</p>
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">Order Quantity</label>
                <input
                  type="number"
                  min={1}
                  max={orderProduct.availableQty ?? orderProduct.stockQty}
                  value={orderQty}
                  onChange={(e) => setOrderQty(Number(e.target.value))}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-sky-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">Promo Code (optional)</label>
                <input
                  value={orderPromo}
                  onChange={(e) => setOrderPromo(e.target.value)}
                  placeholder="Enter promo code"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm uppercase"
                />
              </div>
              <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-sm">
                <span className="text-slate-600">Order Total</span>
                <span className="text-lg font-extrabold text-slate-900">{formatCurrency(pricing.unitPrice * orderQty, currency.option)}</span>
              </div>
              <div className="flex justify-end gap-2.5 pt-2">
                <button type="button" onClick={() => setOrderProduct(null)} className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700">Cancel</button>
                <button type="submit" className="rounded-xl bg-sky-600 px-5 py-2 text-sm font-semibold text-white hover:bg-sky-700">Confirm Order</button>
              </div>
            </form>
          );
        })()}
      </Modal>

      {/* Multi-Item Cart Modal */}
      <Modal isOpen={cartOpen} onClose={() => setCartOpen(false)} title="Wholesale Order Cart" subtitle="Review discounted items, apply a promo code, and place one combined order." maxWidth="max-w-lg">
        <form onSubmit={handleCheckoutCart} className="space-y-4">
          {cart.length === 0 ? (
            <p className="py-8 text-center text-xs text-slate-500">Your cart is empty. Click <strong>+ Cart</strong> on any product card.</p>
          ) : (
            <>
              <div className="divide-y divide-slate-100 max-h-64 overflow-y-auto">
                {cart.map((item) => {
                  const pricing = getDealerUnitPricing(item.product, item.quantity);
                  return (
                    <div key={item.product.id} className="flex items-center justify-between gap-3 py-3 text-xs">
                      <div className="min-w-0">
                        <p className="font-bold text-slate-900 truncate">{item.product.name}</p>
                        <p className="text-[11px] text-emerald-700">{formatCurrency(pricing.unitPrice, currency.option)}/u {pricing.discountLabel ? `• ${pricing.discountLabel}` : ''}</p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <input
                          type="number"
                          min={1}
                          max={item.product.availableQty ?? item.product.stockQty}
                          value={item.quantity}
                          onChange={(e) => setCart((prev) => prev.map((c) => (c.product.id === item.product.id ? { ...c, quantity: Math.max(1, Number(e.target.value)) } : c)))}
                          className="w-16 rounded-lg border border-slate-200 px-2 py-1 text-xs"
                        />
                        <button type="button" onClick={() => setCart((prev) => prev.filter((c) => c.product.id !== item.product.id))} className="text-rose-500 hover:text-rose-700">
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
              <input placeholder="Promo Code (optional)" value={cartPromo} onChange={(e) => setCartPromo(e.target.value)} className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm uppercase" />
              <div className="flex items-center justify-between border-t border-slate-100 pt-3">
                <span className="text-xs text-slate-500">Estimated Total</span>
                <span className="text-lg font-extrabold text-slate-900">{formatCurrency(cartTotal, currency.option)}</span>
              </div>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setCartOpen(false)} className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700">Close</button>
                <button type="submit" className="rounded-xl bg-sky-600 px-5 py-2 text-sm font-semibold text-white hover:bg-sky-700">Place Cart Order</button>
              </div>
            </>
          )}
        </form>
      </Modal>

      {/* Request Return Modal */}
      <Modal isOpen={Boolean(returnOrder)} onClose={() => setReturnOrder(null)} title={`Request Return — ${returnOrder?.orderNumber || ''}`} maxWidth="max-w-md">
        {returnOrder && returnOrder.items && (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                await createReturn(returnOrder.id, [{ productId: returnOrder.items![0].productId, quantity: returnQty, reason: returnReason || 'Defective / wrong item' }]);
                showToast('Return requested', `Your return request for ${returnOrder.orderNumber} was submitted.`, 'success');
                setReturnOrder(null);
              } catch (err) {
                showToast('Return failed', err instanceof Error ? err.message : 'Unable to request return.', 'error');
              }
            }}
            className="space-y-3"
          >
            <p className="text-xs text-slate-600">Item: <strong>{returnOrder.items[0].productName}</strong> (Ordered: {returnOrder.items[0].quantity})</p>
            <input required type="number" min={1} max={returnOrder.items[0].quantity} value={returnQty} onChange={(e) => setReturnQty(Number(e.target.value))} className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm" />
            <input required placeholder="Reason for return *" value={returnReason} onChange={(e) => setReturnReason(e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm" />
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setReturnOrder(null)} className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700">Cancel</button>
              <button type="submit" className="rounded-xl bg-sky-600 px-5 py-2 text-sm font-semibold text-white hover:bg-sky-700">Submit Return</button>
            </div>
          </form>
        )}
      </Modal>
    </DashboardLayout>
  );
};
