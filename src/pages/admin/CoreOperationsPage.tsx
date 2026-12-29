import React, { useEffect, useState } from 'react';
import { ClipboardList, Plus, RefreshCw, CheckCircle2 } from 'lucide-react';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { ADMIN_NAV_ITEMS } from './adminNav';
import { apiRequest } from '../../lib/api';
import { useToast } from '../../context/ToastContext';
import { useData } from '../../context/DataContext';
import { useAuth } from '../../context/AuthContext';

type Operation = {
  id: string;
  operationType: string;
  referenceId?: string;
  status: string;
  territory?: string;
  payload: Record<string, unknown>;
  createdAt: string;
};

const operationTypes = [
  ['BULK_ORDER', 'Bulk Order'],
  ['RETAILER_SELF_ORDER', 'Retailer Self-Order'],
  ['PURCHASE_ORDER', 'Purchase Order'],
  ['QUANTITY_OFFER', 'Quantity Offer'],
  ['DELIVERY_ROUTE', 'Delivery Route'],
  ['SALES_TERRITORY', 'Sales Territory'],
  ['PICKING_LIST', 'Picking List'],
  ['PURCHASE_RETURN', 'Purchase Return'],
  ['SALES_TARGET', 'Sales Target'],
  ['SALES_COMMISSION', 'Sales Commission'],
] as const;

const SIBLING_GROUPS: Record<string, { title: string; types: string[] }> = {
  DELIVERY_ROUTE: { title: 'Routes & Territories', types: ['DELIVERY_ROUTE', 'SALES_TERRITORY'] },
  SALES_TERRITORY: { title: 'Routes & Territories', types: ['DELIVERY_ROUTE', 'SALES_TERRITORY'] },
  SALES_TARGET: { title: 'Targets & Commissions', types: ['SALES_TARGET', 'SALES_COMMISSION'] },
  SALES_COMMISSION: { title: 'Targets & Commissions', types: ['SALES_TARGET', 'SALES_COMMISSION'] },
};

type FieldDef = [string, string, 'text' | 'number' | 'date' | 'dealer-or-retailer' | 'retailer' | 'product' | 'supplier' | 'warehouse' | 'salesperson' | 'order'];

const FIELDS_BY_TYPE: Record<string, FieldDef[]> = {
  BULK_ORDER: [
    ['partyId', 'Dealer / Retailer *', 'dealer-or-retailer'],
    ['productId', 'Product *', 'product'],
    ['quantity', 'Quantity *', 'number'],
    ['warehouseId', 'Warehouse', 'warehouse'],
    ['code', 'Promo Code (optional)', 'text'],
  ],
  RETAILER_SELF_ORDER: [
    ['partyId', 'Retailer *', 'retailer'],
    ['productId', 'Product *', 'product'],
    ['quantity', 'Quantity *', 'number'],
    ['warehouseId', 'Warehouse', 'warehouse'],
    ['code', 'Promo Code (optional)', 'text'],
  ],
  PURCHASE_ORDER: [
    ['supplierId', 'Supplier *', 'supplier'],
    ['productId', 'Product *', 'product'],
    ['warehouseId', 'Warehouse *', 'warehouse'],
    ['quantity', 'Quantity *', 'number'],
    ['unitCost', 'Unit Cost (for profit report)', 'number'],
  ],
  PURCHASE_RETURN: [
    ['supplierId', 'Supplier *', 'supplier'],
    ['productId', 'Product *', 'product'],
    ['warehouseId', 'Warehouse *', 'warehouse'],
    ['quantity', 'Quantity *', 'number'],
  ],
  QUANTITY_OFFER: [
    ['productId', 'Product *', 'product'],
    ['minQuantity', 'Min Quantity *', 'number'],
    ['offerQuantity', 'Free Offer Qty *', 'number'],
    ['discountPercent', 'Discount % *', 'number'],
    ['code', 'Offer Code', 'text'],
    ['name', 'Offer Name', 'text'],
    ['validFrom', 'Valid From', 'date'],
    ['validTo', 'Valid To', 'date'],
  ],
  DELIVERY_ROUTE: [
    ['routeName', 'Route Name *', 'text'],
    ['territory', 'Territory *', 'text'],
    ['routeStops', 'Route Stops *', 'text'],
  ],
  SALES_TERRITORY: [
    ['territory', 'Territory *', 'text'],
    ['ownerId', 'Salesperson *', 'salesperson'],
  ],
  PICKING_LIST: [
    ['orderId', 'Order *', 'order'],
    ['warehouseId', 'Warehouse *', 'warehouse'],
  ],
  SALES_TARGET: [
    ['ownerId', 'Salesperson *', 'salesperson'],
    ['period', 'Target Period (e.g. 2026-12) *', 'text'],
    ['targetAmount', 'Target Amount *', 'number'],
  ],
  SALES_COMMISSION: [
    ['ownerId', 'Salesperson *', 'salesperson'],
    ['commissionRate', 'Commission Rate % *', 'number'],
  ],
};

