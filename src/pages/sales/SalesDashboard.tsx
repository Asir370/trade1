import React, { useEffect, useMemo, useState } from 'react';
import {
  LayoutDashboard,
  Building,
  Store,
  ShoppingCart,
  CalendarClock,
  Target,
  TrendingUp,
  CheckCircle2,
  Plus,
  Edit3,
  Tag,
  Trash2,
  RotateCcw,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import { DashboardLayout, type NavItem } from '../../components/layout/DashboardLayout';
import { StatCard } from '../../components/ui/StatCard';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { HeroBanner } from '../../components/ui/HeroBanner';
import { Modal } from '../../components/ui/Modal';
import { useAuth } from '../../context/AuthContext';
import { useData } from '../../context/DataContext';
import { useToast } from '../../context/ToastContext';
import { apiRequest } from '../../lib/api';
import { getAuthToken } from '../../lib/session';
import { buildRevenueChartData } from '../../utils/chartData';
import { formatCompactCurrency, formatCurrency, useCurrency } from '../../utils/currency';
import type { Dealer, Order, Retailer } from '../../types';

export const SALES_NAV_ITEMS: NavItem[] = [
  { label: 'Sales Overview', to: '/sales/dashboard', icon: LayoutDashboard },
  { label: 'Assigned Dealers', to: '/sales/dealers', icon: Building },
  { label: 'Assigned Retailers', to: '/sales/retailers', icon: Store },
  { label: 'Sales Orders', to: '/sales/orders', icon: ShoppingCart },
  { label: 'Follow-ups', to: '/sales/follow-ups', icon: CalendarClock },
  { label: 'Targets & Commissions', to: '/sales/targets', icon: Target },
];

type SalesTargetOp = {
  id: string;
  operationType: string;
  status: string;
  ownerId?: string;
  payload: Record<string, unknown>;
  createdAt: string;
};

type CommissionRow = {
  salesRepId: string;
  salesRepName: string;
  orders: number;
  sales: number;
  commissionRate: number;
  commission: number;
};

export const SalesDashboard: React.FC<{ section?: string }> = ({ section = 'overview' }) => {
  const { currentUser } = useAuth();
  const {
    dealers,
    retailers,
    products,
    priceLists,
    dealerSpecificPrices,
    quantityOffers,
    warehouses,
    orders,
    followUps,
    addRetailer,
    updateRetailer,
    createOrder,
    setDealerProductPrice,
    createReturn,
    addFollowUp,
    toggleFollowUpStatus,
    deleteFollowUp,
    refreshData,
  } = useData();
  const { showToast } = useToast();
  const currency = useCurrency();

  const [targetOps, setTargetOps] = useState<SalesTargetOp[]>([]);
  const [commissionRows, setCommissionRows] = useState<CommissionRow[]>([]);

  // Modals
  const [orderOpen, setOrderOpen] = useState(false);
  const [orderDealerId, setOrderDealerId] = useState('');
  const [orderWarehouseId, setOrderWarehouseId] = useState('');
  const [orderPromo, setOrderPromo] = useState('');
  const [orderNotes, setOrderNotes] = useState('');
  const [orderLines, setOrderLines] = useState<Array<{ productId: string; quantity: number }>>([{ productId: '', quantity: 10 }]);

  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkType, setBulkType] = useState<'BULK_ORDER' | 'RETAILER_SELF_ORDER'>('BULK_ORDER');
  const [bulkPartyId, setBulkPartyId] = useState('');
  const [bulkProductId, setBulkProductId] = useState('');
  const [bulkQty, setBulkQty] = useState(10);
  const [bulkPromo, setBulkPromo] = useState('');
  const [bulkNotes, setBulkNotes] = useState('');

  const [retailerOpen, setRetailerOpen] = useState(false);
  const [editingRetailer, setEditingRetailer] = useState<Retailer | null>(null);
  const [retForm, setRetForm] = useState({
    storeName: '',
    ownerName: '',
    email: '',
    phone: '',
    city: '',
    address: '',
    linkedDealerId: '',
  });

  const [priceDealer, setPriceDealer] = useState<Dealer | null>(null);
  const [customProductId, setCustomProductId] = useState('');
  const [customPriceVal, setCustomPriceVal] = useState('');

  const [followUpOpen, setFollowUpOpen] = useState(false);
  const [fuForm, setFuForm] = useState({
    accountName: '',
    accountType: 'Dealer' as 'Dealer' | 'Retailer',
    topic: '',
    dueDate: new Date().toISOString().slice(0, 10),
    priority: 'Medium' as 'High' | 'Medium' | 'Low',
  });

  const [returnOrder, setReturnOrder] = useState<Order | null>(null);
  const [returnQty, setReturnQty] = useState(1);
  const [returnReason, setReturnReason] = useState('');

  useEffect(() => {
    if (!currentUser || !getAuthToken()) return;
    let cancelled = false;
    Promise.all([
      apiRequest<SalesTargetOp[]>('/api/operations').catch(() => []),
      apiRequest<CommissionRow[]>('/api/reports/commissions').catch(() => []),
    ]).then(([ops, comms]) => {
      if (cancelled) return;
      setTargetOps(Array.isArray(ops) ? ops : []);
      setCommissionRows(Array.isArray(comms) ? comms : []);
    });
    return () => {
      cancelled = true;
    };
  }, [currentUser?.id, orders.length]);

  const assignedDealers = dealers.filter(
    (d) =>
      (currentUser?.id && d.assignedSalesRepId === currentUser.id) ||
      (currentUser?.fullName && d.assignedSalesRep.toLowerCase() === currentUser.fullName.toLowerCase())
  );
  const assignedDealerIds = new Set(assignedDealers.map((d) => d.id));
  const assignedDealerNames = new Set(assignedDealers.map((d) => d.name.toLowerCase()));

  const assignedRetailers = retailers.filter(
    (r) =>
      (currentUser?.id && r.assignedSalesRepId === currentUser.id) ||
      (currentUser?.fullName && r.assignedSalesRep.toLowerCase() === currentUser.fullName.toLowerCase()) ||
      (r.linkedDealerId && assignedDealerIds.has(r.linkedDealerId))
  );

  const scopedOrders = orders.filter(
    (o) =>
      (currentUser?.id && o.assignedSalesRepId === currentUser.id) ||
      (o.dealerId && assignedDealerIds.has(o.dealerId)) ||
      assignedDealerNames.has(o.customerName.toLowerCase())
  );

  const validScopedOrders = scopedOrders.filter((o) => o.status !== 'Cancelled');
  const totalSales = validScopedOrders.reduce((sum, o) => sum + o.totalAmount, 0);
  const pendingOrders = scopedOrders.filter((o) => o.status === 'Pending' || o.status === 'Processing');
  const openFollowUps = followUps.filter((f) => f.status !== 'Completed');

  const myTargets = targetOps.filter(
    (op) =>
      op.operationType === 'SALES_TARGET' &&
      (String(op.payload.ownerId || op.ownerId || '') === currentUser?.id)
  );
  const myCommRules = targetOps.filter(
    (op) =>
      op.operationType === 'SALES_COMMISSION' &&
      (String(op.payload.ownerId || op.ownerId || '') === currentUser?.id)
  );
  const myCommissionRow = commissionRows.find((r) => r.salesRepId === currentUser?.id);
  const activeCommissionRatePct =
    myCommRules.length > 0
      ? Number(myCommRules[0].payload.commissionRate ?? 2)
      : myCommissionRow
      ? Number((myCommissionRow.commissionRate * 100).toFixed(2))
      : 2;
  const computedCommission = myCommissionRow?.commission ?? Number(((totalSales * activeCommissionRatePct) / 100).toFixed(2));
  const currentMonthKey = new Date().toISOString().slice(0, 7);
  const activeMonthTarget = myTargets.find((t) => String(t.payload.period || '') === currentMonthKey) || myTargets[0];
  const monthlyTargetAmount = activeMonthTarget ? Number(activeMonthTarget.payload.targetAmount || 0) : 0;
  const attainmentPct = monthlyTargetAmount > 0 ? Math.min(100, Number(((totalSales / monthlyTargetAmount) * 100).toFixed(1))) : 0;

  const salesChartData = useMemo(() => {
    const base = buildRevenueChartData(scopedOrders);
    return base.map((row) => {
      const targetForMonth = monthlyTargetAmount > 0 ? monthlyTargetAmount : row.target;
      return { ...row, target: row.month === new Date().toLocaleString('en-US', { month: 'short' }) ? targetForMonth : (row.revenue > 0 ? row.target : (monthlyTargetAmount > 0 ? monthlyTargetAmount : 0)) };
    });
  }, [scopedOrders, monthlyTargetAmount]);

  const visibleOrders = scopedOrders;

  const previewDealerLine = (dealerId: string, productId: string, qty: number) => {
    const prod = products.find((p) => p.id === productId);
    const dlr = dealers.find((d) => d.id === dealerId);
    if (!prod || !dlr) return { unitPrice: 0, lineTotal: 0, label: '' };
    const custom = dealerSpecificPrices.find((dp) => dp.dealerId === dealerId && dp.productId === productId);
    let unitPrice = prod.wholesalePrice;
    let label = 'Base';
    if (custom) {
      unitPrice = custom.customPrice;
      label = 'Custom price';
    } else if (dlr.priceListId) {
      const pl = priceLists.find((p) => p.id === dlr.priceListId && p.status === 'Active');
      if (pl) {
        unitPrice = Number((prod.wholesalePrice * (1 - pl.discountPercent / 100)).toFixed(2));
        label = `${pl.name} (${pl.discountPercent}% off)`;
      }
    }
    const qOffer = quantityOffers.find((q) => q.productId === productId && qty >= q.minQuantity);
    if (qOffer && qOffer.discountPercent > 0) {
      unitPrice = Number((unitPrice * (1 - qOffer.discountPercent / 100)).toFixed(2));
      label += ` + ${qOffer.code} (${qOffer.discountPercent}% off)`;
    }
    return { unitPrice, lineTotal: Number((unitPrice * qty).toFixed(2)), label };
  };

  const orderPreviewTotal = orderLines.reduce(
    (sum, line) => sum + previewDealerLine(orderDealerId, line.productId, line.quantity).lineTotal,
    0
  );

  const handleSubmitOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    const validLines = orderLines.filter((l) => l.productId && l.quantity > 0);
    if (!orderDealerId || validLines.length === 0) return;
    try {
      const created = await createOrder({
        dealerId: orderDealerId,
        warehouseId: orderWarehouseId || warehouses[0]?.id || 'WH-1001',
        promoCode: orderPromo || undefined,
        notes: orderNotes || undefined,
        items: validLines,
      });
      showToast('Sales order created', `${created.orderNumber} (${formatCurrency(created.totalAmount, currency.option)}) submitted.`, 'success');
      setOrderOpen(false);
      setOrderPromo('');
      setOrderNotes('');
      setOrderLines([{ productId: products[0]?.id || '', quantity: 10 }]);
    } catch (err) {
      showToast('Order blocked', err instanceof Error ? err.message : 'Unable to create order.', 'error');
    }
  };

  const handleSubmitBulkOp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bulkPartyId || !bulkProductId || bulkQty < 1) return;
    try {
      const created = await apiRequest<{ referenceId?: string }>('/api/operations', {
        method: 'POST',
        body: JSON.stringify({
          operationType: bulkType,
          payload: {
            partyId: bulkPartyId,
            productId: bulkProductId,
            quantity: bulkQty,
            warehouseId: warehouses[0]?.id || 'WH-1001',
            ...(bulkPromo.trim() ? { code: bulkPromo.trim().toUpperCase() } : {}),
            ...(bulkNotes.trim() ? { notes: bulkNotes.trim() } : {}),
          },
        }),
      });
      await refreshData();
      showToast(
        bulkType === 'BULK_ORDER' ? 'Bulk order created' : 'Retailer self-order created',
        created.referenceId ? `Linked order ${created.referenceId} saved.` : 'Order saved.',
        'success'
      );
      setBulkOpen(false);
      setBulkNotes('');
      setBulkPromo('');
    } catch (err) {
      showToast('Order blocked', err instanceof Error ? err.message : 'Unable to submit order.', 'error');
    }
  };

  const handleSaveRetailer = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const linkedDealer = assignedDealers.find((d) => d.id === retForm.linkedDealerId);
      if (editingRetailer) {
        await updateRetailer(editingRetailer.id, {
          ...retForm,
          linkedDealerId: retForm.linkedDealerId || undefined,
          linkedDealer: linkedDealer?.name || 'Direct',
          assignedSalesRepId: currentUser?.id,
          assignedSalesRep: currentUser?.fullName || 'Sales Rep',
        });
        showToast('Retailer updated', `${retForm.storeName} updated.`, 'success');
      } else {
        await addRetailer({
          ...retForm,
          linkedDealerId: retForm.linkedDealerId || undefined,
          linkedDealer: linkedDealer?.name || 'Direct',
          assignedSalesRepId: currentUser?.id,
          assignedSalesRep: currentUser?.fullName || 'Sales Rep',
          monthlyVolume: 0,
          status: 'Active',
        });
        showToast('Retailer created', `${retForm.storeName} added to your territory.`, 'success');
      }
      setRetailerOpen(false);
      setEditingRetailer(null);
    } catch (err) {
      showToast('Save failed', err instanceof Error ? err.message : 'Unable to save retailer.', 'error');
    }
  };

  const pageMeta: Record<string, { title: string; subtitle: string }> = {
    overview: {
      title: 'Sales Team Dashboard',
      subtitle: 'Territory pipeline, assigned accounts, order creation, follow-ups, and quota attainment',
    },
    dealers: {
      title: 'Assigned Dealers',
      subtitle: 'Wholesale accounts, balances, credit limits, and dealer-specific pricing',
    },
    retailers: {
      title: 'Assigned Retailers',
      subtitle: 'Create, edit, and link retail outlets in your regional territory',
    },
    orders: {
      title: 'Sales Orders',
      subtitle: 'Create sales orders, bulk orders, retailer self-orders, and track status',
    },
    followups: {
      title: 'Account Follow-ups',
      subtitle: 'Schedule calls, restock reminders, and collection check-ins',
    },
    targets: {
      title: 'Targets & Commissions',
      subtitle: 'Monthly revenue attainment and configured commission rate',
    },
  };

  const currentMeta = pageMeta[section] || pageMeta.overview;

  return (
    <DashboardLayout
      navItems={SALES_NAV_ITEMS}
      pageTitle={currentMeta.title}
      pageSubtitle={currentMeta.subtitle}
    >
      {/* Quick Action Bar */}
      <div className="mb-5 flex flex-wrap items-center justify-end gap-2">
        <button
          onClick={() => {
            setOrderDealerId(assignedDealers[0]?.id || '');
            setOrderWarehouseId(warehouses[0]?.id || 'WH-1001');
            setOrderLines([{ productId: products[0]?.id || '', quantity: 10 }]);
            setOrderOpen(true);
          }}
          className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
        >
          <Plus className="h-4 w-4" /> Create Sales Order
        </button>
        <button
          onClick={() => {
            setBulkType('BULK_ORDER');
            setBulkPartyId(assignedDealers[0]?.id || '');
            setBulkProductId(products[0]?.id || '');
            setBulkOpen(true);
          }}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
        >
          <ShoppingCart className="h-4 w-4" /> Bulk / Self-Order
        </button>
        <button
          onClick={() => {
            setEditingRetailer(null);
            setRetForm({ storeName: '', ownerName: '', email: '', phone: '', city: '', address: '', linkedDealerId: assignedDealers[0]?.id || '' });
            setRetailerOpen(true);
          }}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
        >
          <Store className="h-4 w-4" /> Add Retailer
        </button>
      </div>

      {section === 'overview' && (
        <>
          <HeroBanner
            subtitle="Track assigned dealers, place orders, manage retailers, and monitor monthly targets & commissions."
            quote="Every customer conversation is an opportunity to build lasting trade trust."
            tagline="CONNECT · GROW · CLOSE"
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <StatCard index={0} to="/sales/dealers" title="Assigned Dealers" value={assignedDealers.length} subtitle={`${assignedDealers.filter((d) => d.status === 'Active').length} active`} icon={Building} accentClass="bg-emerald-50 text-emerald-600" />
            <StatCard index={1} to="/sales/retailers" title="Assigned Retailers" value={assignedRetailers.length} subtitle={`${assignedRetailers.filter((r) => r.status === 'Active').length} active`} icon={Store} accentClass="bg-teal-50 text-teal-600" />
            <StatCard index={2} to="/sales/targets" title="Total Sales" value={formatCurrency(totalSales, currency.option)} subtitle={`${validScopedOrders.length} valid order${validScopedOrders.length === 1 ? '' : 's'}`} icon={TrendingUp} accentClass="bg-emerald-50 text-emerald-700" />
            <StatCard index={3} to="/sales/targets" title={`Commission (${activeCommissionRatePct}%)`} value={formatCurrency(computedCommission, currency.option)} subtitle={monthlyTargetAmount > 0 ? `${attainmentPct}% of ${formatCurrency(monthlyTargetAmount, currency.option)}` : `${pendingOrders.length} pending orders`} icon={Target} accentClass="bg-amber-50 text-amber-600" />
          </div>
        </>
      )}

      {/* Targets & Commissions */}
      {(section === 'overview' || section === 'targets') && (
        <div className={`${section === 'overview' ? 'mt-6' : ''} rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm`}>
          <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
            <div>
              <h2 className="text-base font-bold text-slate-900 font-display">
                Sales Targets vs Actual Achievement
              </h2>
              <p className="text-xs text-slate-500">
                {monthlyTargetAmount > 0
                  ? `Active target: ${formatCurrency(monthlyTargetAmount, currency.option)} (${activeMonthTarget?.payload.period || currentMonthKey}) • Commission rate: ${activeCommissionRatePct}%`
                  : `6-month territory quota performance (${currency.code}) • Commission rate: ${activeCommissionRatePct}%`}
              </p>
            </div>
            <StatusBadge
              label={monthlyTargetAmount > 0 || totalSales > 0 ? `${attainmentPct}% Attained` : 'No Target Set'}
              variant={monthlyTargetAmount > 0 || totalSales > 0 ? 'success' : 'neutral'}
              dot
            />
          </div>

          {monthlyTargetAmount > 0 && (
            <div className="mb-5 rounded-xl border border-emerald-100 bg-emerald-50/50 p-4">
              <div className="flex flex-wrap items-center justify-between text-xs mb-2 gap-2">
                <span className="font-semibold text-emerald-900">
                  Actual: {formatCurrency(totalSales, currency.option)} / Target: {formatCurrency(monthlyTargetAmount, currency.option)}
                </span>
                <span className="font-bold text-emerald-700">
                  Earned Commission ({activeCommissionRatePct}%): {formatCurrency(computedCommission, currency.option)}
                </span>
              </div>
              <div className="h-2.5 w-full rounded-full bg-emerald-100 overflow-hidden">
                <div className="h-full rounded-full bg-emerald-600 transition-all" style={{ width: `${attainmentPct}%` }} />
              </div>
            </div>
          )}

          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={salesChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} tickFormatter={(v) => formatCompactCurrency(Number(v), currency.option)} />
                <Tooltip formatter={(val: unknown) => [formatCurrency(Number(val), currency.option), '']} />
                <Legend />
                <Bar dataKey="revenue" name="Actual Sales" fill="#059669" radius={[6, 6, 0, 0]} />
                <Bar dataKey="target" name="Monthly Target" fill="#cbd5e1" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* Follow-ups & Orders */}
      {(section === 'overview' || section === 'followups' || section === 'orders') && (
        <div className={`${section === 'overview' ? 'mt-6 grid-cols-1 lg:grid-cols-2' : 'grid-cols-1'} grid gap-6`}>
          {(section === 'overview' || section === 'followups') && (
            <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 font-display">Follow-ups Queue</h3>
                  <p className="text-xs text-slate-500">{openFollowUps.length} open follow-ups</p>
                </div>
                <button
                  onClick={() => {
                    setFuForm({
                      accountName: assignedDealers[0]?.name || '',
                      accountType: 'Dealer',
                      topic: '',
                      dueDate: new Date().toISOString().slice(0, 10),
                      priority: 'Medium',
                    });
                    setFollowUpOpen(true);
                  }}
                  className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                >
                  <Plus className="h-3.5 w-3.5" /> Schedule
                </button>
              </div>
              <div className="space-y-3">
                {followUps.length === 0 ? (
                  <p className="py-8 text-center text-xs text-slate-500">No follow-ups scheduled. Click <strong>Schedule</strong> to add one.</p>
                ) : followUps.map((f) => (
                  <div key={f.id} className="flex items-start justify-between gap-3 rounded-xl border border-slate-100 p-3.5 hover:bg-slate-50/70">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="text-xs font-bold text-slate-900 truncate">{f.accountName}</p>
                        <StatusBadge label={f.priority} />
                        <StatusBadge label={f.status} />
                      </div>
                      <p className="text-xs text-slate-600 mt-1">{f.topic}</p>
                      <p className="text-[11px] text-slate-400 mt-1">Due: {f.dueDate}</p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        onClick={() => {
                          toggleFollowUpStatus(f.id);
                          showToast('Follow-up updated', `${f.accountName} status toggled.`, 'success');
                        }}
                        className={`rounded-lg p-2 ${f.status === 'Completed' ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-500 hover:bg-emerald-50 hover:text-emerald-600'}`}
                        title="Toggle completed"
                      >
                        <CheckCircle2 className="h-4 w-4" />
                      </button>
                      <button
                        onClick={() => deleteFollowUp(f.id)}
                        className="rounded-lg p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                        title="Delete follow-up"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {(section === 'overview' || section === 'orders') && (
            <div className="rounded-2xl border border-slate-200/80 bg-white shadow-sm overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 font-display">Sales Orders</h3>
                  <p className="text-xs text-slate-500">{pendingOrders.length} pending / processing • {scopedOrders.length} total</p>
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-500 uppercase">
                    <tr>
                      <th className="px-5 py-3 font-semibold">Order</th>
                      <th className="px-4 py-3 font-semibold">Account</th>
                      <th className="px-4 py-3 font-semibold">Products</th>
                      <th className="px-4 py-3 font-semibold">Amount</th>
                      <th className="px-4 py-3 font-semibold">Status</th>
                      <th className="px-4 py-3 font-semibold text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {visibleOrders.length === 0 ? (
                      <tr><td colSpan={6} className="px-5 py-8 text-center text-xs text-slate-500">No orders found yet. Click <strong>Create Sales Order</strong> to start.</td></tr>
                    ) : visibleOrders.map((o) => (
                      <tr key={o.id} className="hover:bg-slate-50/70 align-top">
                        <td className="px-5 py-3.5">
                          <p className="font-semibold text-slate-900">{o.orderNumber}</p>
                          <p className="text-[11px] text-slate-400">{o.date}</p>
                        </td>
                        <td className="px-4 py-3.5 text-slate-700">{o.customerName}</td>
                        <td className="px-4 py-3.5">
                          {o.items && o.items.length > 0 ? o.items.map((item, idx) => (
                            <div key={`${o.id}-${idx}`} className="text-slate-700">
                              <span className="font-semibold">{item.productName}</span> × {item.quantity}
                              <span className="block text-[10px] text-slate-400">{formatCurrency(item.appliedUnitPrice, currency.option)}/u</span>
                            </div>
                          )) : `${o.itemsCount} items`}
                        </td>
                        <td className="px-4 py-3.5 font-semibold text-slate-900 whitespace-nowrap">{formatCurrency(o.totalAmount, currency.option)}</td>
                        <td className="px-4 py-3.5"><StatusBadge label={o.status} dot /></td>
                        <td className="px-4 py-3.5 text-right">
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
        </div>
      )}

      {/* Assigned Dealers / Retailers Directories */}
      {(section === 'dealers' || section === 'retailers' || section === 'overview') && (
        <div className={`${section === 'overview' ? 'mt-6' : ''} rounded-2xl border border-slate-200/80 bg-white shadow-sm overflow-hidden`}>
          <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900 font-display">
              {section === 'retailers' ? 'Assigned Retailers Directory' : 'Assigned Dealers Directory'}
            </h3>
          </div>
          <div className="overflow-x-auto">
            {section === 'retailers' ? (
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-500 uppercase">
                  <tr>
                    <th className="px-6 py-3 font-semibold">Store</th>
                    <th className="px-4 py-3 font-semibold">City</th>
                    <th className="px-4 py-3 font-semibold">Linked Dealer</th>
                    <th className="px-4 py-3 font-semibold">Status</th>
                    <th className="px-6 py-3 font-semibold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {assignedRetailers.length === 0 ? (
                    <tr><td colSpan={5} className="px-6 py-8 text-center text-xs text-slate-500">No retailers assigned yet. Click <strong>Add Retailer</strong> to create one.</td></tr>
                  ) : assignedRetailers.map((r) => (
                    <tr key={r.id}>
                      <td className="px-6 py-3.5">
                        <p className="font-semibold text-slate-900">{r.storeName}</p>
                        <p className="text-[11px] text-slate-500">{r.ownerName} • {r.phone}</p>
                      </td>
                      <td className="px-4 py-3.5 text-slate-700">{r.city}</td>
                      <td className="px-4 py-3.5 text-slate-700">{r.linkedDealer}</td>
                      <td className="px-4 py-3.5"><StatusBadge label={r.status} dot /></td>
                      <td className="px-6 py-3.5 text-right">
                        <button
                          onClick={() => {
                            setEditingRetailer(r);
                            setRetForm({
                              storeName: r.storeName,
                              ownerName: r.ownerName,
                              email: r.email,
                              phone: r.phone,
                              city: r.city,
                              address: r.address || '',
                              linkedDealerId: r.linkedDealerId || '',
                            });
                            setRetailerOpen(true);
                          }}
                          className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold text-slate-600 hover:bg-emerald-50 hover:text-emerald-700"
                        >
                          <Edit3 className="h-3.5 w-3.5" /> Edit
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-500 uppercase">
                  <tr>
                    <th className="px-6 py-3 font-semibold">Dealer</th>
                    <th className="px-4 py-3 font-semibold">Region / Price List</th>
                    <th className="px-4 py-3 font-semibold">Credit Limit</th>
                    <th className="px-4 py-3 font-semibold">Outstanding</th>
                    <th className="px-4 py-3 font-semibold">Status</th>
                    <th className="px-6 py-3 font-semibold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {assignedDealers.length === 0 ? (
                    <tr><td colSpan={6} className="px-6 py-8 text-center text-xs text-slate-500">No dealers assigned to you yet.</td></tr>
                  ) : assignedDealers.map((d) => {
                    const pl = priceLists.find((p) => p.id === d.priceListId);
                    return (
                      <tr key={d.id}>
                        <td className="px-6 py-3.5">
                          <p className="font-semibold text-slate-900">{d.name}</p>
                          <p className="text-[11px] text-slate-500">{d.contactPerson} • {d.tier}</p>
                        </td>
                        <td className="px-4 py-3.5 text-slate-700">
                          <p>{d.region}</p>
                          {pl && <p className="text-[11px] text-emerald-700 font-medium">{pl.name} ({pl.discountPercent}% off)</p>}
                        </td>
                        <td className="px-4 py-3.5 font-semibold text-slate-900">{formatCurrency(d.creditLimit, currency.option)}</td>
                        <td className="px-4 py-3.5 font-semibold text-rose-600">{formatCurrency(d.outstandingBalance, currency.option)}</td>
                        <td className="px-4 py-3.5"><StatusBadge label={d.status} dot /></td>
                        <td className="px-6 py-3.5 text-right whitespace-nowrap">
                          <button
                            onClick={() => {
                              setPriceDealer(d);
                              setCustomProductId(products[0]?.id || '');
                              setCustomPriceVal('');
                            }}
                            className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold text-emerald-700 hover:bg-emerald-50"
                          >
                            <Tag className="h-3.5 w-3.5" /> Prices
                          </button>
                          <button
                            onClick={() => {
                              setOrderDealerId(d.id);
                              setOrderWarehouseId(warehouses[0]?.id || 'WH-1001');
                              setOrderLines([{ productId: products[0]?.id || '', quantity: 10 }]);
                              setOrderOpen(true);
                            }}
                            className="ml-1 inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-emerald-700"
                          >
                            <Plus className="h-3.5 w-3.5" /> Order
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {/* Create Sales Order Modal */}
      <Modal isOpen={orderOpen} onClose={() => setOrderOpen(false)} title="Create Sales Order" subtitle="Live pricing, dealer discounts, quantity offers, and credit-limit checks applied automatically." maxWidth="max-w-2xl">
        <form onSubmit={handleSubmitOrder} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <select required value={orderDealerId} onChange={(e) => setOrderDealerId(e.target.value)} className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm">
              <option value="">Select Dealer *</option>
              {assignedDealers.map((d) => (
                <option key={d.id} value={d.id}>{d.name} (Limit {formatCurrency(d.creditLimit, currency.option)})</option>
              ))}
            </select>
            <select value={orderWarehouseId} onChange={(e) => setOrderWarehouseId(e.target.value)} className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm">
              {warehouses.map((w) => <option key={w.id} value={w.id}>{w.name} ({w.code})</option>)}
            </select>
          </div>

          <div className="space-y-2">
            {orderLines.map((line, idx) => {
              const preview = previewDealerLine(orderDealerId, line.productId, line.quantity);
              return (
                <div key={idx} className="grid grid-cols-1 sm:grid-cols-[1fr_95px_120px_auto] items-center gap-2 rounded-xl bg-slate-50 p-2.5">
                  <select
                    required
                    value={line.productId}
                    onChange={(e) => setOrderLines((prev) => prev.map((it, i) => (i === idx ? { ...it, productId: e.target.value } : it)))}
                    className="rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs"
                  >
                    <option value="">Select Product...</option>
                    {products.map((p) => (
                      <option key={p.id} value={p.id}>{p.name} ({p.sku} · Avail {p.availableQty ?? p.stockQty})</option>
                    ))}
                  </select>
                  <input
                    required
                    type="number"
                    min={1}
                    value={line.quantity}
                    onChange={(e) => setOrderLines((prev) => prev.map((it, i) => (i === idx ? { ...it, quantity: Number(e.target.value) } : it)))}
                    className="rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs"
                  />
                  <div className="text-right text-xs">
                    <p className="font-bold text-slate-900">{formatCurrency(preview.lineTotal, currency.option)}</p>
                    <p className="text-[10px] text-emerald-700 truncate">{preview.label}</p>
                  </div>
                  {orderLines.length > 1 && (
                    <button type="button" onClick={() => setOrderLines((prev) => prev.filter((_, i) => i !== idx))} className="rounded-lg p-1.5 text-rose-500 hover:bg-rose-50">
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              );
            })}
            <button
              type="button"
              onClick={() => setOrderLines((prev) => [...prev, { productId: products[0]?.id || '', quantity: 10 }])}
              className="text-xs font-semibold text-emerald-700 hover:text-emerald-800"
            >
              + Add another product line
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input placeholder="Promo Code (optional)" value={orderPromo} onChange={(e) => setOrderPromo(e.target.value)} className="rounded-xl border border-slate-200 px-3 py-2 text-sm uppercase" />
            <input placeholder="Notes (optional)" value={orderNotes} onChange={(e) => setOrderNotes(e.target.value)} className="rounded-xl border border-slate-200 px-3 py-2 text-sm" />
          </div>

          <div className="flex items-center justify-between border-t border-slate-100 pt-3">
            <div className="text-xs text-slate-500">
              Estimated Total (before promo/tax): <strong className="text-base text-slate-900 ml-1">{formatCurrency(orderPreviewTotal, currency.option)}</strong>
            </div>
            <div className="flex gap-2">
              <button type="button" onClick={() => setOrderOpen(false)} className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700">Cancel</button>
              <button type="submit" className="rounded-xl bg-emerald-600 px-5 py-2 text-sm font-semibold text-white hover:bg-emerald-700">Place Order</button>
            </div>
          </div>
        </form>
      </Modal>

      {/* Bulk / Retailer Self-Order Modal */}
      <Modal isOpen={bulkOpen} onClose={() => setBulkOpen(false)} title="Bulk Order / Retailer Self-Order" maxWidth="max-w-lg">
        <form onSubmit={handleSubmitBulkOp} className="space-y-3">
          <select value={bulkType} onChange={(e) => { const t = e.target.value as typeof bulkType; setBulkType(t); setBulkPartyId(t === 'BULK_ORDER' ? assignedDealers[0]?.id || '' : assignedRetailers[0]?.id || ''); }} className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm">
            <option value="BULK_ORDER">Bulk Order (Dealer)</option>
            <option value="RETAILER_SELF_ORDER">Retailer Self-Order</option>
          </select>
          <select required value={bulkPartyId} onChange={(e) => setBulkPartyId(e.target.value)} className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm">
            <option value="">Select {bulkType === 'BULK_ORDER' ? 'Dealer' : 'Retailer'} *</option>
            {bulkType === 'BULK_ORDER'
              ? assignedDealers.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)
              : assignedRetailers.map((r) => <option key={r.id} value={r.id}>{r.storeName} ({r.linkedDealer})</option>)}
          </select>
          <select required value={bulkProductId} onChange={(e) => setBulkProductId(e.target.value)} className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm">
            <option value="">Select Product *</option>
            {products.map((p) => <option key={p.id} value={p.id}>{p.name} ({p.sku} · Avail {p.availableQty ?? p.stockQty})</option>)}
          </select>
          <div className="grid grid-cols-2 gap-3">
            <input required type="number" min={1} placeholder="Quantity *" value={bulkQty} onChange={(e) => setBulkQty(Number(e.target.value))} className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm" />
            <input placeholder="Promo Code (optional)" value={bulkPromo} onChange={(e) => setBulkPromo(e.target.value)} className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm uppercase" />
          </div>
          <input placeholder="Notes (optional)" value={bulkNotes} onChange={(e) => setBulkNotes(e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm" />
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setBulkOpen(false)} className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700">Cancel</button>
            <button type="submit" className="rounded-xl bg-emerald-600 px-5 py-2 text-sm font-semibold text-white hover:bg-emerald-700">Submit Order</button>
          </div>
        </form>
      </Modal>

      {/* Add / Edit Retailer Modal */}
      <Modal isOpen={retailerOpen} onClose={() => setRetailerOpen(false)} title={editingRetailer ? 'Edit Retailer' : 'Add Retailer'} maxWidth="max-w-lg">
        <form onSubmit={handleSaveRetailer} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input required placeholder="Store Name *" value={retForm.storeName} onChange={(e) => setRetForm({ ...retForm, storeName: e.target.value })} className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm" />
            <input required placeholder="Owner Name *" value={retForm.ownerName} onChange={(e) => setRetForm({ ...retForm, ownerName: e.target.value })} className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm" />
            <input required type="email" placeholder="Email *" value={retForm.email} onChange={(e) => setRetForm({ ...retForm, email: e.target.value })} className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm" />
            <input required placeholder="Phone *" value={retForm.phone} onChange={(e) => setRetForm({ ...retForm, phone: e.target.value })} className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm" />
            <input required placeholder="City *" value={retForm.city} onChange={(e) => setRetForm({ ...retForm, city: e.target.value })} className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm" />
            <input placeholder="Address" value={retForm.address} onChange={(e) => setRetForm({ ...retForm, address: e.target.value })} className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm" />
            <select value={retForm.linkedDealerId} onChange={(e) => setRetForm({ ...retForm, linkedDealerId: e.target.value })} className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm sm:col-span-2">
              <option value="">Linked Dealer (Direct)</option>
              {assignedDealers.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </select>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setRetailerOpen(false)} className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700">Cancel</button>
            <button type="submit" className="rounded-xl bg-emerald-600 px-5 py-2 text-sm font-semibold text-white hover:bg-emerald-700">Save Retailer</button>
          </div>
        </form>
      </Modal>

      {/* Dealer-Specific Custom Prices Modal */}
      <Modal isOpen={Boolean(priceDealer)} onClose={() => setPriceDealer(null)} title={`Dealer Prices — ${priceDealer?.name || ''}`} maxWidth="max-w-lg">
        {priceDealer && (
          <div className="space-y-4">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!customProductId || !Number(customPriceVal)) return;
                try {
                  await setDealerProductPrice(priceDealer.id, customProductId, Number(customPriceVal));
                  showToast('Discount saved', `Custom price set for ${priceDealer.name}.`, 'success');
                  setCustomPriceVal('');
                } catch (err) {
                  showToast('Save failed', err instanceof Error ? err.message : 'Unable to save price.', 'error');
                }
              }}
              className="grid grid-cols-1 sm:grid-cols-[1fr_120px_auto] gap-2"
            >
              <select required value={customProductId} onChange={(e) => setCustomProductId(e.target.value)} className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs">
                <option value="">Select Product...</option>
                {products.map((p) => <option key={p.id} value={p.id}>{p.name} ({p.sku} — {formatCurrency(p.wholesalePrice, currency.option)})</option>)}
              </select>
              <input required type="number" step="0.01" min={0.01} placeholder={`Price (${currency.symbol})`} value={customPriceVal} onChange={(e) => setCustomPriceVal(e.target.value)} className="rounded-xl border border-slate-200 px-3 py-2 text-xs" />
              <button type="submit" className="rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700">Save</button>
            </form>
            <div className="divide-y divide-slate-100 rounded-xl border border-slate-200">
              {dealerSpecificPrices.filter((dp) => dp.dealerId === priceDealer.id).length === 0 ? (
                <p className="p-4 text-center text-xs text-slate-500">No custom prices configured for this dealer yet.</p>
              ) : dealerSpecificPrices.filter((dp) => dp.dealerId === priceDealer.id).map((dp) => {
                const prod = products.find((p) => p.id === dp.productId);
                return (
                  <div key={`${dp.dealerId}-${dp.productId}`} className="flex items-center justify-between px-4 py-2.5 text-xs">
                    <div>
                      <p className="font-semibold text-slate-900">{prod?.name || dp.productId}</p>
                      <p className="text-[11px] text-slate-500">{prod?.sku}</p>
                    </div>
                    <span className="font-bold text-emerald-700">{formatCurrency(dp.customPrice, currency.option)}</span>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </Modal>

      {/* Schedule Follow-up Modal */}
      <Modal isOpen={followUpOpen} onClose={() => setFollowUpOpen(false)} title="Schedule Follow-up" maxWidth="max-w-md">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!fuForm.accountName.trim() || !fuForm.topic.trim()) return;
            addFollowUp(fuForm);
            showToast('Follow-up scheduled', `Reminder added for ${fuForm.accountName}.`, 'success');
            setFollowUpOpen(false);
          }}
          className="space-y-3"
        >
          <input required placeholder="Account Name *" value={fuForm.accountName} onChange={(e) => setFuForm({ ...fuForm, accountName: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm" />
          <input required placeholder="Topic / Action Item *" value={fuForm.topic} onChange={(e) => setFuForm({ ...fuForm, topic: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm" />
          <div className="grid grid-cols-2 gap-3">
            <input required type="date" value={fuForm.dueDate} onChange={(e) => setFuForm({ ...fuForm, dueDate: e.target.value })} className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm" />
            <select value={fuForm.priority} onChange={(e) => setFuForm({ ...fuForm, priority: e.target.value as typeof fuForm.priority })} className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm">
              <option value="High">High Priority</option>
              <option value="Medium">Medium Priority</option>
              <option value="Low">Low Priority</option>
            </select>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setFollowUpOpen(false)} className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700">Cancel</button>
            <button type="submit" className="rounded-xl bg-emerald-600 px-5 py-2 text-sm font-semibold text-white hover:bg-emerald-700">Save</button>
          </div>
        </form>
      </Modal>

      {/* Request Sales Return Modal */}
      <Modal isOpen={Boolean(returnOrder)} onClose={() => setReturnOrder(null)} title={`Request Return — ${returnOrder?.orderNumber || ''}`} maxWidth="max-w-md">
        {returnOrder && returnOrder.items && (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                await createReturn(returnOrder.id, [{ productId: returnOrder.items![0].productId, quantity: returnQty, reason: returnReason || 'Damaged / excess stock' }]);
                showToast('Return requested', `Return submitted for ${returnOrder.orderNumber}.`, 'success');
                setReturnOrder(null);
              } catch (err) {
                showToast('Return failed', err instanceof Error ? err.message : 'Unable to request return.', 'error');
              }
            }}
            className="space-y-3"
          >
            <p className="text-xs text-slate-600">Item: <strong>{returnOrder.items[0].productName}</strong> (Ordered: {returnOrder.items[0].quantity})</p>
            <input required type="number" min={1} max={returnOrder.items[0].quantity} value={returnQty} onChange={(e) => setReturnQty(Number(e.target.value))} className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm" />
            <input required placeholder="Return reason *" value={returnReason} onChange={(e) => setReturnReason(e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm" />
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setReturnOrder(null)} className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700">Cancel</button>
              <button type="submit" className="rounded-xl bg-emerald-600 px-5 py-2 text-sm font-semibold text-white hover:bg-emerald-700">Submit Return</button>
            </div>
          </form>
        )}
      </Modal>
    </DashboardLayout>
  );
};
