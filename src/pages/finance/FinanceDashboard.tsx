import React, { useEffect, useState } from 'react';
import {
  LayoutDashboard,
  FileText,
  CreditCard,
  AlertCircle,
  PieChart,
  DollarSign,
  CheckCircle2,
  Download,
  RotateCcw,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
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
import { useData } from '../../context/DataContext';
import { useToast } from '../../context/ToastContext';
import { buildFinanceChartData } from '../../utils/chartData';
import { formatCompactCurrency, formatCurrency, useCurrency } from '../../utils/currency';
import { apiRequest, downloadFile } from '../../lib/api';
import { getAuthToken } from '../../lib/session';

export const FINANCE_NAV_ITEMS: NavItem[] = [
  { label: 'Finance Overview', to: '/finance/dashboard', icon: LayoutDashboard },
  { label: 'All Invoices', to: '/finance/invoices', icon: FileText },
  { label: 'Payments Received', to: '/finance/payments', icon: CreditCard },
  { label: 'Overdue & Partial', to: '/finance/overdue', icon: AlertCircle },
  { label: 'Returns & Refunds', to: '/finance/returns', icon: RotateCcw },
  { label: 'Financial Reports', to: '/finance/reports', icon: PieChart },
];

export const FinanceDashboard: React.FC<{ section?: string }> = ({ section = 'overview' }) => {
  const {
    invoices,
    payments,
    orders,
    dealers,
    products,
    suppliers,
    warehouses,
    returns,
    creditNotes,
    generateInvoice,
    recordPayment,
    recordRefund,
    reviewReturn,
    refreshData,
  } = useData();
  const { showToast } = useToast();
  const currency = useCurrency();
  const [collectionAmounts, setCollectionAmounts] = useState<Record<string, string>>({});

  // Refund modal
  const [refundOpen, setRefundOpen] = useState(false);
  const [refundForm, setRefundForm] = useState({ invoiceId: '', amount: '', method: 'Bank Transfer' as const, reference: '' });

  // Purchase Return form
  const [prForm, setPrForm] = useState({ supplierId: '', productId: '', warehouseId: '', quantity: 1, notes: '' });

  // Detailed finance reports
  const [commissions, setCommissions] = useState<Array<Record<string, any>>>([]);
  const [prodProfit, setProdProfit] = useState<Array<Record<string, any>>>([]);
  const [dealerProfit, setDealerProfit] = useState<Array<Record<string, any>>>([]);
  const [dealerRep, setDealerRep] = useState<Array<Record<string, any>>>([]);
  const [invSummary, setInvSummary] = useState<{ lowStockCount: number; totalOnHand: number } | null>(null);

  useEffect(() => {
    if (section !== 'reports' || !getAuthToken()) return;
    let cancelled = false;
    Promise.all([
      apiRequest<any[]>('/api/reports/commissions').catch(() => []),
      apiRequest<any[]>('/api/reports/profitability').catch(() => []),
      apiRequest<any[]>('/api/reports/profitability/dealers').catch(() => []),
      apiRequest<any[]>('/api/reports/dealers').catch(() => []),
      apiRequest<any>('/api/reports/inventory').catch(() => null),
    ]).then(([c, pp, dp, dr, inv]) => {
      if (cancelled) return;
      setCommissions(Array.isArray(c) ? c : []);
      setProdProfit(Array.isArray(pp) ? pp : []);
      setDealerProfit(Array.isArray(dp) ? dp : []);
      setDealerRep(Array.isArray(dr) ? dr : []);
      if (inv) setInvSummary(inv);
    });
    return () => { cancelled = true; };
  }, [section, invoices.length, payments.length]);

  const totalBilled = invoices.reduce((sum, i) => sum + i.totalAmount, 0);
  const totalReceived = invoices.reduce((sum, i) => sum + i.paidAmount, 0);
  const outstandingAmount = totalBilled - totalReceived;
  const overdueInvoices = invoices.filter((i) => i.status === 'Overdue');
  const partialInvoices = invoices.filter((i) => i.status === 'Partial');
  const dispatchedWithoutInvoice = orders.filter(
    (order) => (order.status === 'Dispatched' || order.status === 'Delivered') && !order.invoiceId
  );
  const financeChartData = buildFinanceChartData(invoices, payments);

  const visibleInvoices =
    section === 'overdue'
      ? invoices.filter((i) => i.status === 'Overdue' || i.status === 'Partial')
      : invoices;

  const handleExportExcel = async () => {
    try {
      await downloadFile('/api/reports/export/excel', 'E26_Trade_Report.xlsx');
      showToast('Statement exported', 'Finance statement Excel workbook downloaded.', 'success');
    } catch (error) {
      showToast('Export failed', error instanceof Error ? error.message : 'Unable to download the workbook.', 'error');
    }
  };

  const handleExportPdf = async () => {
    try {
      await downloadFile('/api/reports/export/pdf', 'E26_Trade_Report.pdf');
      showToast('PDF exported', 'Finance PDF statement downloaded.', 'success');
    } catch (error) {
      showToast('Export failed', error instanceof Error ? error.message : 'Unable to download the PDF.', 'error');
    }
  };

  const pageMeta: Record<string, { title: string; subtitle: string }> = {
    overview: { title: 'Finance & Billing Dashboard', subtitle: 'Accounts receivable, collections, overdue tracking, and financial statements' },
    invoices: { title: 'All Invoices', subtitle: 'Generate invoices for dispatched orders and collect payments' },
    payments: { title: 'Payments Received', subtitle: 'Cleared receipts, refunds, and downloadable PDF payment confirmations' },
    overdue: { title: 'Overdue & Partial', subtitle: 'Unsettled balances and installment collections' },
    returns: { title: 'Returns, Credit Notes & Refunds', subtitle: 'Review sales returns, track credit notes, record refunds, and submit purchase returns' },
    reports: { title: 'Financial Reports', subtitle: '6-month cashflow, profitability, commissions, outstanding balances, PDF & Excel exports' },
  };
  const currentMeta = pageMeta[section] || pageMeta.overview;

  return (
    <DashboardLayout navItems={FINANCE_NAV_ITEMS} pageTitle={currentMeta.title} pageSubtitle={currentMeta.subtitle}>
      {section === 'overview' && (
        <>
          <HeroBanner
            subtitle="Oversee wholesale invoices, collections, refunds, profitability, and financial statements."
            quote="Clarity in numbers fuels confident business growth."
            tagline="BILL · COLLECT · RECONCILE"
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4">
            <StatCard index={0} to="/finance/invoices" title="Total Invoices" value={invoices.length} subtitle={`${formatCurrency(totalBilled, currency.option)} billed`} icon={FileText} accentClass="bg-violet-50 text-violet-600" />
            <StatCard index={1} to="/finance/payments" title="Payments Received" value={formatCurrency(totalReceived, currency.option)} subtitle={`${payments.length} receipt${payments.length === 1 ? '' : 's'}`} icon={DollarSign} accentClass="bg-emerald-50 text-emerald-600" />
            <StatCard index={2} to="/finance/overdue" title="Outstanding Amount" value={formatCurrency(outstandingAmount, currency.option)} subtitle={outstandingAmount > 0 ? 'Pending collection' : 'All settled'} icon={CreditCard} accentClass="bg-indigo-50 text-indigo-600" />
            <StatCard index={3} to="/finance/overdue" title="Overdue Payments" value={overdueInvoices.length} subtitle={overdueInvoices.length > 0 ? 'Follow-up needed' : 'None overdue'} icon={AlertCircle} accentClass="bg-rose-50 text-rose-600" />
            <StatCard index={4} to="/finance/overdue" title="Partial Collections" value={partialInvoices.length} subtitle={partialInvoices.length > 0 ? 'installments active' : 'None partial'} icon={PieChart} accentClass="bg-amber-50 text-amber-600" />
          </div>
        </>
      )}

      {(section === 'overview' || section === 'invoices') && dispatchedWithoutInvoice.length > 0 && (
        <div className={`${section === 'overview' ? 'mt-6' : ''} rounded-2xl border border-violet-200 bg-violet-50/60 p-5`}>
          <div className="mb-3">
            <h3 className="text-sm font-bold text-violet-950">Ready to invoice</h3>
            <p className="text-xs text-violet-700">Generate invoices only after goods have been dispatched.</p>
          </div>
          <div className="space-y-2">
            {dispatchedWithoutInvoice.map((order) => (
              <div key={order.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-white p-3">
                <div>
                  <p className="text-xs font-bold text-slate-900">{order.orderNumber} · {order.customerName}</p>
                  <p className="text-xs text-slate-500">{formatCurrency(order.totalAmount, currency.option)} · {order.status}</p>
                </div>
                <button
                  onClick={async () => {
                    try {
                      const invoice = await generateInvoice(order.id);
                      showToast('Invoice generated', `${invoice.invoiceNumber} is ready for collection.`, 'success');
                    } catch (error) {
                      showToast('Invoice blocked', error instanceof Error ? error.message : 'Unable to generate invoice.', 'error');
                    }
                  }}
                  className="rounded-xl bg-violet-600 px-3 py-2 text-xs font-semibold text-white hover:bg-violet-700"
                >
                  Generate Invoice
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Financial Chart + Exports */}
      {(section === 'overview' || section === 'reports') && (
        <div className={`${section === 'overview' ? 'mt-6' : ''} rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm`}>
          <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
            <div>
              <h2 className="text-base font-bold text-slate-900 font-display">Collections vs Outstanding Receivables</h2>
              <p className="text-xs text-slate-500">
                6-month cashflow & credit aging overview ({currency.code})
                {invSummary ? ` • Low-stock alerts: ${invSummary.lowStockCount} (${invSummary.totalOnHand} units on hand)` : ''}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button onClick={handleExportExcel} className="inline-flex items-center gap-2 rounded-xl bg-violet-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-violet-700">
                <Download className="h-3.5 w-3.5" /> Export Excel
              </button>
              <button onClick={handleExportPdf} className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50">
                <Download className="h-3.5 w-3.5" /> Export PDF
              </button>
            </div>
          </div>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={financeChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} tickFormatter={(v) => formatCompactCurrency(Number(v), currency.option)} />
                <Tooltip formatter={(val: unknown) => [formatCurrency(Number(val), currency.option), '']} />
                <Legend />
                <Area type="monotone" dataKey="collected" name="Collected" stroke="#7c3aed" fill="#ede9fe" strokeWidth={2.5} />
                <Area type="monotone" dataKey="outstanding" name="Outstanding" stroke="#e11d48" fill="#ffe4e6" strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* Detailed Report Tables on /finance/reports */}
      {section === 'reports' && (
        <div className="mt-6 grid grid-cols-1 xl:grid-cols-2 gap-6">
          <div className="rounded-2xl border border-slate-200/80 bg-white shadow-sm overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100"><h3 className="text-sm font-bold text-slate-900">Sales Commissions</h3><p className="text-xs text-slate-500">Per-rep configured commission rates (default 2%)</p></div>
            <table className="w-full text-left text-xs"><thead className="bg-slate-50 text-[10px] uppercase text-slate-500"><tr><th className="px-4 py-3">Sales Rep</th><th className="px-4 py-3">Rate</th><th className="px-4 py-3">Sales</th><th className="px-4 py-3">Commission</th></tr></thead><tbody>
              {commissions.length === 0 ? <tr><td colSpan={4} className="px-4 py-6 text-center text-slate-500">No commissions yet.</td></tr> : commissions.map((c) => <tr key={String(c.salesRepId)} className="border-t border-slate-100"><td className="px-4 py-3 font-semibold">{String(c.salesRepName)}</td><td className="px-4 py-3">{Number((Number(c.commissionRate ?? 0.02) * 100).toFixed(2))}%</td><td className="px-4 py-3">{formatCurrency(Number(c.sales || 0), currency.option)}</td><td className="px-4 py-3 font-semibold text-emerald-700">{formatCurrency(Number(c.commission || 0), currency.option)}</td></tr>)}
            </tbody></table>
          </div>
          <div className="rounded-2xl border border-slate-200/80 bg-white shadow-sm overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100"><h3 className="text-sm font-bold text-slate-900">Dealer Outstanding Balances</h3></div>
            <table className="w-full text-left text-xs"><thead className="bg-slate-50 text-[10px] uppercase text-slate-500"><tr><th className="px-4 py-3">Dealer</th><th className="px-4 py-3">Ordered</th><th className="px-4 py-3">Limit</th><th className="px-4 py-3 text-right">Outstanding</th></tr></thead><tbody>
              {dealerRep.length === 0 ? <tr><td colSpan={4} className="px-4 py-6 text-center text-slate-500">No dealers yet.</td></tr> : dealerRep.map((d) => <tr key={String(d.dealerId)} className="border-t border-slate-100"><td className="px-4 py-3 font-semibold">{String(d.name)}</td><td className="px-4 py-3">{formatCurrency(Number(d.totalOrderedValue || 0), currency.option)}</td><td className="px-4 py-3">{formatCurrency(Number(d.creditLimit || 0), currency.option)}</td><td className="px-4 py-3 text-right font-semibold text-rose-600">{formatCurrency(Number(d.outstandingBalance || 0), currency.option)}</td></tr>)}
            </tbody></table>
          </div>
          <div className="rounded-2xl border border-slate-200/80 bg-white shadow-sm overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100"><h3 className="text-sm font-bold text-slate-900">Product Profitability</h3></div>
            <table className="w-full text-left text-xs"><thead className="bg-slate-50 text-[10px] uppercase text-slate-500"><tr><th className="px-4 py-3">Product</th><th className="px-4 py-3">Revenue</th><th className="px-4 py-3">Profit</th><th className="px-4 py-3">Margin</th></tr></thead><tbody>
              {prodProfit.length === 0 ? <tr><td colSpan={4} className="px-4 py-6 text-center text-slate-500">No profitability data yet.</td></tr> : prodProfit.map((r) => <tr key={String(r.productId)} className="border-t border-slate-100"><td className="px-4 py-3 font-semibold">{String(r.product)}</td><td className="px-4 py-3">{formatCurrency(Number(r.revenue || 0), currency.option)}</td><td className={`px-4 py-3 font-semibold ${Number(r.grossProfit) >= 0 ? 'text-emerald-700' : 'text-rose-600'}`}>{formatCurrency(Number(r.grossProfit || 0), currency.option)}</td><td className="px-4 py-3">{String(r.marginPercent || 0)}%</td></tr>)}
            </tbody></table>
          </div>
          <div className="rounded-2xl border border-slate-200/80 bg-white shadow-sm overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100"><h3 className="text-sm font-bold text-slate-900">Dealer Profitability</h3></div>
            <table className="w-full text-left text-xs"><thead className="bg-slate-50 text-[10px] uppercase text-slate-500"><tr><th className="px-4 py-3">Dealer</th><th className="px-4 py-3">Revenue</th><th className="px-4 py-3">Profit</th><th className="px-4 py-3">Margin</th></tr></thead><tbody>
              {dealerProfit.length === 0 ? <tr><td colSpan={4} className="px-4 py-6 text-center text-slate-500">No dealer profitability data yet.</td></tr> : dealerProfit.map((r) => <tr key={String(r.dealerId)} className="border-t border-slate-100"><td className="px-4 py-3 font-semibold">{String(r.dealerName)}</td><td className="px-4 py-3">{formatCurrency(Number(r.revenue || 0), currency.option)}</td><td className={`px-4 py-3 font-semibold ${Number(r.grossProfit) >= 0 ? 'text-emerald-700' : 'text-rose-600'}`}>{formatCurrency(Number(r.grossProfit || 0), currency.option)}</td><td className="px-4 py-3">{String(r.marginPercent || 0)}%</td></tr>)}
            </tbody></table>
          </div>
        </div>
      )}

      {/* Returns, Credit Notes, Refunds & Purchase Returns */}
      {section === 'returns' && (
        <div className="grid gap-6 xl:grid-cols-2">
          <div className="space-y-6">
            <div className="rounded-2xl border border-slate-200/80 bg-white shadow-sm overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
                <div><h3 className="text-sm font-bold text-slate-900">Sales Returns Review</h3><p className="text-xs text-slate-500">Approving restocks items & issues credit note</p></div>
                <button onClick={() => { setRefundForm({ invoiceId: invoices[0]?.id || '', amount: '', method: 'Bank Transfer', reference: '' }); setRefundOpen(true); }} className="rounded-xl bg-violet-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-violet-700">Record Refund</button>
              </div>
              <div className="divide-y divide-slate-100">
                {returns.length === 0 ? <p className="p-8 text-center text-xs text-slate-500">No return requests yet.</p> : returns.map((r) => (
                  <div key={r.id} className="p-4 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div>
                      <p className="font-bold text-slate-900">{r.returnNumber} • {dealers.find((d) => d.id === r.dealerId)?.name || r.dealerId}</p>
                      <p className="text-slate-500">Amount: {formatCurrency(r.totalReturnAmount, currency.option)}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <StatusBadge label={r.status} />
                      {r.status === 'REQUESTED' && (
                        <>
                          <button onClick={async () => { try { await reviewReturn(r.id, 'APPROVED'); showToast('Approved', `${r.returnNumber} approved & credit note issued.`, 'success'); } catch (e) { showToast('Failed', e instanceof Error ? e.message : 'Error', 'error'); } }} className="rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white">Approve</button>
                          <button onClick={async () => { try { await reviewReturn(r.id, 'REJECTED'); showToast('Rejected', `${r.returnNumber} rejected.`, 'info'); } catch (e) { showToast('Failed', e instanceof Error ? e.message : 'Error', 'error'); } }} className="rounded-lg border border-rose-200 px-2.5 py-1 text-[11px] font-semibold text-rose-600">Reject</button>
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200/80 bg-white shadow-sm overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-100"><h3 className="text-sm font-bold text-slate-900">Issued Credit Notes</h3></div>
              <div className="divide-y divide-slate-100">
                {creditNotes.length === 0 ? <p className="p-8 text-center text-xs text-slate-500">No credit notes issued yet.</p> : creditNotes.map((cn) => (
                  <div key={cn.id} className="p-4 flex items-center justify-between text-xs">
                    <div><p className="font-bold text-slate-900">{cn.creditNoteNumber}</p><p className="text-slate-500">{dealers.find((d) => d.id === cn.dealerId)?.name || cn.dealerId}</p></div>
                    <div className="text-right"><p className="font-bold text-violet-700">{formatCurrency(cn.amount, currency.option)}</p><StatusBadge label={cn.status} /></div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <form
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                await apiRequest('/api/operations', {
                  method: 'POST',
                  body: JSON.stringify({
                    operationType: 'PURCHASE_RETURN',
                    payload: {
                      supplierId: prForm.supplierId,
                      productId: prForm.productId,
                      warehouseId: prForm.warehouseId || warehouses[0]?.id || 'WH-1001',
                      quantity: prForm.quantity,
                      notes: prForm.notes,
                    },
                  }),
                });
                await refreshData();
                showToast('Purchase return created', 'Recorded in core operations.', 'success');
                setPrForm({ supplierId: '', productId: '', warehouseId: '', quantity: 1, notes: '' });
              } catch (err) {
                showToast('Failed', err instanceof Error ? err.message : 'Unable to create purchase return.', 'error');
              }
            }}
            className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm space-y-3 h-fit"
          >
            <h3 className="text-sm font-bold text-slate-900">Create Purchase Return (to Supplier)</h3>
            <select required value={prForm.supplierId} onChange={(e) => setPrForm({ ...prForm, supplierId: e.target.value })} className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm">
              <option value="">Select Supplier *</option>
              {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
            <select required value={prForm.productId} onChange={(e) => setPrForm({ ...prForm, productId: e.target.value })} className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm">
              <option value="">Select Product *</option>
              {products.map((p) => <option key={p.id} value={p.id}>{p.name} ({p.sku})</option>)}
            </select>
            <select value={prForm.warehouseId || warehouses[0]?.id || ''} onChange={(e) => setPrForm({ ...prForm, warehouseId: e.target.value })} className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm">
              {warehouses.map((w) => <option key={w.id} value={w.id}>{w.name} ({w.code})</option>)}
            </select>
            <input required type="number" min={1} placeholder="Quantity *" value={prForm.quantity} onChange={(e) => setPrForm({ ...prForm, quantity: Number(e.target.value) })} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
            <textarea rows={2} placeholder="Reason / Notes" value={prForm.notes} onChange={(e) => setPrForm({ ...prForm, notes: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
            <button type="submit" className="w-full rounded-xl bg-violet-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-violet-700">Submit Purchase Return</button>
          </form>
        </div>
      )}

      {/* Invoices & Payments */}
      {section !== 'reports' && section !== 'returns' && (
        <div className={`${section === 'overview' ? 'mt-6 grid-cols-1 lg:grid-cols-3' : section === 'invoices' && dispatchedWithoutInvoice.length > 0 ? 'mt-6 grid-cols-1' : 'grid-cols-1'} grid gap-6`}>
          {section !== 'payments' && (
            <div className={`${section === 'overview' ? 'lg:col-span-2' : ''} rounded-2xl border border-slate-200/80 bg-white shadow-sm overflow-hidden`}>
              <div className="px-6 py-4 border-b border-slate-100">
                <h3 className="text-sm font-bold text-slate-900 font-display">{section === 'overdue' ? 'Overdue & Partial Invoices' : 'Invoices Ledger'}</h3>
                <p className="text-xs text-slate-500">Record full settlement or monitor due dates</p>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-500 uppercase">
                    <tr>
                      <th className="px-6 py-3 font-semibold">Invoice</th>
                      <th className="px-4 py-3 font-semibold">Customer</th>
                      <th className="px-4 py-3 font-semibold">Total</th>
                      <th className="px-4 py-3 font-semibold">Balance</th>
                      <th className="px-4 py-3 font-semibold">Status</th>
                      <th className="px-6 py-3 font-semibold text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {visibleInvoices.length === 0 ? (
                      <tr><td colSpan={6} className="px-6 py-8 text-center text-xs text-slate-500">No invoices found.</td></tr>
                    ) : visibleInvoices.map((inv) => {
                      const balance = inv.totalAmount - inv.paidAmount;
                      return (
                        <tr key={inv.id} className="hover:bg-slate-50/70">
                          <td className="px-6 py-3.5"><p className="font-bold text-slate-900">{inv.invoiceNumber}</p><p className="text-[11px] text-slate-500">Due {inv.dueDate}</p></td>
                          <td className="px-4 py-3.5 text-slate-700">{inv.customerName}</td>
                          <td className="px-4 py-3.5 font-semibold text-slate-900">{formatCurrency(inv.totalAmount, currency.option)}</td>
                          <td className="px-4 py-3.5 font-semibold text-rose-600">{formatCurrency(balance, currency.option)}</td>
                          <td className="px-4 py-3.5"><StatusBadge label={inv.status} dot /></td>
                          <td className="px-6 py-3.5 text-right">
                            {balance > 0 ? (
                              <div className="flex items-center justify-end gap-1.5">
                                <input
                                  type="number" min={0.01} max={balance} step="0.01"
                                  value={collectionAmounts[inv.id] || ''}
                                  onChange={(e) => setCollectionAmounts((prev) => ({ ...prev, [inv.id]: e.target.value }))}
                                  placeholder="Amount"
                                  className="w-20 rounded-lg border border-slate-200 px-2 py-1.5 text-[11px]"
                                />
                                <button
                                  onClick={async () => {
                                    try {
                                      const amount = Number(collectionAmounts[inv.id]);
                                      await recordPayment(inv.id, amount);
                                      setCollectionAmounts((prev) => ({ ...prev, [inv.id]: '' }));
                                      showToast('Collection recorded', `${inv.invoiceNumber} balance updated.`, 'success');
                                    } catch (error) {
                                      showToast('Collection blocked', error instanceof Error ? error.message : 'Unable to record collection.', 'error');
                                    }
                                  }}
                                  className="inline-flex items-center gap-1 rounded-lg bg-violet-600 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-violet-700"
                                >
                                  <CheckCircle2 className="h-3.5 w-3.5" /> Collect
                                </button>
                              </div>
                            ) : (
                              <span className="text-[11px] font-semibold text-emerald-600">Settled</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {(section === 'overview' || section === 'payments') && (
            <div className="rounded-2xl border border-slate-200/80 bg-white shadow-sm overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
                <div><h3 className="text-sm font-bold text-slate-900 font-display">Recent Payments & Refunds</h3><p className="text-xs text-slate-500">Cleared transfers & PDF receipts</p></div>
                <button onClick={() => { setRefundForm({ invoiceId: invoices.find((i) => i.paidAmount > 0)?.id || '', amount: '', method: 'Bank Transfer', reference: '' }); setRefundOpen(true); }} className="rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-[11px] font-semibold text-rose-700 hover:bg-rose-100">
                  Refund
                </button>
              </div>
              <div className="divide-y divide-slate-100">
                {payments.length === 0 ? (
                  <p className="p-8 text-center text-xs text-slate-500">No payments recorded yet.</p>
                ) : payments.map((p) => (
                  <div key={p.id} className="p-4 flex items-center justify-between gap-3">
                    <div>
                      <p className="text-xs font-bold text-slate-900">{p.receiptNo}</p>
                      <p className="text-xs text-slate-600">{p.customerName}</p>
                      <p className="text-[11px] text-slate-400">{p.method} • {p.date}</p>
                    </div>
                    <div className="text-right">
                      <p className={`text-sm font-bold ${p.type === 'REFUND' ? 'text-rose-600' : 'text-emerald-600'}`}>
                        {p.type === 'REFUND' ? '-' : '+'}{formatCurrency(p.amount, currency.option)}
                      </p>
                      <StatusBadge label={p.type === 'REFUND' ? 'Refund' : p.status} />
                      <button
                        type="button"
                        className="mt-2 inline-flex items-center justify-center rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 shadow-sm hover:bg-slate-50"
                        onClick={async () => {
                          try {
                            await downloadFile(`/api/payments/${p.id}/receipt`, `${p.receiptNo}.pdf`);
                            showToast('Receipt downloaded', `${p.receiptNo} PDF downloaded.`, 'success');
                          } catch (error) {
                            showToast('Receipt failed', error instanceof Error ? error.message : 'Unable to download receipt.', 'error');
                          }
                        }}
                      >
                        Receipt PDF
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Record Refund Modal */}
      <Modal isOpen={refundOpen} onClose={() => setRefundOpen(false)} title="Record Refund" maxWidth="max-w-md">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            try {
              await recordRefund(refundForm.invoiceId, Number(refundForm.amount), refundForm.method, refundForm.reference);
              showToast('Refund recorded', `Refund of ${formatCurrency(Number(refundForm.amount), currency.option)} issued.`, 'success');
              setRefundOpen(false);
            } catch (err) {
              showToast('Refund blocked', err instanceof Error ? err.message : 'Unable to record refund.', 'error');
            }
          }}
          className="space-y-3"
        >
          <select required value={refundForm.invoiceId} onChange={(e) => setRefundForm({ ...refundForm, invoiceId: e.target.value })} className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm">
            <option value="">Select Invoice *</option>
            {invoices.filter((i) => i.paidAmount > 0).map((i) => (
              <option key={i.id} value={i.id}>{i.invoiceNumber} — {i.customerName} (Paid: {formatCurrency(i.paidAmount, currency.option)})</option>
            ))}
          </select>
          <input required type="number" step="0.01" min={0.01} placeholder={`Refund Amount (${currency.symbol}) *`} value={refundForm.amount} onChange={(e) => setRefundForm({ ...refundForm, amount: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm" />
          <input placeholder="Reference / Reason" value={refundForm.reference} onChange={(e) => setRefundForm({ ...refundForm, reference: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm" />
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setRefundOpen(false)} className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700">Cancel</button>
            <button type="submit" className="rounded-xl bg-rose-600 px-5 py-2 text-sm font-semibold text-white hover:bg-rose-700">Issue Refund</button>
          </div>
        </form>
      </Modal>
    </DashboardLayout>
  );
};
