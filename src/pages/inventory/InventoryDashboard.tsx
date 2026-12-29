import React, { useEffect, useState } from 'react';
import {
  LayoutDashboard,
  Boxes,
  Truck,
  ArrowLeftRight,
  MapPin,
  AlertTriangle,
  PackageCheck,
  Warehouse as WarehouseIcon,
  ClipboardList,
  RotateCcw,
  Plus,
  Edit3,
  Trash2,
  Search,
  Eye,
  CheckCircle2,
  SlidersHorizontal,
  ChevronLeft,
  ChevronRight,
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
import { buildInventoryChartData } from '../../utils/chartData';
import type { DispatchInfo, Order, Product, Warehouse } from '../../types';

export const INVENTORY_NAV_ITEMS: NavItem[] = [
  { label: 'Warehouse Overview', to: '/inventory/dashboard', icon: LayoutDashboard },
  { label: 'Stock Levels', to: '/inventory/stock', icon: Boxes },
  { label: 'Pending Dispatch', to: '/inventory/dispatch', icon: Truck },
  { label: 'Stock Movements', to: '/inventory/movements', icon: ArrowLeftRight },
  { label: 'Delivery Tracking', to: '/inventory/tracking', icon: MapPin },
  { label: 'Warehouses', to: '/inventory/warehouses', icon: WarehouseIcon },
  { label: 'POs & Picking', to: '/inventory/operations', icon: ClipboardList },
  { label: 'Returns Review', to: '/inventory/returns', icon: RotateCcw },
];

type OpRow = {
  id: string;
  operationType: string;
  referenceId?: string;
  status: string;
  payload: Record<string, unknown>;
  createdAt: string;
};

export const InventoryDashboard: React.FC<{ section?: string }> = ({ section = 'overview' }) => {
  const { currentUser } = useAuth();
  const {
    products,
    suppliers,
    warehouses,
    orders,
    dispatches,
    returns,
    stockMovements,
    dispatchOrder,
    updateOrderStatus,
    receiveGoods,
    adjustStock,
    createWarehouse,
    updateWarehouse,
    deleteWarehouse,
    reviewReturn,
    refreshData,
  } = useData();
  const { showToast } = useToast();

  // Stock filter & pagination
  const [stockSearch, setStockSearch] = useState('');
  const [stockCat, setStockCat] = useState('');
  const [stockPage, setStockPage] = useState(1);
  const stockPageSize = 25;

  // GRN modal
  const [grnOpen, setGrnOpen] = useState(false);
  const [grnForm, setGrnForm] = useState({ warehouseId: '', supplierId: '', productId: '', quantity: 50 });

  // Stock Adjustment modal
  const [adjOpen, setAdjOpen] = useState(false);
  const [adjForm, setAdjForm] = useState({ warehouseId: '', productId: '', quantityDelta: 0, reason: '' });

  // Dispatch modal (vehicle & driver!)
  const [dispatchTarget, setDispatchTarget] = useState<Order | null>(null);
  const [dispatchForm, setDispatchForm] = useState({
    vehicleNumber: '',
    driverName: '',
    driverPhone: '',
  });

  // Delivery Challan viewer
  const [challanView, setChallanView] = useState<DispatchInfo | null>(null);

  // Warehouses CRUD modal
  const [whOpen, setWhOpen] = useState(false);
  const [editingWh, setEditingWh] = useState<Warehouse | null>(null);
  const [whForm, setWhForm] = useState({ code: '', name: '', location: '', managerName: '', capacityUnits: 10000 });

  // Operations (PO / Picking List)
  const [ops, setOps] = useState<OpRow[]>([]);
  const [opType, setOpType] = useState<'PURCHASE_ORDER' | 'PICKING_LIST' | 'PURCHASE_RETURN'>('PURCHASE_ORDER');
  const [opSupplierId, setOpSupplierId] = useState('');
  const [opProductId, setOpProductId] = useState('');
  const [opOrderId, setOpOrderId] = useState('');
  const [opWarehouseId, setOpWarehouseId] = useState('');
  const [opQty, setOpQty] = useState(50);
  const [opUnitCost, setOpUnitCost] = useState(0);
  const [opNotes, setOpNotes] = useState('');

  const loadOps = async () => {
    if (!getAuthToken()) return;
    try {
      const rows = await apiRequest<OpRow[]>('/api/operations');
      setOps(rows.filter((r) => ['PURCHASE_ORDER', 'PICKING_LIST', 'PURCHASE_RETURN'].includes(r.operationType)));
    } catch {
      setOps([]);
    }
  };

  useEffect(() => {
    if (section === 'operations') {
      void loadOps();
    }
  }, [section]);

  const totalStock = products.reduce((sum, p) => sum + p.stockQty, 0);
  const lowStockCount = products.filter((p) => p.status !== 'In Stock').length;
  const pendingDispatch = orders.filter((o) => o.status === 'Pending' || o.status === 'Processing');
  const goodsReceivedQty = stockMovements
    .filter((m) => m.type === 'Goods Received')
    .reduce((sum, m) => sum + m.quantity, 0);
  const inventoryChartData = buildInventoryChartData(stockMovements);

  const categories = Array.from(new Set(products.map((p) => p.category).filter(Boolean))).sort();
  const filteredProducts = products.filter((p) => {
    const q = stockSearch.trim().toLowerCase();
    const okQ = !q || p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q);
    const okC = !stockCat || p.category === stockCat;
    return okQ && okC;
  });
  const totalStockPages = Math.max(1, Math.ceil(filteredProducts.length / stockPageSize));
  const safeStockPage = Math.min(stockPage, totalStockPages);
  const pagedProducts = filteredProducts.slice((safeStockPage - 1) * stockPageSize, safeStockPage * stockPageSize);

  const openGrnModal = (product?: Product) => {
    setGrnForm({
      warehouseId: warehouses[0]?.id || 'WH-1001',
      supplierId: product?.supplierId || '',
      productId: product?.id || products[0]?.id || '',
      quantity: 50,
    });
    setGrnOpen(true);
  };

  const openAdjModal = (product?: Product) => {
    setAdjForm({
      warehouseId: warehouses[0]?.id || 'WH-1001',
      productId: product?.id || products[0]?.id || '',
      quantityDelta: 10,
      reason: '',
    });
    setAdjOpen(true);
  };

  const openDispatchModal = (order: Order) => {
    setDispatchTarget(order);
    setDispatchForm({
      vehicleNumber: '',
      driverName: currentUser?.fullName || '',
      driverPhone: currentUser?.phoneNumber || '',
    });
  };

  const handleDispatchSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!dispatchTarget) return;
    try {
      await dispatchOrder(dispatchTarget.id, dispatchForm);
      showToast('Order dispatched', `${dispatchTarget.orderNumber} dispatched with vehicle ${dispatchForm.vehicleNumber}.`, 'success');
      setDispatchTarget(null);
    } catch (error) {
      showToast('Dispatch blocked', error instanceof Error ? error.message : 'Unable to dispatch order.', 'error');
    }
  };

  const handleCreateOp = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const payload: Record<string, unknown> = {
        warehouseId: opWarehouseId || warehouses[0]?.id || 'WH-1001',
        notes: opNotes,
      };
      if (opType === 'PICKING_LIST') {
        payload.orderId = opOrderId;
      } else {
        payload.supplierId = opSupplierId;
        payload.productId = opProductId;
        payload.quantity = opQty;
        if (opType === 'PURCHASE_ORDER' && opUnitCost > 0) payload.unitCost = opUnitCost;
      }
      await apiRequest('/api/operations', {
        method: 'POST',
        body: JSON.stringify({ operationType: opType, payload }),
      });
      await Promise.all([loadOps(), refreshData()]);
      showToast('Saved', `${opType.replaceAll('_', ' ')} recorded and synced with stock.`, 'success');
      setOpNotes('');
    } catch (err) {
      showToast('Save failed', err instanceof Error ? err.message : 'Unable to save operation.', 'error');
    }
  };

  const pageMeta: Record<string, { title: string; subtitle: string }> = {
    overview: { title: 'Inventory & Dispatch Dashboard', subtitle: 'Warehouse stock health, inbound GRNs, dispatch queue, and fleet tracking' },
    stock: { title: 'Stock Levels', subtitle: 'On-hand, reserved quantities, custom GRNs, and stock adjustments' },
    dispatch: { title: 'Pending Dispatch', subtitle: 'Dispatch orders with vehicle number, driver name, and phone details' },
    movements: { title: 'Stock Movements', subtitle: 'Complete audit ledger of goods received, reservations, adjustments, returns, and dispatches' },
    tracking: { title: 'Delivery Tracking', subtitle: 'View Delivery Challans, track shipments, and confirm deliveries' },
    warehouses: { title: 'Warehouses', subtitle: 'Manage warehouse locations, managers, and capacity' },
    operations: { title: 'Purchase Orders & Picking Lists', subtitle: 'Create supplier POs (auto-restock), picking lists, and purchase returns' },
    returns: { title: 'Returns Review', subtitle: 'Approve or reject dealer returns (auto-restock & credit note)' },
  };
  const currentMeta = pageMeta[section] || pageMeta.overview;
  const visibleDispatchOrders = section === 'dispatch' ? pendingDispatch : orders;

  return (
    <DashboardLayout navItems={INVENTORY_NAV_ITEMS} pageTitle={currentMeta.title} pageSubtitle={currentMeta.subtitle}>
      {/* Action Bar */}
      {(section === 'overview' || section === 'stock') && (
        <div className="mb-5 flex flex-wrap items-center justify-end gap-2">
          <button onClick={() => openGrnModal()} className="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-amber-700">
            <PackageCheck className="h-4 w-4" /> Receive GRN
          </button>
          <button onClick={() => openAdjModal()} className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50">
            <SlidersHorizontal className="h-4 w-4" /> Adjust Stock
          </button>
        </div>
      )}

      {section === 'overview' && (
        <>
          <HeroBanner
            subtitle="Monitor warehouse stock levels, custom GRNs, adjustments, and vehicle-tracked dispatches."
            quote="Precision in inventory keeps every promise on schedule."
            tagline="STOCK · DISPATCH · TRACK"
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <StatCard index={0} to="/inventory/stock" title="Total Stock" value={totalStock.toLocaleString('en-IN')} subtitle={`${products.length} SKU${products.length === 1 ? '' : 's'} tracked`} icon={Boxes} accentClass="bg-amber-50 text-amber-600" />
            <StatCard index={1} to="/inventory/stock" title="Low Stock Products" value={lowStockCount} subtitle={lowStockCount > 0 ? 'Action required' : 'All stock healthy'} icon={AlertTriangle} accentClass="bg-rose-50 text-rose-600" />
            <StatCard index={2} to="/inventory/dispatch" title="Pending Dispatch" value={pendingDispatch.length} subtitle="orders ready to ship" icon={Truck} accentClass="bg-orange-50 text-orange-600" />
            <StatCard index={3} to="/inventory/movements" title="Goods Received" value={`+${goodsReceivedQty}`} subtitle="units received" icon={PackageCheck} accentClass="bg-emerald-50 text-emerald-600" />
          </div>

          <div className="mt-6 rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm">
            <div className="mb-5">
              <h2 className="text-base font-bold text-slate-900 font-display">Weekly Warehouse Throughput</h2>
              <p className="text-xs text-slate-500">Goods received vs outbound dispatches (Units)</p>
            </div>
            <div className="h-68">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={inventoryChartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="day" tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="received" name="Goods Received" fill="#d97706" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="dispatched" name="Dispatched" fill="#1e293b" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </>
      )}

      {/* Dispatch / Stock / Movements */}
      {(section === 'overview' || section === 'dispatch' || section === 'tracking' || section === 'stock' || section === 'movements') && (
        <div className={`${section === 'overview' ? 'mt-6 grid-cols-1 lg:grid-cols-2' : 'grid-cols-1'} grid gap-6`}>
          {(section === 'overview' || section === 'dispatch' || section === 'tracking') && (
            <div className="rounded-2xl border border-slate-200/80 bg-white shadow-sm overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-100">
                <h3 className="text-sm font-bold text-slate-900 font-display">
                  {section === 'tracking' ? 'Delivery Tracking & Challans' : section === 'dispatch' ? 'Pending Dispatch Queue' : 'Dispatch & Delivery Queue'}
                </h3>
              </div>
              <div className="divide-y divide-slate-100">
                {visibleDispatchOrders.length === 0 ? (
                  <p className="p-8 text-center text-xs text-slate-500">{section === 'dispatch' ? 'No orders pending dispatch.' : 'No orders in queue yet.'}</p>
                ) : visibleDispatchOrders.map((o) => {
                  const disp = dispatches.find((d) => d.orderId === o.id);
                  return (
                    <div key={o.id} className="p-4 flex flex-wrap items-center justify-between gap-3 hover:bg-slate-50/70">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-slate-900">{o.orderNumber}</span>
                          <StatusBadge label={o.status} dot />
                        </div>
                        <p className="text-xs text-slate-600 mt-1">{o.customerName} • {o.itemsCount} items</p>
                        <p className="text-[11px] text-slate-400 mt-0.5">
                          Challan: {o.trackingCode || '—'}
                          {disp?.vehicleNumber ? ` • Vehicle: ${disp.vehicleNumber} (${disp.driverName})` : ''}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        {disp && (
                          <button
                            onClick={() => setChallanView(disp)}
                            className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                          >
                            <Eye className="h-3.5 w-3.5" /> Challan
                          </button>
                        )}
                        {o.status === 'Pending' || o.status === 'Processing' ? (
                          <button onClick={() => openDispatchModal(o)} className="rounded-xl bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-700">
                            Dispatch
                          </button>
                        ) : o.status === 'Dispatched' ? (
                          <button
                            onClick={async () => {
                              try {
                                await updateOrderStatus(o.id, 'Delivered');
                                showToast('Delivery confirmed', `${o.orderNumber} marked delivered.`, 'success');
                              } catch (error) {
                                showToast('Update failed', error instanceof Error ? error.message : 'Unable to update order.', 'error');
                              }
                            }}
                            className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
                          >
                            Mark Delivered
                          </button>
                        ) : (
                          <span className="text-xs font-semibold text-emerald-600">Completed</span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {(section === 'overview' || section === 'stock' || section === 'movements') && (
            <div className="rounded-2xl border border-slate-200/80 bg-white shadow-sm overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 font-display">
                    {section === 'movements' ? 'Stock Movement Ledger' : 'SKU Stock Levels'}
                  </h3>
                  <p className="text-xs text-slate-500">Live warehouse quantities</p>
                </div>
                {section !== 'movements' && (
                  <div className="flex items-center gap-2">
                    <div className="relative">
                      <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
                      <input
                        value={stockSearch}
                        onChange={(e) => { setStockSearch(e.target.value); setStockPage(1); }}
                        placeholder="Search SKU..."
                        className="w-36 rounded-lg border border-slate-200 bg-slate-50 pl-8 pr-2 py-1 text-xs"
                      />
                    </div>
                    <select value={stockCat} onChange={(e) => { setStockCat(e.target.value); setStockPage(1); }} className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs">
                      <option value="">All</option>
                      {categories.map((c) => <option key={c} value={c}>{c}</option>)}
                    </select>
                  </div>
                )}
              </div>
              <div className="divide-y divide-slate-100">
                {section === 'movements' ? (
                  stockMovements.length === 0 ? (
                    <p className="p-8 text-center text-xs text-slate-500">No stock movements recorded yet.</p>
                  ) : stockMovements.map((m) => (
                    <div key={m.id} className="p-4 flex items-center justify-between">
                      <div>
                        <p className="text-xs font-bold text-slate-900">{m.productName}</p>
                        <p className="text-[11px] text-slate-500">{m.reference} • {m.warehouse} • {m.date}</p>
                      </div>
                      <div className="text-right">
                        <span className={`text-sm font-bold ${m.type === 'Reservation' ? 'text-amber-600' : m.type === 'Release' ? 'text-sky-600' : m.quantity >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                          {m.type === 'Reservation' || m.type === 'Release' ? `${Math.abs(m.quantity)}` : m.quantity >= 0 ? `+${m.quantity}` : m.quantity}
                        </span>
                        <p className="text-[10px] text-slate-500">{m.type}</p>
                      </div>
                    </div>
                  ))
                ) : pagedProducts.length === 0 ? (
                  <p className="p-8 text-center text-xs text-slate-500">No matching products found.</p>
                ) : (
                  pagedProducts.map((p) => (
                    <div key={p.id} className="p-4 flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-slate-900">{p.name}</span>
                          <StatusBadge label={p.status} />
                        </div>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          <span className="font-mono">{p.sku}</span> • On hand: <strong>{p.stockQty}</strong> {p.unit} • Reorder: {p.reorderLevel}
                          {p.reservedQty ? ` (${p.reservedQty} reserved)` : ''}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button onClick={() => openGrnModal(p)} className="rounded-xl border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-xs font-semibold text-amber-800 hover:bg-amber-100">
                          GRN
                        </button>
                        <button onClick={() => openAdjModal(p)} className="rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50">
                          Adjust
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
              {section !== 'movements' && totalStockPages > 1 && (
                <div className="flex items-center justify-between border-t border-slate-100 px-5 py-3 text-xs text-slate-600">
                  <span>Page <strong>{safeStockPage}</strong> of <strong>{totalStockPages}</strong></span>
                  <div className="flex gap-1.5">
                    <button disabled={safeStockPage <= 1} onClick={() => setStockPage((p) => Math.max(1, p - 1))} className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 disabled:opacity-40"><ChevronLeft className="h-3.5 w-3.5" /> Prev</button>
                    <button disabled={safeStockPage >= totalStockPages} onClick={() => setStockPage((p) => Math.min(totalStockPages, p + 1))} className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 disabled:opacity-40">Next <ChevronRight className="h-3.5 w-3.5" /></button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Warehouses CRUD */}
      {section === 'warehouses' && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button onClick={() => { setEditingWh(null); setWhForm({ code: '', name: '', location: '', managerName: '', capacityUnits: 10000 }); setWhOpen(true); }} className="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-700">
              <Plus className="h-4 w-4" /> Add Warehouse
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {warehouses.map((w) => (
              <div key={w.id} className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
                <div className="flex items-start justify-between">
                  <div>
                    <h3 className="text-base font-bold text-slate-900">{w.name}</h3>
                    <p className="text-xs text-slate-500"><span className="font-mono">{w.code}</span> • {w.id}</p>
                  </div>
                  <StatusBadge label={w.status} dot />
                </div>
                <div className="mt-4 grid grid-cols-2 gap-3 text-xs border-t border-slate-100 pt-3">
                  <div><span className="text-slate-400 block">Location</span><span className="font-semibold text-slate-800">{w.location}</span></div>
                  <div><span className="text-slate-400 block">Manager</span><span className="font-semibold text-slate-800">{w.managerName}</span></div>
                  <div><span className="text-slate-400 block">Capacity</span><span className="font-semibold text-slate-800">{w.capacityUnits.toLocaleString('en-IN')} units</span></div>
                </div>
                <div className="mt-4 flex justify-end gap-2">
                  <button onClick={() => { setEditingWh(w); setWhForm({ code: w.code, name: w.name, location: w.location, managerName: w.managerName, capacityUnits: w.capacityUnits }); setWhOpen(true); }} className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50">
                    <Edit3 className="h-3.5 w-3.5" /> Edit
                  </button>
                  <button
                    onClick={async () => {
                      try {
                        await deleteWarehouse(w.id);
                        showToast('Warehouse deleted', `${w.name} removed.`, 'info');
                      } catch (err) {
                        showToast('Cannot delete', err instanceof Error ? err.message : 'Warehouse in use.', 'error');
                      }
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-2.5 py-1 text-xs font-semibold text-rose-600 hover:bg-rose-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" /> Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* POs & Picking Lists */}
      {section === 'operations' && (
        <div className="grid gap-6 xl:grid-cols-[400px_1fr]">
          <form onSubmit={handleCreateOp} className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm space-y-3 h-fit">
            <h3 className="font-bold text-slate-900">Create Warehouse Operation</h3>
            <select value={opType} onChange={(e) => setOpType(e.target.value as typeof opType)} className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm">
              <option value="PURCHASE_ORDER">Purchase Order (Auto-Restock)</option>
              <option value="PICKING_LIST">Picking List</option>
              <option value="PURCHASE_RETURN">Purchase Return</option>
            </select>
            <select required value={opWarehouseId || warehouses[0]?.id || ''} onChange={(e) => setOpWarehouseId(e.target.value)} className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm">
              {warehouses.map((w) => <option key={w.id} value={w.id}>{w.name} ({w.code})</option>)}
            </select>
            {opType === 'PICKING_LIST' ? (
              <select required value={opOrderId} onChange={(e) => setOpOrderId(e.target.value)} className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm">
                <option value="">Select Order *</option>
                {orders.map((o) => <option key={o.id} value={o.id}>{o.orderNumber} — {o.customerName}</option>)}
              </select>
            ) : (
              <>
                <select required value={opSupplierId} onChange={(e) => setOpSupplierId(e.target.value)} className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm">
                  <option value="">Select Supplier *</option>
                  {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
                <select required value={opProductId} onChange={(e) => setOpProductId(e.target.value)} className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm">
                  <option value="">Select Product *</option>
                  {products.map((p) => <option key={p.id} value={p.id}>{p.name} ({p.sku} · Stock {p.stockQty})</option>)}
                </select>
                <div className="grid grid-cols-2 gap-2">
                  <input required type="number" min={1} placeholder="Qty *" value={opQty} onChange={(e) => setOpQty(Number(e.target.value))} className="rounded-xl border border-slate-200 px-3 py-2 text-sm" />
                  {opType === 'PURCHASE_ORDER' && (
                    <input type="number" step="0.01" min={0} placeholder="Unit Cost" value={opUnitCost || ''} onChange={(e) => setOpUnitCost(Number(e.target.value))} className="rounded-xl border border-slate-200 px-3 py-2 text-sm" />
                  )}
                </div>
              </>
            )}
            <textarea rows={2} placeholder="Notes" value={opNotes} onChange={(e) => setOpNotes(e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
            <button type="submit" className="w-full rounded-xl bg-amber-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-amber-700">Save Operation</button>
          </form>

          <div className="rounded-2xl border border-slate-200/80 bg-white shadow-sm divide-y divide-slate-100">
            <div className="px-5 py-4"><h3 className="font-bold text-slate-900">POs, Picking Lists & Purchase Returns</h3></div>
            {ops.length === 0 ? (
              <p className="p-8 text-center text-xs text-slate-500">No warehouse operations recorded yet.</p>
            ) : ops.map((op) => (
              <div key={op.id} className="flex items-center justify-between gap-3 px-5 py-4 text-xs">
                <div>
                  <p className="font-bold text-slate-900">{op.operationType.replaceAll('_', ' ')}</p>
                  <p className="text-slate-500">
                    {op.referenceId || op.id}
                    {op.payload.quantity ? ` • Qty: ${String(op.payload.quantity)}` : ''}
                    {op.payload.unitCost ? ` • Cost: ${String(op.payload.unitCost)}` : ''}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {op.status === 'OPEN' && (
                    <button
                      onClick={async () => {
                        try {
                          await apiRequest(`/api/operations/${op.id}`, { method: 'PATCH', body: JSON.stringify({ status: 'COMPLETED' }) });
                          await Promise.all([loadOps(), refreshData()]);
                          showToast('Completed', `${op.operationType.replaceAll('_', ' ')} completed.`, 'success');
                        } catch (err) {
                          showToast('Update failed', err instanceof Error ? err.message : 'Unable to complete.', 'error');
                        }
                      }}
                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" /> Complete
                    </button>
                  )}
                  <StatusBadge label={op.status} />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Returns Review */}
      {section === 'returns' && (
        <div className="rounded-2xl border border-slate-200/80 bg-white shadow-sm overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100">
            <h3 className="text-sm font-bold text-slate-900">Dealer Return Requests</h3>
            <p className="text-xs text-slate-500">Approving restocks items and automatically issues a Credit Note</p>
          </div>
          <div className="divide-y divide-slate-100">
            {returns.length === 0 ? (
              <p className="p-8 text-center text-xs text-slate-500">No return requests submitted yet.</p>
            ) : returns.map((r) => (
              <div key={r.id} className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 text-xs">
                <div>
                  <p className="font-bold text-slate-900">{r.returnNumber} • Order {orders.find((o) => o.id === r.orderId)?.orderNumber || r.orderId}</p>
                  <p className="text-slate-500">Items: {r.items.map((it) => `${it.quantity} × ${products.find((p) => p.id === it.productId)?.name || it.productId}`).join(', ')} • Total: ₹{r.totalReturnAmount}</p>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge label={r.status} dot />
                  {r.status === 'REQUESTED' && (
                    <>
                      <button onClick={async () => { try { await reviewReturn(r.id, 'APPROVED'); showToast('Return approved', `${r.returnNumber} restocked & credit note issued.`, 'success'); } catch (e) { showToast('Failed', e instanceof Error ? e.message : 'Error', 'error'); } }} className="rounded-lg bg-emerald-600 px-3 py-1 text-[11px] font-semibold text-white">Approve</button>
                      <button onClick={async () => { try { await reviewReturn(r.id, 'REJECTED'); showToast('Return rejected', `${r.returnNumber} rejected.`, 'info'); } catch (e) { showToast('Failed', e instanceof Error ? e.message : 'Error', 'error'); } }} className="rounded-lg border border-rose-200 px-3 py-1 text-[11px] font-semibold text-rose-600">Reject</button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Receive Goods (GRN) Modal */}
      <Modal isOpen={grnOpen} onClose={() => setGrnOpen(false)} title="Receive Goods (GRN)" maxWidth="max-w-md">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            try {
              const res = await receiveGoods({
                warehouseId: grnForm.warehouseId,
                supplierId: grnForm.supplierId || undefined,
                items: [{ productId: grnForm.productId, quantity: grnForm.quantity }],
              });
              showToast('Goods Received', `${res.grnNumber || 'GRN'} recorded (+${grnForm.quantity} units).`, 'success');
              setGrnOpen(false);
            } catch (err) {
              showToast('GRN failed', err instanceof Error ? err.message : 'Unable to receive stock.', 'error');
            }
          }}
          className="space-y-3"
        >
          <select required value={grnForm.warehouseId} onChange={(e) => setGrnForm({ ...grnForm, warehouseId: e.target.value })} className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm">
            {warehouses.map((w) => <option key={w.id} value={w.id}>{w.name} ({w.code})</option>)}
          </select>
          <select value={grnForm.supplierId} onChange={(e) => setGrnForm({ ...grnForm, supplierId: e.target.value })} className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm">
            <option value="">Supplier (Optional)</option>
            {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
          <select required value={grnForm.productId} onChange={(e) => setGrnForm({ ...grnForm, productId: e.target.value })} className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm">
            {products.map((p) => <option key={p.id} value={p.id}>{p.name} ({p.sku} · On hand {p.stockQty})</option>)}
          </select>
          <input required type="number" min={1} placeholder="Quantity *" value={grnForm.quantity} onChange={(e) => setGrnForm({ ...grnForm, quantity: Number(e.target.value) })} className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm" />
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setGrnOpen(false)} className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700">Cancel</button>
            <button type="submit" className="rounded-xl bg-amber-600 px-5 py-2 text-sm font-semibold text-white hover:bg-amber-700">Record GRN</button>
          </div>
        </form>
      </Modal>

      {/* Stock Adjustment Modal */}
      <Modal isOpen={adjOpen} onClose={() => setAdjOpen(false)} title="Adjust Stock" subtitle="Positive to add stock, negative to write off/deduct." maxWidth="max-w-md">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!adjForm.quantityDelta) return;
            try {
              await adjustStock(adjForm);
              showToast('Stock adjusted', `Stock updated by ${adjForm.quantityDelta > 0 ? '+' : ''}${adjForm.quantityDelta}.`, 'success');
              setAdjOpen(false);
            } catch (err) {
              showToast('Adjustment failed', err instanceof Error ? err.message : 'Unable to adjust stock.', 'error');
            }
          }}
          className="space-y-3"
        >
          <select required value={adjForm.warehouseId} onChange={(e) => setAdjForm({ ...adjForm, warehouseId: e.target.value })} className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm">
            {warehouses.map((w) => <option key={w.id} value={w.id}>{w.name} ({w.code})</option>)}
          </select>
          <select required value={adjForm.productId} onChange={(e) => setAdjForm({ ...adjForm, productId: e.target.value })} className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm">
            {products.map((p) => <option key={p.id} value={p.id}>{p.name} ({p.sku} · On hand {p.stockQty})</option>)}
          </select>
          <input required type="number" placeholder="Quantity Delta (e.g. +10 or -5) *" value={adjForm.quantityDelta} onChange={(e) => setAdjForm({ ...adjForm, quantityDelta: Number(e.target.value) })} className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm" />
          <input required placeholder="Reason (e.g. Cycle count, damaged goods) *" value={adjForm.reason} onChange={(e) => setAdjForm({ ...adjForm, reason: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm" />
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setAdjOpen(false)} className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700">Cancel</button>
            <button type="submit" className="rounded-xl bg-amber-600 px-5 py-2 text-sm font-semibold text-white hover:bg-amber-700">Save Adjustment</button>
          </div>
        </form>
      </Modal>

      {/* Dispatch Goods Modal (Vehicle & Driver Details!) */}
      <Modal isOpen={Boolean(dispatchTarget)} onClose={() => setDispatchTarget(null)} title={`Dispatch Order — ${dispatchTarget?.orderNumber || ''}`} subtitle="Enter vehicle and driver details to generate a Delivery Challan." maxWidth="max-w-md">
        <form onSubmit={handleDispatchSubmit} className="space-y-3">
          <input required placeholder="Vehicle Number (e.g. KA-01-AB-1234) *" value={dispatchForm.vehicleNumber} onChange={(e) => setDispatchForm({ ...dispatchForm, vehicleNumber: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm uppercase" />
          <input required placeholder="Driver Name *" value={dispatchForm.driverName} onChange={(e) => setDispatchForm({ ...dispatchForm, driverName: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm" />
          <input required placeholder="Driver Phone *" value={dispatchForm.driverPhone} onChange={(e) => setDispatchForm({ ...dispatchForm, driverPhone: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm" />
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setDispatchTarget(null)} className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700">Cancel</button>
            <button type="submit" className="rounded-xl bg-amber-600 px-5 py-2 text-sm font-semibold text-white hover:bg-amber-700">Confirm Dispatch</button>
          </div>
        </form>
      </Modal>

      {/* Delivery Challan Viewer Modal */}
      <Modal isOpen={Boolean(challanView)} onClose={() => setChallanView(null)} title={`Delivery Challan — ${challanView?.challanNumber || ''}`} maxWidth="max-w-md">
        {challanView && (
          <div className="space-y-3 text-xs">
            <div className="grid grid-cols-2 gap-3 rounded-xl bg-slate-50 p-4">
              <div><span className="text-slate-400 block">Order #</span><strong className="text-slate-900">{challanView.orderNumber}</strong></div>
              <div><span className="text-slate-400 block">Status</span><StatusBadge label={challanView.status} /></div>
              <div><span className="text-slate-400 block">Vehicle #</span><strong className="text-slate-900">{challanView.vehicleNumber}</strong></div>
              <div><span className="text-slate-400 block">Warehouse</span><strong className="text-slate-900">{challanView.warehouseId}</strong></div>
              <div><span className="text-slate-400 block">Driver</span><strong className="text-slate-900">{challanView.driverName}</strong></div>
              <div><span className="text-slate-400 block">Driver Phone</span><strong className="text-slate-900">{challanView.driverPhone}</strong></div>
              <div className="col-span-2"><span className="text-slate-400 block">Dispatched At</span><strong className="text-slate-900">{new Date(challanView.dispatchedAt).toLocaleString()}</strong></div>
              {challanView.deliveredAt && (
                <div className="col-span-2"><span className="text-slate-400 block">Delivered At</span><strong className="text-emerald-700">{new Date(challanView.deliveredAt).toLocaleString()}</strong></div>
              )}
            </div>
            <div className="flex justify-end">
              <button onClick={() => setChallanView(null)} className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700">Close</button>
            </div>
          </div>
        )}
      </Modal>

      {/* Warehouse Add/Edit Modal */}
      <Modal isOpen={whOpen} onClose={() => setWhOpen(false)} title={editingWh ? 'Edit Warehouse' : 'Add Warehouse'} maxWidth="max-w-md">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            try {
              if (editingWh) {
                await updateWarehouse(editingWh.id, whForm);
                showToast('Warehouse updated', `${whForm.name} updated.`, 'success');
              } else {
                await createWarehouse(whForm);
                showToast('Warehouse created', `${whForm.name} added.`, 'success');
              }
              setWhOpen(false);
            } catch (err) {
              showToast('Save failed', err instanceof Error ? err.message : 'Unable to save warehouse.', 'error');
            }
          }}
          className="space-y-3"
        >
          <input required placeholder="Code (e.g. HUB-B) *" value={whForm.code} onChange={(e) => setWhForm({ ...whForm, code: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm uppercase" />
          <input required placeholder="Warehouse Name *" value={whForm.name} onChange={(e) => setWhForm({ ...whForm, name: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm" />
          <input required placeholder="Location / City *" value={whForm.location} onChange={(e) => setWhForm({ ...whForm, location: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm" />
          <input required placeholder="Manager Name *" value={whForm.managerName} onChange={(e) => setWhForm({ ...whForm, managerName: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm" />
          <input required type="number" min={1} placeholder="Capacity (Units) *" value={whForm.capacityUnits} onChange={(e) => setWhForm({ ...whForm, capacityUnits: Number(e.target.value) })} className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm" />
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setWhOpen(false)} className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700">Cancel</button>
            <button type="submit" className="rounded-xl bg-amber-600 px-5 py-2 text-sm font-semibold text-white hover:bg-amber-700">Save Warehouse</button>
          </div>
        </form>
      </Modal>
    </DashboardLayout>
  );
};