export const CoreOperationsPage: React.FC<{ defaultType?: string }> = ({ defaultType }) => {
  const { showToast } = useToast();
  const { dealers, retailers, products, suppliers, warehouses, orders, refreshData } = useData();
  const { users } = useAuth();
  const salesReps = users.filter((u) => u.role === 'SALES');

  const siblingGroup = defaultType ? SIBLING_GROUPS[defaultType] : undefined;
  const [operations, setOperations] = useState<Operation[]>([]);
  const [type, setType] = useState(defaultType || operationTypes[0][0]);
  const [referenceId, setReferenceId] = useState('');
  const [territory, setTerritory] = useState('');
  const [notes, setNotes] = useState('');
  const [details, setDetails] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (defaultType) setType(defaultType);
    setDetails({});
  }, [defaultType]);

  const load = async () => {
    setLoading(true);
    try {
      const fetchAll = !defaultType || Boolean(siblingGroup);
      const rows = await apiRequest<Operation[]>(
        `/api/operations${fetchAll ? '' : `?type=${encodeURIComponent(defaultType!)}`}`
      );
      setOperations(
        siblingGroup ? rows.filter((r) => siblingGroup.types.includes(r.operationType)) : rows
      );
    } catch (error) {
      showToast('Load failed', error instanceof Error ? error.message : 'Unable to load operations.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, [defaultType]);

  const create = async () => {
    try {
      const numericFields = [
        'quantity',
        'unitCost',
        'minQuantity',
        'offerQuantity',
        'discountPercent',
        'targetAmount',
        'commissionRate',
      ];
      const mergedDetails: Record<string, string> = { ...details };
      if ((type === 'BULK_ORDER' || type === 'RETAILER_SELF_ORDER') && !mergedDetails.warehouseId && warehouses[0]) {
        mergedDetails.warehouseId = warehouses[0].id;
      }
      const payload = Object.fromEntries(
        Object.entries({ ...mergedDetails, notes })
          .filter(([, value]) => value !== '')
          .map(([key, value]) => [key, numericFields.includes(key) ? Number(value) : value])
      );
      const created = await apiRequest<Operation>('/api/operations', {
        method: 'POST',
        body: JSON.stringify({
          operationType: type,
          referenceId: referenceId || undefined,
          territory: territory || details.territory || undefined,
          payload,
        }),
      });
      setReferenceId('');
      setTerritory('');
      setNotes('');
      setDetails({});
      await Promise.all([load(), refreshData()]);
      showToast(
        'Operation created',
        created.referenceId
          ? `Saved to PostgreSQL (linked to ${created.referenceId}).`
          : 'The core operation was saved to PostgreSQL.',
        'success'
      );
    } catch (error) {
      showToast('Save failed', error instanceof Error ? error.message : 'Unable to save operation.', 'error');
    }
  };

  const completeOp = async (op: Operation) => {
    try {
      await apiRequest(`/api/operations/${op.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: 'COMPLETED' }),
      });
      await Promise.all([load(), refreshData()]);
      showToast('Operation completed', `${op.operationType.replaceAll('_', ' ')} marked completed.`, 'success');
    } catch (error) {
      showToast('Update failed', error instanceof Error ? error.message : 'Unable to complete operation.', 'error');
    }
  };

  const pageHeading = !defaultType
    ? 'Core Operations'
    : siblingGroup
    ? siblingGroup.title
    : operationTypes.find(([value]) => value === type)?.[1] || 'Core Operations';
  const activeTypeLabel = operationTypes.find(([value]) => value === type)?.[1] || 'Operation';
  const activeFields = FIELDS_BY_TYPE[type] || [];
  const selectableTypes = siblingGroup
    ? operationTypes.filter(([value]) => siblingGroup.types.includes(value))
    : operationTypes;

  const renderField = ([key, label, kind]: FieldDef) => {
    const val = details[key] || '';
    const onChange = (next: string) => setDetails((prev) => ({ ...prev, [key]: next }));
    const cls = 'w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm';

    if (kind === 'dealer-or-retailer') {
      return (
        <select key={key} value={val} onChange={(e) => onChange(e.target.value)} className={cls}>
          <option value="">{label}</option>
          <optgroup label="Dealers">
            {dealers.map((d) => <option key={d.id} value={d.id}>{d.name} ({d.region})</option>)}
          </optgroup>
          <optgroup label="Retailers">
            {retailers.map((r) => <option key={r.id} value={r.id}>{r.storeName} ({r.city})</option>)}
          </optgroup>
        </select>
      );
    }
    if (kind === 'retailer') {
      return (
        <select key={key} value={val} onChange={(e) => onChange(e.target.value)} className={cls}>
          <option value="">{label}</option>
          {retailers.map((r) => (
            <option key={r.id} value={r.id}>
              {r.storeName} ({r.linkedDealer || 'Direct'})
            </option>
          ))}
        </select>
      );
    }
    if (kind === 'product') {
      return (
        <select key={key} value={val} onChange={(e) => onChange(e.target.value)} className={cls}>
          <option value="">{label}</option>
          {products.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name} ({p.sku} · Stock {p.stockQty})
            </option>
          ))}
        </select>
      );
    }
    if (kind === 'supplier') {
      return (
        <select key={key} value={val} onChange={(e) => onChange(e.target.value)} className={cls}>
          <option value="">{label}</option>
          {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name} ({s.category})</option>)}
        </select>
      );
    }
    if (kind === 'warehouse') {
      return (
        <select key={key} value={val} onChange={(e) => onChange(e.target.value)} className={cls}>
          <option value="">{label}</option>
          {warehouses.map((w) => <option key={w.id} value={w.id}>{w.name} ({w.code})</option>)}
        </select>
      );
    }
    if (kind === 'salesperson') {
      return (
        <select key={key} value={val} onChange={(e) => onChange(e.target.value)} className={cls}>
          <option value="">{label}</option>
          {salesReps.map((u) => <option key={u.id} value={u.id}>{u.fullName} ({u.territory || 'Sales'})</option>)}
        </select>
      );
    }
    if (kind === 'order') {
      return (
        <select key={key} value={val} onChange={(e) => onChange(e.target.value)} className={cls}>
          <option value="">{label}</option>
          {orders.map((o) => <option key={o.id} value={o.id}>{o.orderNumber} — {o.customerName} ({o.status})</option>)}
        </select>
      );
    }
    return (
      <input
        key={key}
        type={kind}
        value={val}
        onChange={(e) => onChange(e.target.value)}
        placeholder={label}
        aria-label={label}
        className={cls}
      />
    );
  };

  return (
    <DashboardLayout
      navItems={ADMIN_NAV_ITEMS}
      pageTitle={pageHeading}
      pageSubtitle="Validated workflow with live orders, stock, pricing, and PostgreSQL persistence"
    >
      <div className="grid gap-6 xl:grid-cols-[420px_1fr]">
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
          <div className="mb-5 flex items-center gap-3">
            <div className="rounded-xl bg-emerald-50 p-2 text-emerald-700">
              <Plus className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-bold text-slate-900">Create {activeTypeLabel}</h2>
              <p className="text-xs text-slate-500">All entities selectable from live records</p>
            </div>
          </div>
          <div className="space-y-3">
            {(!defaultType || siblingGroup) && (
              <select
                value={type}
                onChange={(e) => {
                  setType(e.target.value);
                  setDetails({});
                }}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-medium"
              >
                {selectableTypes.map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            )}
            <input
              value={referenceId}
              onChange={(e) => setReferenceId(e.target.value)}
              placeholder="Reference / order / PO number (optional)"
              className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm"
            />
            <input
              value={territory}
              onChange={(e) => setTerritory(e.target.value)}
              placeholder="Territory or route (optional)"
              className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm"
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {activeFields.map(renderField)}
            </div>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Notes and workflow details"
              rows={3}
              className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm"
            />
            <button
              onClick={() => void create()}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800"
            >
              <Plus className="h-4 w-4" /> Save {activeTypeLabel}
            </button>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
            <div>
              <h2 className="font-bold text-slate-900">Operation register</h2>
              <p className="text-xs text-slate-500">
                {siblingGroup ? siblingGroup.title : 'Bulk, purchasing, delivery, picking, returns, offers, targets and commissions'}
              </p>
            </div>
            <button
              onClick={() => void load()}
              className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50"
              title="Refresh"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
          <div className="divide-y divide-slate-100">
            {operations.length === 0 ? (
              <div className="p-12 text-center text-sm text-slate-500">
                <ClipboardList className="mx-auto mb-2 h-8 w-8 text-slate-300" />
                No core operations recorded.
              </div>
            ) : (
              operations.map((operation) => {
                const canComplete =
                  (operation.operationType === 'PICKING_LIST' ||
                    operation.operationType === 'PURCHASE_RETURN' ||
                    operation.operationType === 'PURCHASE_ORDER') &&
                  operation.status === 'OPEN';
                return (
                  <div key={operation.id} className="flex items-center justify-between gap-4 px-5 py-4">
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-slate-900">
                        {operation.operationType.replaceAll('_', ' ')}
                      </p>
                      <p className="text-xs text-slate-500">
                        {operation.referenceId || 'No reference'}
                        {operation.territory ? ` • ${operation.territory}` : ''}
                        {operation.payload.quantity ? ` • Qty: ${String(operation.payload.quantity)}` : ''}
                        {operation.payload.commissionRate ? ` • Rate: ${String(operation.payload.commissionRate)}%` : ''}
                        {operation.payload.targetAmount ? ` • Target: ${String(operation.payload.targetAmount)}` : ''}
                        {operation.payload.discountPercent ? ` • ${String(operation.payload.discountPercent)}% off` : ''}
                      </p>
                      <p className="mt-1 text-[11px] text-slate-400">
                        {new Date(operation.createdAt).toLocaleString()}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {canComplete && (
                        <button
                          onClick={() => void completeOp(operation)}
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-700"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" /> Complete
                        </button>
                      )}
                      <span className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                        operation.status === 'DELIVERED' || operation.status === 'COMPLETED' || operation.status === 'ACTIVE' || operation.status === 'PICKED'
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-blue-50 text-blue-700'
                      }`}>
                        {operation.status} · Auto
                      </span>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
};
