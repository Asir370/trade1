import React, { useEffect, useState } from 'react';
import { Search, Download, CheckCircle2, Sliders, Plus, Edit3, Trash2, Upload, Tag, Link2, ChevronLeft, ChevronRight } from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { Modal } from '../../components/ui/Modal';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { ADMIN_NAV_ITEMS } from './adminNav';
import { useData } from '../../context/DataContext';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { buildRevenueChartData } from '../../utils/chartData';
import { apiRequest, downloadFile } from '../../lib/api';
import { getAuthToken } from '../../lib/session';
import {
  SETTINGS_STORAGE_KEY,
  formatCompactCurrency,
  formatCurrency,
  notifyCurrencyChanged,
  useCurrency,
  type CurrencyOption,
} from '../../utils/currency';
import type { Dealer, PriceList, Product, Supplier } from '../../types';

export const AdminDealersPage: React.FC = () => {
  const { dealers, priceLists, products, dealerSpecificPrices, addDealer, updateDealer, setDealerProductPrice } = useData();
  const { users } = useAuth();
  const { showToast } = useToast();
  const currency = useCurrency();
  const [search, setSearch] = useState('');
  const [open, setOpen] = useState(false);
  const [editingDealer, setEditingDealer] = useState<Dealer | null>(null);
  const [priceDealer, setPriceDealer] = useState<Dealer | null>(null);
  const [customProductId, setCustomProductId] = useState('');
  const [customPriceVal, setCustomPriceVal] = useState('');
  const salesReps = users.filter((u) => u.role === 'SALES' && u.status === 'Active');

  const EMPTY_DEALER_FORM = {
    name: '',
    contactPerson: '',
    email: '',
    phone: '',
    address: '',
    region: '',
    tier: 'Gold' as Dealer['tier'],
    creditLimit: 100000,
    priceListId: '',
    assignedSalesRepId: '',
    status: 'Active' as Dealer['status'],
  };

  const [form, setForm] = useState(EMPTY_DEALER_FORM);

  const filtered = dealers.filter(
    (d) =>
      d.name.toLowerCase().includes(search.toLowerCase()) ||
      d.region.toLowerCase().includes(search.toLowerCase()) ||
      d.assignedSalesRep.toLowerCase().includes(search.toLowerCase())
  );

  const openAdd = () => {
    setEditingDealer(null);
    setForm(EMPTY_DEALER_FORM);
    setOpen(true);
  };

  const openEdit = (dealer: Dealer) => {
    setEditingDealer(dealer);
    setForm({
      name: dealer.name,
      contactPerson: dealer.contactPerson,
      email: dealer.email,
      phone: dealer.phone,
      address: dealer.address || '',
      region: dealer.region,
      tier: dealer.tier,
      creditLimit: dealer.creditLimit,
      priceListId: dealer.priceListId || '',
      assignedSalesRepId: dealer.assignedSalesRepId || '',
      status: dealer.status,
    });
    setOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim() || !form.email.trim()) return;
    const selectedRep = salesReps.find((r) => r.id === form.assignedSalesRepId);
    const assignedSalesRep = selectedRep ? selectedRep.fullName : 'Unassigned';

    try {
      if (editingDealer) {
        await updateDealer(editingDealer.id, {
          ...form,
          assignedSalesRep,
        });
        showToast('Dealer updated', `${form.name} has been updated.`, 'success');
      } else {
        await addDealer({
          ...form,
          outstandingBalance: 0,
          assignedSalesRep,
        });
        showToast('Dealer added', `${form.name} has been added.`, 'success');
      }
      setForm(EMPTY_DEALER_FORM);
      setEditingDealer(null);
      setOpen(false);
    } catch (error) {
      showToast('Save failed', error instanceof Error ? error.message : 'Unable to save dealer.', 'error');
    }
  };

  return (
    <DashboardLayout
      navItems={ADMIN_NAV_ITEMS}
      pageTitle="Dealers"
      pageSubtitle="Authorized wholesale distributors, credit limits, and regional tiers"
    >
      <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm mb-5 flex flex-wrap items-center justify-between gap-4">
        <div className="relative flex-1 min-w-[220px] max-w-md">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search dealers, regions, or sales reps..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-10 pr-4 py-2 text-sm focus:border-blue-500 focus:bg-white focus:outline-none"
          />
        </div>
        <button
          onClick={openAdd}
          className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
        >
          <Plus className="h-4 w-4" />
          Add Dealer
        </button>
      </div>

      <div className="rounded-2xl border border-slate-200/80 bg-white shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 border-b border-slate-200/80 text-xs uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-6 py-3.5 font-semibold">Dealer</th>
                <th className="px-4 py-3.5 font-semibold">Region</th>
                <th className="px-4 py-3.5 font-semibold">Tier</th>
                <th className="px-4 py-3.5 font-semibold">Sales Rep</th>
                <th className="px-4 py-3.5 font-semibold">Credit Limit</th>
                <th className="px-4 py-3.5 font-semibold">Outstanding</th>
                <th className="px-4 py-3.5 font-semibold">Status</th>
                <th className="px-6 py-3.5 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-6 py-12 text-center text-sm text-slate-500">
                    No dealers added yet. Click <strong>Add Dealer</strong> to create one.
                  </td>
                </tr>
              ) : (
                filtered.map((d) => (
                  <tr key={d.id} className="hover:bg-slate-50/80">
                    <td className="px-6 py-4">
                      <p className="font-semibold text-slate-900">{d.name} <span className="ml-1 text-[10px] font-mono text-slate-400">{d.id}</span></p>
                      <p className="text-xs text-slate-500">
                        {d.contactPerson} • {d.phone}
                      </p>
                      {d.priceListId && (
                        <p className="text-[11px] font-medium text-emerald-700 mt-0.5">
                          {priceLists.find((pl) => pl.id === d.priceListId)?.name || d.priceListId}
                        </p>
                      )}
                      {d.address && <p className="text-[11px] text-slate-400 mt-0.5">{d.address}</p>}
                    </td>
                    <td className="px-4 py-4 text-xs text-slate-700">{d.region}</td>
                    <td className="px-4 py-4">
                      <StatusBadge label={d.tier} />
                    </td>
                    <td className="px-4 py-4 text-xs font-medium text-slate-700">
                      {d.assignedSalesRep || 'Unassigned'}
                    </td>
                    <td className="px-4 py-4 font-semibold text-slate-800">
                      {formatCurrency(d.creditLimit, currency.option)}
                    </td>
                    <td className="px-4 py-4 font-semibold text-rose-600">
                      {formatCurrency(d.outstandingBalance, currency.option)}
                    </td>
                    <td className="px-4 py-4">
                      <StatusBadge label={d.status} dot />
                    </td>
                    <td className="px-6 py-4 text-right whitespace-nowrap">
                      <button
                        onClick={() => {
                          setPriceDealer(d);
                          setCustomProductId(products[0]?.id || '');
                          setCustomPriceVal('');
                        }}
                        className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-50 transition-colors"
                      >
                        <Tag className="h-3.5 w-3.5" />
                        Prices
                      </button>
                      <button
                        onClick={() => openEdit(d)}
                        title="Edit dealer / assign sales rep"
                        className="ml-1 inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-blue-50 hover:text-blue-600 transition-colors"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                        Edit
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <Modal
        isOpen={open}
        onClose={() => {
          setOpen(false);
          setEditingDealer(null);
        }}
        title={editingDealer ? 'Edit Dealer' : 'Add Dealer'}
        subtitle="Configure dealer contact, business address, pricing tier, credit limit, and assigned sales rep."
        maxWidth="max-w-xl"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <input
              required
              placeholder="Company Name *"
              value={form.name}
              onChange={(e) => {
                const value = e.target.value;
                setForm((prev) => ({ ...prev, name: value }));
              }}
              className="rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
            />
            <input
              required
              placeholder="Contact Person *"
              value={form.contactPerson}
              onChange={(e) => {
                const value = e.target.value;
                setForm((prev) => ({ ...prev, contactPerson: value }));
              }}
              className="rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
            />
            <input
              required
              type="email"
              placeholder="Email *"
              value={form.email}
              onChange={(e) => {
                const value = e.target.value;
                setForm((prev) => ({ ...prev, email: value }));
              }}
              className="rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
            />
            <input
              required
              placeholder="Phone *"
              value={form.phone}
              onChange={(e) => {
                const value = e.target.value;
                setForm((prev) => ({ ...prev, phone: value }));
              }}
              className="rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
            />
            <input
              required
              placeholder="Region / City *"
              value={form.region}
              onChange={(e) => {
                const value = e.target.value;
                setForm((prev) => ({ ...prev, region: value }));
              }}
              className="rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
            />
            <input
              required
              type="number"
              min={0}
              placeholder={`Credit Limit (${currency.symbol}) *`}
              value={form.creditLimit}
              onChange={(e) => {
                const value = Number(e.target.value);
                setForm((prev) => ({ ...prev, creditLimit: value }));
              }}
              className="rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
            />
          </div>

          <input
            placeholder="Business Address"
            value={form.address}
            onChange={(e) => {
              const value = e.target.value;
              setForm((prev) => ({ ...prev, address: value }));
            }}
            className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <select
              value={form.tier}
              onChange={(e) => {
                const value = e.target.value as Dealer['tier'];
                setForm((prev) => ({ ...prev, tier: value }));
              }}
              className="rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm bg-white"
            >
              <option value="Platinum">Tier: Platinum</option>
              <option value="Gold">Tier: Gold</option>
              <option value="Silver">Tier: Silver</option>
            </select>

            <select
              value={form.priceListId}
              onChange={(e) => {
                const value = e.target.value;
                setForm((prev) => ({ ...prev, priceListId: value }));
              }}
              className="rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm bg-white"
            >
              <option value="">Price List (Optional)</option>
              {priceLists.map((pl) => (
                <option key={pl.id} value={pl.id}>
                  {pl.name} ({pl.discountPercent}% off)
                </option>
              ))}
            </select>

            <select
              value={form.assignedSalesRepId}
              onChange={(e) => {
                const value = e.target.value;
                setForm((prev) => ({ ...prev, assignedSalesRepId: value }));
              }}
              className="rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm bg-white"
            >
              <option value="">
                {salesReps.length > 0 ? 'Sales Rep (Optional)' : 'No Active Sales Reps'}
              </option>
              {salesReps.map((rep) => (
                <option key={rep.id} value={rep.id}>
                  {rep.fullName} ({rep.territory || 'Sales Team'})
                </option>
              ))}
            </select>

            <select
              value={form.status}
              onChange={(e) => {
                const value = e.target.value as Dealer['status'];
                setForm((prev) => ({ ...prev, status: value }));
              }}
              className="rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm bg-white"
            >
              <option value="Active">Status: Active</option>
              <option value="On Hold">Status: On Hold</option>
              <option value="Inactive">Status: Inactive</option>
            </select>
          </div>

          <div className="flex justify-end gap-2.5 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                setEditingDealer(null);
              }}
              className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-xl bg-blue-600 px-5 py-2 text-sm font-semibold text-white hover:bg-blue-700"
            >
              {editingDealer ? 'Save Changes' : 'Save Dealer'}
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={Boolean(priceDealer)}
        onClose={() => setPriceDealer(null)}
        title={`Custom Prices — ${priceDealer?.name || ''}`}
        subtitle="Dealer-specific per-SKU overrides take precedence over assigned price lists."
        maxWidth="max-w-lg"
      >
        {priceDealer && (
          <div className="space-y-4">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!customProductId || !Number(customPriceVal)) return;
                try {
                  await setDealerProductPrice(priceDealer.id, customProductId, Number(customPriceVal));
                  showToast('Custom price saved', `Updated price for ${priceDealer.name}.`, 'success');
                  setCustomPriceVal('');
                } catch (err) {
                  showToast('Save failed', err instanceof Error ? err.message : 'Unable to save custom price.', 'error');
                }
              }}
              className="grid grid-cols-1 sm:grid-cols-[1fr_120px_auto] gap-2"
            >
              <select
                required
                value={customProductId}
                onChange={(e) => setCustomProductId(e.target.value)}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
              >
                <option value="">Select Product...</option>
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.sku} — {formatCurrency(p.wholesalePrice, currency.option)})
                  </option>
                ))}
              </select>
              <input
                required
                type="number"
                step="0.01"
                min={0.01}
                placeholder={`Price (${currency.symbol})`}
                value={customPriceVal}
                onChange={(e) => setCustomPriceVal(e.target.value)}
                className="rounded-xl border border-slate-200 px-3 py-2 text-xs"
              />
              <button
                type="submit"
                className="rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
              >
                Save
              </button>
            </form>
            <div className="divide-y divide-slate-100 rounded-xl border border-slate-200">
              {dealerSpecificPrices.filter((dp) => dp.dealerId === priceDealer.id).length === 0 ? (
                <p className="p-4 text-center text-xs text-slate-500">No custom SKU prices set for this dealer yet.</p>
              ) : dealerSpecificPrices
                .filter((dp) => dp.dealerId === priceDealer.id)
                .map((dp) => {
                  const prod = products.find((p) => p.id === dp.productId);
                  return (
                    <div key={`${dp.dealerId}-${dp.productId}`} className="flex items-center justify-between px-4 py-2.5 text-xs">
                      <div>
                        <p className="font-semibold text-slate-900">{prod?.name || dp.productId}</p>
                        <p className="text-[11px] text-slate-500">{prod?.sku} • Base: {prod ? formatCurrency(prod.wholesalePrice, currency.option) : '—'}</p>
                      </div>
                      <span className="font-bold text-emerald-700">{formatCurrency(dp.customPrice, currency.option)}</span>
                    </div>
                  );
                })}
            </div>
          </div>
        )}
      </Modal>
    </DashboardLayout>
  );
};

export const AdminRetailersPage: React.FC = () => {
  const { retailers, dealers, addRetailer, updateRetailer } = useData();
  const { users } = useAuth();
  const { showToast } = useToast();
  const currency = useCurrency();
  const salesReps = users.filter((u) => u.role === 'SALES' && u.status === 'Active');
  const [search, setSearch] = useState('');
  const [open, setOpen] = useState(false);
  const [editingRetailerId, setEditingRetailerId] = useState<string | null>(null);
  const EMPTY_RET = {
    storeName: '',
    ownerName: '',
    email: '',
    phone: '',
    city: '',
    address: '',
    linkedDealerId: '',
    assignedSalesRepId: '',
    monthlyVolume: 0,
  };
  const [form, setForm] = useState(EMPTY_RET);

  const filtered = retailers.filter(
    (r) =>
      r.storeName.toLowerCase().includes(search.toLowerCase()) ||
      r.city.toLowerCase().includes(search.toLowerCase())
  );

  const handleSaveRetailer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.storeName.trim()) return;
    try {
      const selectedDealer = dealers.find((d) => d.id === form.linkedDealerId);
      const selectedRep = salesReps.find((u) => u.id === form.assignedSalesRepId);
      if (editingRetailerId) {
        await updateRetailer(editingRetailerId, {
          storeName: form.storeName,
          ownerName: form.ownerName,
          email: form.email,
          phone: form.phone,
          city: form.city,
          address: form.address,
          linkedDealerId: form.linkedDealerId || undefined,
          linkedDealer: selectedDealer?.name || 'Direct',
          assignedSalesRepId: form.assignedSalesRepId || undefined,
          assignedSalesRep: selectedRep?.fullName || 'Unassigned',
        });
        showToast('Retailer updated', `${form.storeName} has been updated.`, 'success');
      } else {
        await addRetailer({
          storeName: form.storeName,
          ownerName: form.ownerName,
          email: form.email,
          phone: form.phone,
          city: form.city,
          address: form.address,
          linkedDealerId: form.linkedDealerId || undefined,
          linkedDealer: selectedDealer?.name || 'Direct',
          assignedSalesRepId: form.assignedSalesRepId || undefined,
          assignedSalesRep: selectedRep?.fullName || 'Unassigned',
          monthlyVolume: form.monthlyVolume,
          status: 'Active',
        });
        showToast('Retailer added', `${form.storeName} has been added.`, 'success');
      }
      setForm(EMPTY_RET);
      setEditingRetailerId(null);
      setOpen(false);
    } catch (error) {
      showToast('Save failed', error instanceof Error ? error.message : 'Unable to save retailer.', 'error');
    }
  };

  return (
    <DashboardLayout
      navItems={ADMIN_NAV_ITEMS}
      pageTitle="Retailers"
      pageSubtitle="Downstream retail stores linked to E26 Trade regional dealers"
    >
      <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm mb-5 flex flex-wrap items-center justify-between gap-4">
        <div className="relative flex-1 min-w-[220px] max-w-md">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search stores or cities..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-10 pr-4 py-2 text-sm focus:border-blue-500 focus:bg-white focus:outline-none"
          />
        </div>
        <button
          onClick={() => {
            setEditingRetailerId(null);
            setForm(EMPTY_RET);
            setOpen(true);
          }}
          className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
        >
          <Plus className="h-4 w-4" />
          Add Retailer
        </button>
      </div>

      <div className="rounded-2xl border border-slate-200/80 bg-white shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 border-b border-slate-200/80 text-xs uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-6 py-3.5 font-semibold">Retail Store</th>
                <th className="px-4 py-3.5 font-semibold">City</th>
                <th className="px-4 py-3.5 font-semibold">Linked Dealer</th>
                <th className="px-4 py-3.5 font-semibold">Monthly Volume</th>
                <th className="px-4 py-3.5 font-semibold">Status</th>
                <th className="px-6 py-3.5 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-12 text-center text-sm text-slate-500">
                    No retailers added yet. Click <strong>Add Retailer</strong> to create one.
                  </td>
                </tr>
              ) : (
                filtered.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50/80">
                    <td className="px-6 py-4">
                      <p className="font-semibold text-slate-900">{r.storeName}</p>
                      <p className="text-xs text-slate-500">
                        {r.ownerName} • {r.email}
                      </p>
                    </td>
                    <td className="px-4 py-4 text-xs text-slate-700">{r.city}</td>
                    <td className="px-4 py-4 text-xs text-slate-700">{r.linkedDealer || 'Direct'}</td>
                    <td className="px-4 py-4 font-semibold text-slate-900">
                      {formatCurrency(r.monthlyVolume, currency.option)}
                    </td>
                    <td className="px-4 py-4">
                      <StatusBadge label={r.status} dot />
                    </td>
                    <td className="px-6 py-4 text-right">
                      <button
                        onClick={() => {
                          setEditingRetailerId(r.id);
                          setForm({
                            storeName: r.storeName,
                            ownerName: r.ownerName,
                            email: r.email,
                            phone: r.phone,
                            city: r.city,
                            address: r.address || '',
                            linkedDealerId: r.linkedDealerId || '',
                            assignedSalesRepId: r.assignedSalesRepId || '',
                            monthlyVolume: r.monthlyVolume,
                          });
                          setOpen(true);
                        }}
                        className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-blue-50 hover:text-blue-600"
                      >
                        <Edit3 className="h-3.5 w-3.5" /> Edit
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <Modal
        isOpen={open}
        onClose={() => {
          setOpen(false);
          setEditingRetailerId(null);
        }}
        title={editingRetailerId ? 'Edit Retailer' : 'Add Retailer'}
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleSaveRetailer} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <input
              required
              placeholder="Store Name *"
              value={form.storeName}
              onChange={(e) => setForm({ ...form, storeName: e.target.value })}
              className="rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
            />
            <input
              required
              placeholder="Owner Name *"
              value={form.ownerName}
              onChange={(e) => setForm({ ...form, ownerName: e.target.value })}
              className="rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
            />
            <input
              required
              type="email"
              placeholder="Email *"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
            />
            <input
              required
              placeholder="City *"
              value={form.city}
              onChange={(e) => setForm({ ...form, city: e.target.value })}
              className="rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
            />
            <input
              required
              placeholder="Phone *"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              className="rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
            />
            <input
              placeholder="Address"
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              className="rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
            />
            <select
              value={form.linkedDealerId}
              onChange={(e) => setForm({ ...form, linkedDealerId: e.target.value })}
              className="rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
            >
              <option value="">Linked Dealer (Direct)</option>
              {dealers.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
            <select
              value={form.assignedSalesRepId}
              onChange={(e) => setForm({ ...form, assignedSalesRepId: e.target.value })}
              className="rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm sm:col-span-2"
            >
              <option value="">Assigned Sales Rep (Unassigned)</option>
              {salesReps.map((rep) => (
                <option key={rep.id} value={rep.id}>
                  {rep.fullName}
                </option>
              ))}
            </select>
          </div>
          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-xl bg-blue-600 px-5 py-2 text-sm font-semibold text-white hover:bg-blue-700"
            >
              Save Retailer
            </button>
          </div>
        </form>
      </Modal>
    </DashboardLayout>
  );
};

export const AdminProductsPage: React.FC = () => {
  const {
    products,
    suppliers,
    warehouses,
    addProduct,
    updateProduct,
    deleteProduct,
    createWarehouse,
    bulkImportProducts,
    importProductsExcel,
  } = useData();
  const { showToast } = useToast();
  const currency = useCurrency();

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [sortBy, setSortBy] = useState<'name' | 'sku' | 'price-asc' | 'price-desc' | 'stock-asc' | 'stock-desc'>('name');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);

  const [open, setOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Product | null>(null);

  const [importOpen, setImportOpen] = useState(false);
  const [importing, setImporting] = useState(false);
  const [importSummary, setImportSummary] = useState<{
    createdCount: number;
    skippedCount: number;
    errors: Array<{ row: number; sku: string; reason: string }>;
  } | null>(null);

  const EMPTY_PRODUCT_FORM = {
    sku: '',
    name: '',
    category: '',
    description: '',
    supplierId: '',
    supplier: '',
    wholesalePrice: 0,
    unitCost: 0,
    mrp: 0,
    taxRate: 18,
    stockQty: 0,
    reorderLevel: 50,
    unit: 'Units',
  };
  const [form, setForm] = useState(EMPTY_PRODUCT_FORM);

  const categories = Array.from(new Set(products.map((p) => p.category).filter(Boolean))).sort();

  const filtered = products
    .filter((p) => {
      const q = search.trim().toLowerCase();
      const matchesSearch =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.supplier.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q);
      const matchesCat = !categoryFilter || p.category === categoryFilter;
      const matchesStatus = !statusFilter || p.status === statusFilter;
      return matchesSearch && matchesCat && matchesStatus;
    })
    .sort((a, b) => {
      if (sortBy === 'sku') return a.sku.localeCompare(b.sku);
      if (sortBy === 'price-asc') return a.wholesalePrice - b.wholesalePrice;
      if (sortBy === 'price-desc') return b.wholesalePrice - a.wholesalePrice;
      if (sortBy === 'stock-asc') return a.stockQty - b.stockQty;
      if (sortBy === 'stock-desc') return b.stockQty - a.stockQty;
      return a.name.localeCompare(b.name);
    });

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pageItems = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);

  const openAdd = () => {
    setEditingProduct(null);
    setForm(EMPTY_PRODUCT_FORM);
    setOpen(true);
  };

  const openEdit = (product: Product) => {
    setEditingProduct(product);
    setForm({
      sku: product.sku,
      name: product.name,
      category: product.category,
      description: product.description || '',
      supplierId: product.supplierId || '',
      supplier: product.supplier || '',
      wholesalePrice: product.wholesalePrice,
      unitCost: product.unitCost ?? 0,
      mrp: product.mrp,
      taxRate: product.taxRate ?? 0,
      stockQty: product.stockQty,
      reorderLevel: product.reorderLevel ?? 50,
      unit: product.unit || 'Units',
    });
    setOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.sku.trim() || !form.name.trim()) return;
    try {
      const selectedSup = suppliers.find((s) => s.id === form.supplierId);
      if (editingProduct) {
        await updateProduct(editingProduct.id, {
          sku: form.sku,
          name: form.name,
          category: form.category,
          description: form.description,
          supplierId: form.supplierId || undefined,
          supplier: selectedSup?.name || '',
          wholesalePrice: Number(form.wholesalePrice),
          unitCost: Number(form.unitCost) >= 0 ? Number(form.unitCost) : undefined,
          mrp: Number(form.mrp) > 0 ? Number(form.mrp) : Number(form.wholesalePrice),
          taxRate: Number(form.taxRate) || 0,
          reorderLevel: Math.max(0, Math.floor(Number(form.reorderLevel) || 0)),
          unit: form.unit || 'Units',
        });
        showToast('Product updated', `${form.name} (${form.sku}) updated.`, 'success');
      } else {
        await addProduct({
          sku: form.sku,
          name: form.name,
          category: form.category,
          description: form.description,
          supplierId: form.supplierId || undefined,
          supplier: selectedSup?.name || '',
          wholesalePrice: Number(form.wholesalePrice),
          unitCost: Number(form.unitCost) > 0 ? Number(form.unitCost) : undefined,
          mrp: Number(form.mrp) > 0 ? Number(form.mrp) : Number(form.wholesalePrice),
          taxRate: Number(form.taxRate) || 0,
          stockQty: Math.max(0, Math.floor(Number(form.stockQty) || 0)),
          reorderLevel: Math.max(0, Math.floor(Number(form.reorderLevel) || 0)),
          unit: form.unit || 'Units',
        });
        showToast('Product added', `${form.name} (${form.sku}) added to catalog.`, 'success');
      }
      setForm(EMPTY_PRODUCT_FORM);
      setEditingProduct(null);
      setOpen(false);
    } catch (error) {
      showToast('Save failed', error instanceof Error ? error.message : 'Unable to save product.', 'error');
    }
  };

  const handleCreateDefaultWarehouse = async () => {
    try {
      await createWarehouse({
        code: 'MAIN',
        name: 'Main Warehouse',
        location: 'Primary Distribution Center',
        managerName: 'Warehouse Manager',
        capacityUnits: 50000,
      });
      showToast('Warehouse created', 'Main Warehouse is ready for opening stock.', 'success');
    } catch (error) {
      showToast('Warehouse setup failed', error instanceof Error ? error.message : 'Unable to create warehouse.', 'error');
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteProduct(deleteTarget.id);
      showToast('Product deleted', `${deleteTarget.name} (${deleteTarget.sku}) removed.`, 'info');
      setDeleteTarget(null);
    } catch (error) {
      showToast('Delete failed', error instanceof Error ? error.message : 'Unable to delete product.', 'error');
    }
  };

  const downloadCsvTemplate = () => {
    const header = 'sku,name,category,supplier,unit,baseWholesalePrice,unitCost,mrp,taxRate,reorderLevel,initialStockQty';
    const sample1 = 'SKU-DEMO-001,Sample Rice 5kg,Grains,Apex Foods Supply,Bags,450,350,550,5,50,200';
    const sample2 = 'SKU-DEMO-002,Sample Juice 1L,Beverages,Metro Beverages Co,Units,90,65,120,12,30,150';
    const blob = new Blob([[header, sample1, sample2].join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'E26_Trade_Products_Template.csv';
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const parseCsvLine = (line: string): string[] => {
    const out: string[] = [];
    let current = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') {
          current += '"';
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (ch === ',' && !inQuotes) {
        out.push(current.trim());
        current = '';
      } else {
        current += ch;
      }
    }
    out.push(current.trim());
    return out;
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImporting(true);
    setImportSummary(null);
    try {
      const isExcel = file.name.toLowerCase().endsWith('.xlsx');
      if (isExcel) {
        const base64 = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result || ''));
          reader.onerror = () => reject(new Error('Failed to read Excel file.'));
          reader.readAsDataURL(file);
        });
        const res = await importProductsExcel(file.name, base64);
        setImportSummary(res);
        showToast('Import complete', `Created ${res.createdCount} product(s), skipped ${res.skippedCount}.`, res.createdCount > 0 ? 'success' : 'info');
      } else {
        const text = await file.text();
        const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
        if (lines.length < 2) {
          throw new Error('CSV must include a header row and at least one product row.');
        }
        const headers = parseCsvLine(lines[0]).map((h) => h.toLowerCase().replace(/[^a-z0-9]/g, ''));
        const getCol = (cols: string[], keys: string[]) => {
          for (const key of keys) {
            const idx = headers.indexOf(key);
            if (idx >= 0 && cols[idx] !== undefined) return cols[idx].trim();
          }
          return '';
        };
        const rows = lines.slice(1).map((line) => {
          const cols = parseCsvLine(line);
          const wholesale = Number(getCol(cols, ['basewholesaleprice', 'wholesaleprice', 'price', 'rate']));
          const costStr = getCol(cols, ['unitcost', 'costprice', 'cost', 'purchaseprice']);
          const mrpStr = getCol(cols, ['mrp', 'retailprice']);
          const taxStr = getCol(cols, ['taxrate', 'tax', 'gst', 'gstpercent']);
          const reorderStr = getCol(cols, ['reorderlevel', 'reorder', 'minstock']);
          const stockStr = getCol(cols, ['initialstockqty', 'openingstock', 'stock', 'stockqty', 'qty']);
          return {
            sku: getCol(cols, ['sku', 'skucode', 'code']),
            name: getCol(cols, ['name', 'productname', 'product']),
            category: getCol(cols, ['category', 'cat']),
            supplier: getCol(cols, ['supplier', 'suppliername', 'vendor']) || undefined,
            supplierId: getCol(cols, ['supplierid']) || undefined,
            unit: getCol(cols, ['unit', 'uom']) || 'Units',
            baseWholesalePrice: wholesale,
            unitCost: costStr !== '' ? Number(costStr) : undefined,
            mrp: mrpStr !== '' ? Number(mrpStr) : undefined,
            taxRate: taxStr !== '' ? Number(taxStr) : 0,
            reorderLevel: reorderStr !== '' ? Number(reorderStr) : 50,
            initialStockQty: stockStr !== '' ? Number(stockStr) : 0,
          };
        });
        const res = await bulkImportProducts(rows);
        setImportSummary(res);
        showToast('Import complete', `Created ${res.createdCount} product(s), skipped ${res.skippedCount}.`, res.createdCount > 0 ? 'success' : 'info');
      }
    } catch (error) {
      showToast('Import failed', error instanceof Error ? error.message : 'Unable to import products.', 'error');
    } finally {
      setImporting(false);
      e.target.value = '';
    }
  };

  return (
    <DashboardLayout
      navItems={ADMIN_NAV_ITEMS}
      pageTitle="Products"
      pageSubtitle="Master wholesale catalog, SKU pricing, tax rates, cost prices, supplier links, and bulk import"
    >
      <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-[260px]">
          <div className="relative flex-1 min-w-[200px] max-w-xs">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search SKU, product, or supplier..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-10 pr-4 py-2 text-sm focus:border-blue-500 focus:bg-white focus:outline-none"
            />
          </div>
          <select
            aria-label="Filter by category"
            value={categoryFilter}
            onChange={(e) => {
              setCategoryFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700"
          >
            <option value="">All Categories</option>
            {categories.map((cat) => (
              <option key={cat} value={cat}>{cat}</option>
            ))}
          </select>
          <select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700"
          >
            <option value="">All Statuses</option>
            <option value="In Stock">In Stock</option>
            <option value="Low Stock">Low Stock</option>
            <option value="Out of Stock">Out of Stock</option>
          </select>
          <select
            aria-label="Sort products"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700"
          >
            <option value="name">Sort: Name (A–Z)</option>
            <option value="sku">Sort: SKU (A–Z)</option>
            <option value="price-asc">Sort: Price (Low → High)</option>
            <option value="price-desc">Sort: Price (High → Low)</option>
            <option value="stock-asc">Sort: Stock (Low → High)</option>
            <option value="stock-desc">Sort: Stock (High → Low)</option>
          </select>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => {
              setImportSummary(null);
              setImportOpen(true);
            }}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Upload className="h-4 w-4" />
            Bulk Import (CSV / Excel)
          </button>
          <button
            onClick={openAdd}
            className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
          >
            <Plus className="h-4 w-4" />
            Add Product
          </button>
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200/80 bg-white shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 border-b border-slate-200/80 text-xs uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-6 py-3.5 font-semibold">SKU & Product</th>
                <th className="px-4 py-3.5 font-semibold">Category</th>
                <th className="px-4 py-3.5 font-semibold">Wholesale / Cost</th>
                <th className="px-4 py-3.5 font-semibold">Tax</th>
                <th className="px-4 py-3.5 font-semibold">Stock / Reorder</th>
                <th className="px-4 py-3.5 font-semibold">Status</th>
                <th className="px-6 py-3.5 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {pageItems.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-6 py-12 text-center text-sm text-slate-500">
                    {products.length === 0 ? (
                      <>No products in catalog yet. Click <strong>Add Product</strong> or <strong>Bulk Import</strong> to create products.</>
                    ) : (
                      <>No matching products found for your current search or filters.</>
                    )}
                  </td>
                </tr>
              ) : (
                pageItems.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50/80">
                    <td className="px-6 py-4">
                      <p className="font-semibold text-slate-900">{p.name}</p>
                      <p className="text-xs text-slate-500">
                        <span className="font-mono">{p.sku}</span> • <span className="text-slate-400">{p.id}</span>
                        {p.supplier ? ` • ${p.supplier}` : ''}
                      </p>
                    </td>
                    <td className="px-4 py-4 text-xs text-slate-700">{p.category}</td>
                    <td className="px-4 py-4">
                      <p className="font-semibold text-slate-900">
                        {formatCurrency(p.wholesalePrice, currency.option)}{' '}
                        <span className="text-xs font-normal text-slate-400">(MRP {formatCurrency(p.mrp, currency.option)})</span>
                      </p>
                      <p className="text-[11px] text-slate-500">
                        Cost: {p.unitCost !== undefined && p.unitCost > 0 ? formatCurrency(p.unitCost, currency.option) : 'Not set'}
                      </p>
                    </td>
                    <td className="px-4 py-4 text-xs font-medium text-slate-700">{p.taxRate ?? 0}%</td>
                    <td className="px-4 py-4">
                      <p className="font-semibold text-slate-800">{p.stockQty} {p.unit}</p>
                      <p className="text-[11px] text-slate-400">Reorder at {p.reorderLevel}</p>
                    </td>
                    <td className="px-4 py-4">
                      <StatusBadge label={p.status} dot />
                    </td>
                    <td className="px-6 py-4 text-right whitespace-nowrap">
                      <button
                        onClick={() => openEdit(p)}
                        className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-blue-50 hover:text-blue-600"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                        Edit
                      </button>
                      <button
                        onClick={() => setDeleteTarget(p)}
                        className="ml-1 inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Delete
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 px-6 py-3.5 text-xs text-slate-600">
          <div className="flex items-center gap-3">
            <span>
              Showing <strong>{filtered.length === 0 ? 0 : (safePage - 1) * pageSize + 1}</strong>–
              <strong>{Math.min(safePage * pageSize, filtered.length)}</strong> of <strong>{filtered.length}</strong> products
            </span>
            <select
              aria-label="Rows per page"
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value));
                setPage(1);
              }}
              className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs"
            >
              <option value={25}>25 / page</option>
              <option value={50}>50 / page</option>
              <option value={100}>100 / page</option>
            </select>
          </div>
          <div className="flex items-center gap-2">
            <button
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 font-semibold disabled:opacity-40 hover:bg-slate-50"
            >
              <ChevronLeft className="h-3.5 w-3.5" /> Prev
            </button>
            <span>Page <strong>{safePage}</strong> of <strong>{totalPages}</strong></span>
            <button
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 font-semibold disabled:opacity-40 hover:bg-slate-50"
            >
              Next <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Add / Edit Product Modal */}
      <Modal
        isOpen={open}
        onClose={() => {
          setOpen(false);
          setEditingProduct(null);
        }}
        title={editingProduct ? 'Edit Product' : 'Add Product'}
        subtitle="Configure SKU pricing, unit cost (for profit reporting), tax rate, reorder level, and linked supplier."
        maxWidth="max-w-xl"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <input
              required
              placeholder="SKU *"
              value={form.sku}
              onChange={(e) => setForm({ ...form, sku: e.target.value })}
              className="rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
            />
            <input
              required
              placeholder="Product Name *"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
            />
            <input
              required
              placeholder="Category *"
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
              className="rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
            />
            <select
              value={form.supplierId}
              onChange={(e) => setForm({ ...form, supplierId: e.target.value })}
              className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm"
            >
              <option value="">Supplier (Optional)</option>
              {suppliers.map((s) => (
                <option key={s.id} value={s.id}>{s.name} ({s.id})</option>
              ))}
            </select>
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-500">Wholesale Price ({currency.symbol}) *</label>
              <input
                required
                type="number"
                step="0.01"
                min={0.01}
                value={form.wholesalePrice || ''}
                onChange={(e) => setForm({ ...form, wholesalePrice: Number(e.target.value) })}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-500">Unit Cost ({currency.symbol})</label>
              <input
                type="number"
                step="0.01"
                min={0}
                placeholder="For profit margins"
                value={form.unitCost || ''}
                onChange={(e) => setForm({ ...form, unitCost: Number(e.target.value) })}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-500">MRP ({currency.symbol})</label>
              <input
                type="number"
                step="0.01"
                min={0}
                value={form.mrp || ''}
                onChange={(e) => setForm({ ...form, mrp: Number(e.target.value) })}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-500">Tax Rate / GST (%)</label>
              <input
                type="number"
                step="0.01"
                min={0}
                max={50}
                value={form.taxRate}
                onChange={(e) => setForm({ ...form, taxRate: Number(e.target.value) })}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-500">Reorder Level</label>
              <input
                type="number"
                min={0}
                value={form.reorderLevel}
                onChange={(e) => setForm({ ...form, reorderLevel: Number(e.target.value) })}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-500">Unit</label>
              <input
                placeholder="Units / Bags / Cartons"
                value={form.unit}
                onChange={(e) => setForm({ ...form, unit: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
              />
            </div>
            {!editingProduct && (
              <div className="sm:col-span-2">
                <label className="mb-1 block text-[11px] font-semibold text-slate-500">Opening / Initial Stock Qty *</label>
                <input
                  required
                  type="number"
                  min={0}
                  value={form.stockQty}
                  onChange={(e) => setForm({ ...form, stockQty: Number(e.target.value) })}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
                />
                {Number(form.stockQty) > 0 && warehouses.length === 0 && (
                  <div className="mt-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs text-amber-900">
                    <p className="font-semibold">A warehouse is required for opening stock.</p>
                    <p className="mt-0.5">Create the default warehouse here, then save the product again.</p>
                    <button
                      type="button"
                      onClick={handleCreateDefaultWarehouse}
                      className="mt-2 rounded-lg bg-amber-600 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-amber-700"
                    >
                      Create Main Warehouse
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
          <div className="flex justify-end gap-2.5 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                setEditingProduct(null);
              }}
              className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-xl bg-blue-600 px-5 py-2 text-sm font-semibold text-white hover:bg-blue-700"
            >
              {editingProduct ? 'Save Changes' : 'Save Product'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Bulk Import Modal (CSV / Excel) */}
      <Modal
        isOpen={importOpen}
        onClose={() => setImportOpen(false)}
        title="Bulk Product Import (CSV / Excel)"
        subtitle="Upload up to 2,000 products at once with automatic SKU duplicate detection and supplier linking."
        maxWidth="max-w-lg"
      >
        <div className="space-y-4">
          <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-5 text-center">
            <Upload className="mx-auto mb-2 h-8 w-8 text-slate-400" />
            <p className="text-sm font-semibold text-slate-800">Upload CSV or Excel (.xlsx)</p>
            <p className="mt-1 text-xs text-slate-500">
              Columns: sku, name, category, supplier, unit, baseWholesalePrice, unitCost, mrp, taxRate, reorderLevel, initialStockQty
            </p>
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              <label className={`cursor-pointer rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 ${importing ? 'opacity-60 pointer-events-none' : ''}`}>
                {importing ? 'Importing...' : 'Choose CSV / Excel File'}
                <input
                  type="file"
                  accept=".csv,.xlsx"
                  onChange={handleFileUpload}
                  className="hidden"
                />
              </label>
              <button
                type="button"
                onClick={downloadCsvTemplate}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <Download className="h-3.5 w-3.5" />
                Download Template
              </button>
            </div>
          </div>

          {importSummary && (
            <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-2 text-xs">
              <div className="flex items-center gap-4">
                <span className="font-bold text-emerald-700">Created: {importSummary.createdCount}</span>
                <span className="font-bold text-amber-700">Skipped: {importSummary.skippedCount}</span>
              </div>
              {importSummary.errors.length > 0 && (
                <div className="max-h-40 overflow-y-auto rounded-lg bg-rose-50 p-2.5 text-rose-700 space-y-1">
                  {importSummary.errors.map((err, i) => (
                    <p key={i}>Row {err.row} ({err.sku || 'no SKU'}): {err.reason}</p>
                  ))}
                </div>
              )}
            </div>
          )}

          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => setImportOpen(false)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700"
            >
              Close
            </button>
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        title="Delete product?"
        description={deleteTarget ? `Permanently delete ${deleteTarget.name} (${deleteTarget.sku}) from the catalog?` : ''}
        confirmLabel="Delete Product"
        onConfirm={handleDelete}
        onClose={() => setDeleteTarget(null)}
      />
    </DashboardLayout>
  );
};

export const AdminSuppliersPage: React.FC = () => {
  const { suppliers, products, addSupplier, mapSupplierProducts } = useData();
  const { showToast } = useToast();
  const [open, setOpen] = useState(false);
  const [detailOpen, setDetailOpen] = useState(false);
  const [selectedSupplier, setSelectedSupplier] = useState<Supplier | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [mapProductId, setMapProductId] = useState('');
  const currency = useCurrency();
  const [form, setForm] = useState({
    name: '',
    category: '',
    contactPerson: '',
    email: '',
    phone: '',
    leadTimeDays: 5,
  });

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim() || !form.email.trim()) return;
    try {
      await addSupplier({ ...form, rating: 5.0, status: 'Active' });
      showToast('Supplier added', `${form.name} has been added.`, 'success');
      setForm({ name: '', category: '', contactPerson: '', email: '', phone: '', leadTimeDays: 5 });
      setOpen(false);
    } catch (error) {
      showToast('Save failed', error instanceof Error ? error.message : 'Unable to add supplier.', 'error');
    }
  };

  const openSupplierDetails = async (supplier: Supplier) => {
    setSelectedSupplier(supplier);
    setDetailOpen(true);
    setDetailLoading(true);
    try {
      if (getAuthToken()) {
        const latest = await apiRequest<Supplier>(`/api/suppliers/${supplier.id}`);
        setSelectedSupplier(latest);
      }
    } catch (error) {
      showToast('Details unavailable', error instanceof Error ? error.message : 'Showing cached supplier details.', 'error');
    } finally {
      setDetailLoading(false);
    }
  };

  const suppliedProducts = selectedSupplier
    ? (selectedSupplier.productIds || []).map((productId) => products.find((product) => product.id === productId)).filter(Boolean)
    : [];
  const purchaseHistory = selectedSupplier?.purchaseHistory || [];
  const purchaseTotal = purchaseHistory.reduce((sum, purchase) => sum + Number(purchase.totalCost || 0), 0);

  return (
    <DashboardLayout
      navItems={ADMIN_NAV_ITEMS}
      pageTitle="Suppliers"
      pageSubtitle="Upstream manufacturing vendors and procurement lead times"
    >
      <div className="mb-5 flex justify-end">
        <button
          onClick={() => setOpen(true)}
          className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-blue-700"
        >
          <Plus className="h-4 w-4" />
          Add Supplier
        </button>
      </div>

      {suppliers.length === 0 ? (
        <div className="rounded-2xl border border-slate-200/80 bg-white p-12 text-center shadow-sm">
          <p className="text-sm text-slate-500">
            No suppliers added yet. Click <strong>Add Supplier</strong> to register a vendor.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {suppliers.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => void openSupplierDetails(s)}
              className="w-full rounded-2xl border border-slate-200/80 bg-white p-5 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-blue-200 hover:shadow-md focus:outline-none focus:ring-2 focus:ring-blue-500/30"
            >
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="text-base font-bold text-slate-900 font-display">{s.name}</h3>
                  <p className="text-xs text-slate-500 mt-0.5">{s.category} • <span className="font-mono text-slate-400">{s.id}</span></p>
                </div>
                <StatusBadge label={s.status} dot />
              </div>
              <div className="mt-4 pt-4 border-t border-slate-100 grid grid-cols-2 gap-3 text-xs">
                <div>
                  <span className="text-slate-400 block">Primary Contact</span>
                  <span className="font-semibold text-slate-800">{s.contactPerson}</span>
                </div>
                <div>
                  <span className="text-slate-400 block">Lead Time</span>
                  <span className="font-semibold text-slate-800">{s.leadTimeDays} Business Days</span>
                </div>
                <div>
                  <span className="text-slate-400 block">Email</span>
                  <span className="font-medium text-slate-700">{s.email}</span>
                </div>
                <div>
                  <span className="text-slate-400 block">Phone</span>
                  <span className="font-medium text-slate-700">{s.phone}</span>
                </div>
              </div>
              <p className="mt-4 text-[11px] font-semibold uppercase tracking-wider text-blue-600">Click to view supplied products and purchase history →</p>
            </button>
          ))}
        </div>
      )}

      <Modal
        isOpen={detailOpen}
        onClose={() => setDetailOpen(false)}
        title={selectedSupplier?.name || 'Supplier details'}
        subtitle="Supplier profile, mapped products and purchase history"
        maxWidth="max-w-3xl"
      >
        {selectedSupplier && (
          <div className="space-y-6">
            {detailLoading && (
              <div className="rounded-xl border border-blue-100 bg-blue-50 px-4 py-3 text-sm text-blue-700">
                Refreshing supplier details...
              </div>
            )}

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-xl bg-slate-50 p-3">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Status</p>
                <div className="mt-1"><StatusBadge label={selectedSupplier.status} dot /></div>
              </div>
              <div className="rounded-xl bg-slate-50 p-3">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Lead time</p>
                <p className="mt-1 text-sm font-bold text-slate-900">{selectedSupplier.leadTimeDays} days</p>
              </div>
              <div className="rounded-xl bg-slate-50 p-3">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Products supplied</p>
                <p className="mt-1 text-sm font-bold text-slate-900">{suppliedProducts.length}</p>
              </div>
              <div className="rounded-xl bg-slate-50 p-3">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Purchase value</p>
                <p className="mt-1 text-sm font-bold text-slate-900">{formatCurrency(purchaseTotal, currency.option)}</p>
              </div>
            </div>

            <section>
              <h4 className="text-sm font-bold text-slate-900">Supplier contact</h4>
              <div className="mt-3 grid grid-cols-1 gap-3 rounded-xl border border-slate-100 bg-slate-50/70 p-4 text-sm sm:grid-cols-2">
                <div><p className="text-xs text-slate-400">Category</p><p className="font-semibold text-slate-800">{selectedSupplier.category || '—'}</p></div>
                <div><p className="text-xs text-slate-400">Primary contact</p><p className="font-semibold text-slate-800">{selectedSupplier.contactPerson || '—'}</p></div>
                <div><p className="text-xs text-slate-400">Email</p><p className="font-medium text-slate-700">{selectedSupplier.email || '—'}</p></div>
                <div><p className="text-xs text-slate-400">Phone</p><p className="font-medium text-slate-700">{selectedSupplier.phone || '—'}</p></div>
                <div className="sm:col-span-2"><p className="text-xs text-slate-400">Address</p><p className="font-medium text-slate-700">{selectedSupplier.address || '—'}</p></div>
              </div>
            </section>

            <section>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div><h4 className="text-sm font-bold text-slate-900">Products supplied</h4><p className="text-xs text-slate-500">Products mapped to this supplier</p></div>
                <div className="flex items-center gap-2">
                  <select
                    value={mapProductId}
                    onChange={(e) => setMapProductId(e.target.value)}
                    className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                  >
                    <option value="">Map product...</option>
                    {products.map((p) => (
                      <option key={p.id} value={p.id}>{p.name} ({p.sku})</option>
                    ))}
                  </select>
                  <button
                    type="button"
                    disabled={!mapProductId}
                    onClick={async () => {
                      if (!selectedSupplier || !mapProductId) return;
                      try {
                        await mapSupplierProducts(selectedSupplier.id, [mapProductId]);
                        const latest = await apiRequest<Supplier>(`/api/suppliers/${selectedSupplier.id}`);
                        setSelectedSupplier(latest);
                        setMapProductId('');
                        showToast('Product mapped', 'Supplier product mapping updated.', 'success');
                      } catch (err) {
                        showToast('Mapping failed', err instanceof Error ? err.message : 'Unable to map product.', 'error');
                      }
                    }}
                    className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-40"
                  >
                    <Link2 className="h-3.5 w-3.5" /> Link
                  </button>
                  <span className="rounded-full bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-700">{suppliedProducts.length} products</span>
                </div>
              </div>
              {suppliedProducts.length === 0 ? (
                <div className="mt-3 rounded-xl border border-dashed border-slate-200 p-5 text-center text-sm text-slate-500">No products have been mapped to this supplier yet.</div>
              ) : (
                <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {suppliedProducts.map((product) => product && (
                    <div key={product.id} className="rounded-xl border border-slate-100 p-3">
                      <p className="font-semibold text-slate-900">{product.name}</p>
                      <p className="mt-0.5 text-xs text-slate-500">{product.sku} • {product.category}</p>
                      <p className="mt-1 text-xs font-medium text-emerald-700">{formatCurrency(product.wholesalePrice, currency.option)} / {product.unit}</p>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section>
              <div className="flex items-center justify-between gap-3">
                <div><h4 className="text-sm font-bold text-slate-900">Purchase history</h4><p className="text-xs text-slate-500">What this supplier has supplied to E26 Trade</p></div>
                <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">{purchaseHistory.length} purchase orders</span>
              </div>
              {purchaseHistory.length === 0 ? (
                <div className="mt-3 rounded-xl border border-dashed border-slate-200 p-5 text-center text-sm text-slate-500">No purchase history recorded yet.</div>
              ) : (
                <div className="mt-3 overflow-x-auto rounded-xl border border-slate-100">
                  <table className="w-full min-w-[620px] text-left text-xs">
                    <thead className="bg-slate-50 text-[10px] uppercase tracking-wider text-slate-500"><tr><th className="px-4 py-3">PO number</th><th className="px-4 py-3">Product</th><th className="px-4 py-3">Date</th><th className="px-4 py-3">Qty</th><th className="px-4 py-3">Unit cost</th><th className="px-4 py-3 text-right">Total</th></tr></thead>
                    <tbody className="divide-y divide-slate-100">
                      {purchaseHistory.map((purchase) => {
                        const product = products.find((item) => item.id === purchase.productId);
                        return <tr key={purchase.id}><td className="px-4 py-3 font-semibold text-slate-900">{purchase.poNumber}</td><td className="px-4 py-3 text-slate-700">{product?.name || purchase.productId}</td><td className="px-4 py-3 text-slate-500">{purchase.date}</td><td className="px-4 py-3 text-slate-700">{purchase.quantity}</td><td className="px-4 py-3 text-slate-700">{formatCurrency(purchase.unitCost, currency.option)}</td><td className="px-4 py-3 text-right font-semibold text-slate-900">{formatCurrency(purchase.totalCost, currency.option)}</td></tr>;
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </div>
        )}
      </Modal>

      <Modal isOpen={open} onClose={() => setOpen(false)} title="Add Supplier" maxWidth="max-w-lg">
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <input
              required
              placeholder="Supplier Name *"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
            />
            <input
              required
              placeholder="Category *"
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
              className="rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
            />
            <input
              required
              placeholder="Contact Person *"
              value={form.contactPerson}
              onChange={(e) => setForm({ ...form, contactPerson: e.target.value })}
              className="rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
            />
            <input
              required
              type="email"
              placeholder="Email *"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
            />
            <input
              required
              placeholder="Phone *"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              className="rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
            />
            <input
              type="number"
              min={1}
              placeholder="Lead Time (days)"
              value={form.leadTimeDays}
              onChange={(e) => setForm({ ...form, leadTimeDays: Number(e.target.value) })}
              className="rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-xl bg-blue-600 px-5 py-2 text-sm font-semibold text-white hover:bg-blue-700"
            >
              Save Supplier
            </button>
          </div>
        </form>
      </Modal>
    </DashboardLayout>
  );
};

export const AdminPriceListsPage: React.FC = () => {
  const { priceLists, dealers, products, dealerSpecificPrices, promotions, addPriceList, setDealerProductPrice, createPromotion } = useData();
  const { showToast } = useToast();
  const currency = useCurrency();
  const [open, setOpen] = useState(false);
  const [promoOpen, setPromoOpen] = useState(false);
  const [customDealerId, setCustomDealerId] = useState('');
  const [customProductId, setCustomProductId] = useState('');
  const [customPrice, setCustomPrice] = useState('');
  const [form, setForm] = useState({
    name: '',
    tier: 'Gold' as PriceList['tier'],
    discountPercent: 10,
    effectiveFrom: new Date().toISOString().slice(0, 10),
    productsCount: 0,
  });
  const [promoForm, setPromoForm] = useState({
    code: '',
    name: '',
    discountPercent: 5,
    minOrderAmount: 0,
    validFrom: new Date().toISOString().slice(0, 10),
    validTo: new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10),
  });

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    try {
      await addPriceList({ ...form, status: 'Active' });
      showToast('Price list created', `${form.name} is now active.`, 'success');
      setOpen(false);
    } catch (error) {
      showToast('Save failed', error instanceof Error ? error.message : 'Unable to create price list.', 'error');
    }
  };

  return (
    <DashboardLayout
      navItems={ADMIN_NAV_ITEMS}
      pageTitle="Price Lists"
      pageSubtitle="Tiered wholesale discount schedules and promotional contracts"
    >
      <div className="mb-5 flex flex-wrap justify-end gap-2">
        <button
          onClick={() => setPromoOpen(true)}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
        >
          <Tag className="h-4 w-4" />
          Create Promotion
        </button>
        <button
          onClick={() => setOpen(true)}
          className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-blue-700"
        >
          <Plus className="h-4 w-4" />
          Create Price List
        </button>
      </div>

      <div className="rounded-2xl border border-slate-200/80 bg-white shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 border-b border-slate-200/80 text-xs uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-6 py-3.5 font-semibold">Price List Name</th>
                <th className="px-4 py-3.5 font-semibold">Tier</th>
                <th className="px-4 py-3.5 font-semibold">Discount</th>
                <th className="px-4 py-3.5 font-semibold">Effective From</th>
                <th className="px-4 py-3.5 font-semibold">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {priceLists.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-6 py-12 text-center text-sm text-slate-500">
                    No price lists configured yet.
                  </td>
                </tr>
              ) : (
                priceLists.map((pl) => (
                  <tr key={pl.id} className="hover:bg-slate-50/80">
                    <td className="px-6 py-4 font-semibold text-slate-900">{pl.name}</td>
                    <td className="px-4 py-4">
                      <StatusBadge label={pl.tier} />
                    </td>
                    <td className="px-4 py-4 font-semibold text-emerald-600">{pl.discountPercent}% OFF</td>
                    <td className="px-4 py-4 text-xs text-slate-600">{pl.effectiveFrom}</td>
                    <td className="px-4 py-4">
                      <StatusBadge label={pl.status} dot />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Dealer-Specific Custom Prices & Promotions */}
      <div className="mt-6 grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm space-y-4">
          <div>
            <h3 className="text-sm font-bold text-slate-900 font-display">Dealer-Specific SKU Prices</h3>
            <p className="text-xs text-slate-500">Override wholesale price for a specific dealer and product</p>
          </div>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!customDealerId || !customProductId || !Number(customPrice)) return;
              try {
                await setDealerProductPrice(customDealerId, customProductId, Number(customPrice));
                showToast('Custom price saved', 'Dealer-specific SKU price is now active.', 'success');
                setCustomPrice('');
              } catch (err) {
                showToast('Save failed', err instanceof Error ? err.message : 'Unable to save dealer price.', 'error');
              }
            }}
            className="grid grid-cols-1 sm:grid-cols-2 gap-2.5"
          >
            <select required value={customDealerId} onChange={(e) => setCustomDealerId(e.target.value)} className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs">
              <option value="">Select Dealer...</option>
              {dealers.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </select>
            <select required value={customProductId} onChange={(e) => setCustomProductId(e.target.value)} className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs">
              <option value="">Select Product...</option>
              {products.map((p) => <option key={p.id} value={p.id}>{p.name} ({p.sku})</option>)}
            </select>
            <input
              required
              type="number"
              step="0.01"
              min={0.01}
              placeholder={`Custom Price (${currency.symbol}) *`}
              value={customPrice}
              onChange={(e) => setCustomPrice(e.target.value)}
              className="rounded-xl border border-slate-200 px-3 py-2 text-xs"
            />
            <button type="submit" className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700">
              Save Custom Price
            </button>
          </form>
          <div className="divide-y divide-slate-100 max-h-60 overflow-y-auto">
            {dealerSpecificPrices.length === 0 ? (
              <p className="py-4 text-center text-xs text-slate-500">No dealer-specific price overrides yet.</p>
            ) : dealerSpecificPrices.map((dp) => (
              <div key={`${dp.dealerId}-${dp.productId}`} className="flex items-center justify-between py-2.5 text-xs">
                <div>
                  <p className="font-semibold text-slate-900">{dealers.find((d) => d.id === dp.dealerId)?.name || dp.dealerId}</p>
                  <p className="text-[11px] text-slate-500">{products.find((p) => p.id === dp.productId)?.name || dp.productId}</p>
                </div>
                <span className="font-bold text-emerald-700">{formatCurrency(dp.customPrice, currency.option)}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-900 font-display">Promotions & Promo Codes</h3>
              <p className="text-xs text-slate-500">Order-level promo codes applied at checkout</p>
            </div>
            <span className="text-xs font-semibold text-slate-500">{promotions.length} active</span>
          </div>
          <div className="divide-y divide-slate-100 max-h-72 overflow-y-auto">
            {promotions.length === 0 ? (
              <p className="py-8 text-center text-xs text-slate-500">No promotions created yet.</p>
            ) : promotions.map((pr) => (
              <div key={pr.id} className="flex items-center justify-between py-3 text-xs">
                <div>
                  <p className="font-bold text-slate-900"><span className="rounded bg-emerald-50 px-1.5 py-0.5 font-mono text-emerald-700 mr-1.5">{pr.code}</span>{pr.name}</p>
                  <p className="text-[11px] text-slate-500">Min order: {formatCurrency(pr.minOrderAmount, currency.option)} • {pr.validFrom} → {pr.validTo}</p>
                </div>
                <span className="font-bold text-emerald-700">{pr.discountPercent}% OFF</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <Modal isOpen={promoOpen} onClose={() => setPromoOpen(false)} title="Create Promotion" maxWidth="max-w-md">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            try {
              await createPromotion(promoForm);
              showToast('Promotion created', `Promo code ${promoForm.code.toUpperCase()} is now active.`, 'success');
              setPromoOpen(false);
            } catch (err) {
              showToast('Save failed', err instanceof Error ? err.message : 'Unable to create promotion.', 'error');
            }
          }}
          className="space-y-3"
        >
          <input required placeholder="Promo Code (e.g. SAVE10) *" value={promoForm.code} onChange={(e) => setPromoForm({ ...promoForm, code: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm uppercase" />
          <input required placeholder="Promotion Name *" value={promoForm.name} onChange={(e) => setPromoForm({ ...promoForm, name: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm" />
          <div className="grid grid-cols-2 gap-3">
            <input required type="number" min={1} max={60} placeholder="Discount %" value={promoForm.discountPercent} onChange={(e) => setPromoForm({ ...promoForm, discountPercent: Number(e.target.value) })} className="rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm" />
            <input type="number" min={0} placeholder={`Min Order (${currency.symbol})`} value={promoForm.minOrderAmount} onChange={(e) => setPromoForm({ ...promoForm, minOrderAmount: Number(e.target.value) })} className="rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm" />
            <input required type="date" value={promoForm.validFrom} onChange={(e) => setPromoForm({ ...promoForm, validFrom: e.target.value })} className="rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm" />
            <input required type="date" value={promoForm.validTo} onChange={(e) => setPromoForm({ ...promoForm, validTo: e.target.value })} className="rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm" />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setPromoOpen(false)} className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700">Cancel</button>
            <button type="submit" className="rounded-xl bg-blue-600 px-5 py-2 text-sm font-semibold text-white hover:bg-blue-700">Save Promotion</button>
          </div>
        </form>
      </Modal>

      <Modal isOpen={open} onClose={() => setOpen(false)} title="Create Price List" maxWidth="max-w-md">
        <form onSubmit={handleCreate} className="space-y-4">
          <input
            required
            placeholder="Price List Name *"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
          />
          <select
            value={form.tier}
            onChange={(e) => setForm({ ...form, tier: e.target.value as PriceList['tier'] })}
            className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
          >
            <option value="Platinum">Platinum</option>
            <option value="Gold">Gold</option>
            <option value="Silver">Silver</option>
            <option value="Retail Standard">Retail Standard</option>
          </select>
          <input
            type="number"
            min={0}
            max={80}
            placeholder="Discount %"
            value={form.discountPercent}
            onChange={(e) => setForm({ ...form, discountPercent: Number(e.target.value) })}
            className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
          />
          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-xl bg-blue-600 px-5 py-2 text-sm font-semibold text-white hover:bg-blue-700"
            >
              Save Price List
            </button>
          </div>
        </form>
      </Modal>
    </DashboardLayout>
  );
};

export const AdminOrdersPage: React.FC = () => {
  const { orders, updateOrderStatus } = useData();
  const { showToast } = useToast();
  const currency = useCurrency();

  return (
    <DashboardLayout
      navItems={ADMIN_NAV_ITEMS}
      pageTitle="Orders"
      pageSubtitle="Global wholesale order pipeline across all territories"
    >
      <div className="rounded-2xl border border-slate-200/80 bg-white shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 border-b border-slate-200/80 text-xs uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-6 py-3.5 font-semibold">Order #</th>
                <th className="px-4 py-3.5 font-semibold">Customer</th>
                <th className="px-4 py-3.5 font-semibold">Date</th>
                <th className="px-4 py-3.5 font-semibold">Total</th>
                <th className="px-4 py-3.5 font-semibold">Payment</th>
                <th className="px-4 py-3.5 font-semibold">Fulfillment</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {orders.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-12 text-center text-sm text-slate-500">
                    No orders placed yet.
                  </td>
                </tr>
              ) : (
                orders.map((o) => (
                  <tr key={o.id} className="hover:bg-slate-50/80">
                    <td className="px-6 py-4 font-semibold text-slate-900">{o.orderNumber}</td>
                    <td className="px-4 py-4">
                      <p className="font-medium text-slate-800">{o.customerName}</p>
                      <p className="text-xs text-slate-500">
                        {o.customerType} • {o.itemsCount} items
                      </p>
                    </td>
                    <td className="px-4 py-4 text-xs text-slate-600">{o.date}</td>
                    <td className="px-4 py-4 font-semibold text-slate-900">{formatCurrency(o.totalAmount, currency.option)}</td>
                    <td className="px-4 py-4">
                      <StatusBadge label={o.paymentStatus} />
                    </td>
                    <td className="px-4 py-4">
                      <select
                        value={o.status}
                        onChange={async (e) => {
                          const nextStatus = e.target.value as typeof o.status;
                          try {
                            await updateOrderStatus(o.id, nextStatus);
                            showToast('Order updated', `${o.orderNumber} marked as ${nextStatus}.`, 'info');
                          } catch (error) {
                            showToast('Update failed', error instanceof Error ? error.message : 'Unable to update order.', 'error');
                          }
                        }}
                        className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 focus:border-blue-500 focus:outline-none"
                      >
                        <option value="Pending" disabled={o.status !== 'Pending'}>Pending</option>
                        <option value="Processing" disabled={o.status === 'Dispatched' || o.status === 'Delivered' || o.status === 'Cancelled'}>Processing</option>
                        <option value="Dispatched" disabled={o.status === 'Delivered' || o.status === 'Cancelled'}>Dispatched</option>
                        <option value="Delivered" disabled={o.status !== 'Dispatched' && o.status !== 'Delivered'}>Delivered</option>
                        {o.status === 'Cancelled' && <option value="Cancelled" disabled>Cancelled</option>}
                      </select>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </DashboardLayout>
  );
};

export const AdminInventoryPage: React.FC = () => {
  const { products, stockMovements } = useData();
  return (
    <DashboardLayout
      navItems={ADMIN_NAV_ITEMS}
      pageTitle="Inventory"
      pageSubtitle="Stock levels and recent warehouse movement ledger"
    >
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
          <h3 className="text-sm font-bold text-slate-900 font-display mb-4">Stock Alerts & Levels</h3>
          {products.length === 0 ? (
            <p className="text-xs text-slate-500 py-8 text-center">No products in inventory yet.</p>
          ) : (
            <div className="space-y-3">
              {products.map((p) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between rounded-xl border border-slate-100 p-3"
                >
                  <div>
                    <p className="text-xs font-semibold text-slate-900">{p.name}</p>
                    <p className="text-[11px] text-slate-500">
                      {p.sku} • Reorder at {p.reorderLevel}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-bold text-slate-900">{p.stockQty}</p>
                    {Boolean(p.reservedQty) && (
                      <p className="text-[10px] font-medium text-amber-600">
                        {p.reservedQty} reserved • {p.availableQty ?? p.stockQty - (p.reservedQty || 0)} avail
                      </p>
                    )}
                    <StatusBadge label={p.status} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
          <h3 className="text-sm font-bold text-slate-900 font-display mb-4">Recent Movements</h3>
          {stockMovements.length === 0 ? (
            <p className="text-xs text-slate-500 py-8 text-center">No stock movements recorded yet.</p>
          ) : (
            <div className="space-y-3">
              {stockMovements.map((m) => (
                <div key={m.id} className="flex items-center justify-between rounded-xl bg-slate-50 p-3">
                  <div>
                    <p className="text-xs font-semibold text-slate-900">{m.productName}</p>
                    <p className="text-[11px] text-slate-500">
                      {m.reference} • {m.warehouse}
                    </p>
                  </div>
                  <div className="text-right">
                    <span
                      className={`text-sm font-bold ${
                        m.type === 'Reservation'
                          ? 'text-amber-600'
                          : m.type === 'Release'
                          ? 'text-sky-600'
                          : m.quantity >= 0
                          ? 'text-emerald-600'
                          : 'text-rose-600'
                      }`}
                    >
                      {m.type === 'Reservation' || m.type === 'Release'
                        ? `${Math.abs(m.quantity)}`
                        : m.quantity >= 0
                        ? `+${m.quantity}`
                        : m.quantity}
                    </span>
                    <p className="text-[11px] text-slate-500">{m.type}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
};

export const AdminReportsPage: React.FC = () => {
  const { products, orders, invoices, payments } = useData();
  const { showToast } = useToast();
  const currency = useCurrency();

  const [salesReport, setSalesReport] = useState<{ totalOrders: number; totalRevenue: number; averageOrderValue: number } | null>(null);
  const [inventoryReport, setInventoryReport] = useState<{ totalOnHand: number; totalReserved: number; lowStockCount: number } | null>(null);
  const [outstandingReport, setOutstandingReport] = useState<{ totalOutstanding: number; invoiceCount: number; invoices: Array<Record<string, any>> } | null>(null);
  const [collectionsReport, setCollectionsReport] = useState<{ totalCollected: number; totalRefunded: number; netCollections: number; receiptsCount: number } | null>(null);
  const [dealerReport, setDealerReport] = useState<Array<Record<string, any>>>([]);
  const [productPerf, setProductPerf] = useState<Array<Record<string, any>>>([]);
  const [salesRepPerf, setSalesRepPerf] = useState<Array<Record<string, any>>>([]);
  const [activityLogs, setActivityLogs] = useState<Array<Record<string, any>>>([]);
  const [commissionReport, setCommissionReport] = useState<Array<Record<string, any>>>([]);
  const [profitabilityReport, setProfitabilityReport] = useState<Array<Record<string, any>>>([]);
  const [dealerProfitability, setDealerProfitability] = useState<Array<Record<string, any>>>([]);
  const [salespersonProfitability, setSalespersonProfitability] = useState<Array<Record<string, any>>>([]);
  const [loadingReports, setLoadingReports] = useState(false);

  useEffect(() => {
    if (!getAuthToken()) return;
    let cancelled = false;
    setLoadingReports(true);
    Promise.all([
      apiRequest<any>('/api/reports/sales').catch(() => null),
      apiRequest<any>('/api/reports/inventory').catch(() => null),
      apiRequest<any>('/api/reports/outstanding').catch(() => null),
      apiRequest<any>('/api/reports/collections').catch(() => null),
      apiRequest<any[]>('/api/reports/dealers').catch(() => []),
      apiRequest<any[]>('/api/reports/products').catch(() => []),
      apiRequest<any[]>('/api/reports/sales-reps').catch(() => []),
      apiRequest<any[]>('/api/reports/activity').catch(() => []),
      apiRequest<any[]>('/api/reports/commissions').catch(() => []),
      apiRequest<any[]>('/api/reports/profitability').catch(() => []),
      apiRequest<any[]>('/api/reports/profitability/dealers').catch(() => []),
      apiRequest<any[]>('/api/reports/profitability/salespersons').catch(() => []),
    ])
      .then(([sales, inv, out, col, dlrs, prods, reps, acts, commissions, profitability, dealerProfit, salespersonProfit]) => {
        if (cancelled) return;
        if (sales) setSalesReport(sales);
        if (inv) setInventoryReport(inv);
        if (out) setOutstandingReport(out);
        if (col) setCollectionsReport(col);
        setDealerReport(Array.isArray(dlrs) ? dlrs : []);
        setProductPerf(Array.isArray(prods) ? prods : []);
        setSalesRepPerf(Array.isArray(reps) ? reps : []);
        setActivityLogs(Array.isArray(acts) ? acts : []);
        setCommissionReport(Array.isArray(commissions) ? commissions : []);
        setProfitabilityReport(Array.isArray(profitability) ? profitability : []);
        setDealerProfitability(Array.isArray(dealerProfit) ? dealerProfit : []);
        setSalespersonProfitability(Array.isArray(salespersonProfit) ? salespersonProfit : []);
      })
      .finally(() => {
        if (!cancelled) setLoadingReports(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const revenueChartData = buildRevenueChartData(orders);
  const totalRevenue = salesReport?.totalRevenue ?? orders.reduce((sum, o) => sum + o.totalAmount, 0);
  const totalCollected = collectionsReport?.netCollections ?? payments.reduce((sum, p) => sum + p.amount, 0);
  const totalOutstanding =
    outstandingReport?.totalOutstanding ??
    invoices.reduce((sum, i) => sum + Math.max(0, i.totalAmount - i.paidAmount), 0);
  const lowStockCount =
    inventoryReport?.lowStockCount ?? products.filter((p) => p.status !== 'In Stock').length;

  const handleExportExcel = async () => {
    try {
      await downloadFile('/api/reports/export/excel', 'E26_Trade_Report.xlsx');
      showToast('Report exported', 'Excel report downloaded from the backend.', 'success');
    } catch (error) {
      showToast('Export failed', error instanceof Error ? error.message : 'Unable to download Excel report.', 'error');
    }
  };

  const handleExportPdf = async () => {
    try {
      await downloadFile('/api/reports/export/pdf', 'E26_Trade_Report.pdf');
      showToast('Report exported', 'PDF report downloaded from the backend.', 'success');
    } catch (error) {
      showToast('Export failed', error instanceof Error ? error.message : 'Unable to download PDF report.', 'error');
    }
  };

  return (
    <DashboardLayout
      navItems={ADMIN_NAV_ITEMS}
      pageTitle="Reports"
      pageSubtitle="Live sales, inventory, collections, dealer performance, and audit activity from PostgreSQL"
    >
      {/* Live Report KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-6">
        <div className="rounded-2xl border border-emerald-200/70 bg-emerald-50/70 p-5">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-800/80">Total Revenue</p>
          <p className="mt-1.5 text-2xl font-bold text-slate-900 font-display">{formatCurrency(totalRevenue, currency.option)}</p>
          <p className="mt-1 text-xs text-stone-600">{salesReport?.totalOrders ?? orders.length} valid orders</p>
        </div>
        <div className="rounded-2xl border border-violet-200/70 bg-violet-50/70 p-5">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-violet-800/80">Net Collections</p>
          <p className="mt-1.5 text-2xl font-bold text-slate-900 font-display">{formatCurrency(totalCollected, currency.option)}</p>
          <p className="mt-1 text-xs text-stone-600">{collectionsReport?.receiptsCount ?? payments.length} receipts</p>
        </div>
        <div className="rounded-2xl border border-rose-200/70 bg-rose-50/70 p-5">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-rose-800/80">Outstanding Receivables</p>
          <p className="mt-1.5 text-2xl font-bold text-slate-900 font-display">{formatCurrency(totalOutstanding, currency.option)}</p>
          <p className="mt-1 text-xs text-stone-600">
            {outstandingReport?.invoiceCount ?? invoices.filter((i) => i.totalAmount > i.paidAmount).length} unpaid invoices
          </p>
        </div>
        <div className="rounded-2xl border border-amber-200/70 bg-amber-50/70 p-5">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-amber-800/80">Low-Stock Alerts</p>
          <p className="mt-1.5 text-2xl font-bold text-slate-900 font-display">{lowStockCount}</p>
          <p className="mt-1 text-xs text-stone-600">
            {inventoryReport?.totalOnHand ?? products.reduce((s, p) => s + p.stockQty, 0)} total units on hand
          </p>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-1 xl:grid-cols-2 gap-6">
        <div className="rounded-2xl border border-slate-200/80 bg-white shadow-sm overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100">
            <h3 className="text-sm font-bold text-slate-900 font-display">Sales Commission</h3>
            <p className="text-xs text-slate-500">Calculated using each sales rep's configured rate (default 2%)</p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs"><thead className="bg-slate-50 text-[10px] uppercase tracking-wider text-slate-500"><tr><th className="px-4 py-3">Salesperson</th><th className="px-4 py-3">Rate</th><th className="px-4 py-3">Sales</th><th className="px-4 py-3">Commission</th></tr></thead><tbody>
              {commissionReport.length === 0 ? <tr><td colSpan={4} className="px-4 py-8 text-center text-slate-500">No commission records yet.</td></tr> : commissionReport.map((row) => <tr key={String(row.salesRepId)} className="border-t border-slate-100"><td className="px-4 py-3 font-semibold text-slate-800">{String(row.salesRepName)}</td><td className="px-4 py-3 text-slate-600">{Number((Number(row.commissionRate ?? 0.02) * 100).toFixed(2))}%</td><td className="px-4 py-3">{formatCurrency(Number(row.sales || 0), currency.option)}</td><td className="px-4 py-3 font-semibold text-emerald-700">{formatCurrency(Number(row.commission || 0), currency.option)}</td></tr>)}
            </tbody></table>
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200/80 bg-white shadow-sm overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100">
            <h3 className="text-sm font-bold text-slate-900 font-display">Product Profitability</h3>
            <p className="text-xs text-slate-500">Revenue, estimated cost and gross margin by product</p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs"><thead className="bg-slate-50 text-[10px] uppercase tracking-wider text-slate-500"><tr><th className="px-4 py-3">Product</th><th className="px-4 py-3">Revenue</th><th className="px-4 py-3">Gross Profit</th><th className="px-4 py-3">Margin</th></tr></thead><tbody>
              {profitabilityReport.length === 0 ? <tr><td colSpan={4} className="px-4 py-8 text-center text-slate-500">No profitability records yet.</td></tr> : profitabilityReport.map((row) => <tr key={String(row.productId)} className="border-t border-slate-100"><td className="px-4 py-3 font-semibold text-slate-800">{String(row.product)}</td><td className="px-4 py-3">{formatCurrency(Number(row.revenue || 0), currency.option)}</td><td className="px-4 py-3 font-semibold text-emerald-700">{formatCurrency(Number(row.grossProfit || 0), currency.option)}</td><td className="px-4 py-3">{String(row.marginPercent || 0)}%</td></tr>)}
            </tbody></table>
          </div>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-1 xl:grid-cols-2 gap-6">
        <div className="rounded-2xl border border-slate-200/80 bg-white shadow-sm overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100"><h3 className="text-sm font-bold text-slate-900 font-display">Dealer Profitability</h3><p className="text-xs text-slate-500">Revenue, estimated cost, gross profit and margin</p></div>
          <div className="overflow-x-auto"><table className="w-full text-left text-xs"><thead className="bg-slate-50 text-[10px] uppercase tracking-wider text-slate-500"><tr><th className="px-4 py-3">Dealer</th><th className="px-4 py-3">Revenue</th><th className="px-4 py-3">Profit</th><th className="px-4 py-3">Margin</th></tr></thead><tbody>{dealerProfitability.length === 0 ? <tr><td colSpan={4} className="px-4 py-8 text-center text-slate-500">No dealer profitability records yet.</td></tr> : dealerProfitability.map((row) => <tr key={String(row.dealerId)} className="border-t border-slate-100"><td className="px-4 py-3 font-semibold">{String(row.dealerName)}</td><td className="px-4 py-3">{formatCurrency(Number(row.revenue || 0), currency.option)}</td><td className="px-4 py-3 text-emerald-700">{formatCurrency(Number(row.grossProfit || 0), currency.option)}</td><td className="px-4 py-3">{String(row.marginPercent || 0)}%</td></tr>)}</tbody></table></div>
        </div>
        <div className="rounded-2xl border border-slate-200/80 bg-white shadow-sm overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100"><h3 className="text-sm font-bold text-slate-900 font-display">Salesperson Profitability</h3><p className="text-xs text-slate-500">Sales, commission and net contribution</p></div>
          <div className="overflow-x-auto"><table className="w-full text-left text-xs"><thead className="bg-slate-50 text-[10px] uppercase tracking-wider text-slate-500"><tr><th className="px-4 py-3">Salesperson</th><th className="px-4 py-3">Revenue</th><th className="px-4 py-3">Commission</th><th className="px-4 py-3">Net</th></tr></thead><tbody>{salespersonProfitability.length === 0 ? <tr><td colSpan={4} className="px-4 py-8 text-center text-slate-500">No salesperson profitability records yet.</td></tr> : salespersonProfitability.map((row) => <tr key={String(row.salesRepId)} className="border-t border-slate-100"><td className="px-4 py-3 font-semibold">{String(row.salesRepName)}</td><td className="px-4 py-3">{formatCurrency(Number(row.revenue || 0), currency.option)}</td><td className="px-4 py-3 text-rose-600">{formatCurrency(Number(row.commission || 0), currency.option)}</td><td className="px-4 py-3 text-emerald-700">{formatCurrency(Number(row.netContribution || 0), currency.option)}</td></tr>)}</tbody></table></div>
        </div>
      </div>

      {/* Live 6-Month Chart */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
          <div>
            <h3 className="text-base font-bold text-slate-900 font-display">6-Month Trade Performance</h3>
            <p className="text-xs text-slate-500">
              {loadingReports ? 'Refreshing live report data...' : `Live revenue aggregated from PostgreSQL orders (${currency.code})`}
            </p>
          </div>
          <button
            onClick={handleExportExcel}
            className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
          >
            <Download className="h-4 w-4" />
            Export Excel
          </button>
          <button
            onClick={handleExportPdf}
            className="ml-2 inline-flex items-center gap-2 rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Download className="h-4 w-4" />
            Export PDF
          </button>
        </div>
        <div className="h-72">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={revenueChartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
              <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} />
              <YAxis
                tick={{ fontSize: 12, fill: '#64748b' }}
                axisLine={false}
                tickLine={false}
                tickFormatter={(v) => formatCompactCurrency(Number(v), currency.option)}
              />
              <Tooltip formatter={(v: unknown) => [formatCurrency(Number(v), currency.option), 'Revenue']} />
              <Area type="monotone" dataKey="revenue" stroke="#142C24" fill="#d1fae5" strokeWidth={2.5} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Product & Dealer Performance Reports */}
      <div className="mt-6 grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-2xl border border-slate-200/80 bg-white shadow-sm overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100">
            <h3 className="text-sm font-bold text-slate-900 font-display">Product Performance</h3>
            <p className="text-xs text-slate-500">Top products by units sold & revenue</p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 uppercase">
                <tr>
                  <th className="px-6 py-3 font-semibold">Product</th>
                  <th className="px-4 py-3 font-semibold">Units Sold</th>
                  <th className="px-4 py-3 font-semibold text-right">Revenue</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {productPerf.length === 0 ? (
                  <tr>
                    <td colSpan={3} className="px-6 py-8 text-center text-slate-500">No product sales recorded yet.</td>
                  </tr>
                ) : productPerf.map((p) => (
                  <tr key={String(p.productId)}>
                    <td className="px-6 py-3.5">
                      <p className="font-semibold text-slate-900">{String(p.name)}</p>
                      <p className="text-[11px] text-slate-500">{String(p.sku)}</p>
                    </td>
                    <td className="px-4 py-3.5 font-semibold text-slate-800">{Number(p.unitsSold || 0)}</td>
                    <td className="px-4 py-3.5 text-right font-semibold text-emerald-700">{formatCurrency(Number(p.revenue || 0), currency.option)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white shadow-sm overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100">
            <h3 className="text-sm font-bold text-slate-900 font-display">Dealer Report</h3>
            <p className="text-xs text-slate-500">Order volume, credit limit & outstanding balance</p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 uppercase">
                <tr>
                  <th className="px-6 py-3 font-semibold">Dealer</th>
                  <th className="px-4 py-3 font-semibold">Orders</th>
                  <th className="px-4 py-3 font-semibold">Ordered</th>
                  <th className="px-4 py-3 font-semibold text-right">Outstanding</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {dealerReport.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-6 py-8 text-center text-slate-500">No dealers recorded yet.</td>
                  </tr>
                ) : dealerReport.map((d) => (
                  <tr key={String(d.dealerId)}>
                    <td className="px-6 py-3.5">
                      <p className="font-semibold text-slate-900">{String(d.name)}</p>
                      <p className="text-[11px] text-slate-500">{String(d.tier)}</p>
                    </td>
                    <td className="px-4 py-3.5 font-semibold text-slate-800">{Number(d.ordersCount || 0)}</td>
                    <td className="px-4 py-3.5 font-semibold text-slate-900">{formatCurrency(Number(d.totalOrderedValue || 0), currency.option)}</td>
                    <td className="px-4 py-3.5 text-right font-semibold text-rose-600">{formatCurrency(Number(d.outstandingBalance || 0), currency.option)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Sales Reps & Outstanding Invoices */}
      <div className="mt-6 grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-2xl border border-slate-200/80 bg-white shadow-sm overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100">
            <h3 className="text-sm font-bold text-slate-900 font-display">Sales Rep Performance</h3>
            <p className="text-xs text-slate-500">Assigned dealers and sales by representative</p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 uppercase">
                <tr>
                  <th className="px-6 py-3 font-semibold">Sales Rep</th>
                  <th className="px-4 py-3 font-semibold">Dealers</th>
                  <th className="px-4 py-3 font-semibold">Orders</th>
                  <th className="px-4 py-3 font-semibold text-right">Sales</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {salesRepPerf.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-6 py-8 text-center text-slate-500">No sales representatives yet.</td>
                  </tr>
                ) : salesRepPerf.map((r) => (
                  <tr key={String(r.salesRepId)}>
                    <td className="px-6 py-3.5">
                      <p className="font-semibold text-slate-900">{String(r.fullName)}</p>
                      <p className="text-[11px] text-slate-500">{String(r.territory || 'Assigned Region')}</p>
                    </td>
                    <td className="px-4 py-3.5">{Number(r.assignedDealersCount || 0)}</td>
                    <td className="px-4 py-3.5">{Number(r.ordersCount || 0)}</td>
                    <td className="px-4 py-3.5 text-right font-semibold text-emerald-700">{formatCurrency(Number(r.totalSales || 0), currency.option)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white shadow-sm overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100">
            <h3 className="text-sm font-bold text-slate-900 font-display">Outstanding Invoices</h3>
            <p className="text-xs text-slate-500">Open receivables pending full settlement</p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 uppercase">
                <tr>
                  <th className="px-6 py-3 font-semibold">Invoice</th>
                  <th className="px-4 py-3 font-semibold">Dealer</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold text-right">Balance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(outstandingReport?.invoices || []).length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-6 py-8 text-center text-slate-500">All invoices are settled.</td>
                  </tr>
                ) : (outstandingReport?.invoices || []).map((inv) => (
                  <tr key={String(inv.id)}>
                    <td className="px-6 py-3.5 font-semibold text-slate-900">{String(inv.invoiceNumber)}</td>
                    <td className="px-4 py-3.5 text-slate-700">{String(inv.dealerName)}</td>
                    <td className="px-4 py-3.5"><StatusBadge label={String(inv.status)} /></td>
                    <td className="px-4 py-3.5 text-right font-semibold text-rose-600">
                      {formatCurrency(Number(inv.outstandingAmount || 0), currency.option)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Live Audit Activity Log */}
      <div className="mt-6 rounded-2xl border border-slate-200/80 bg-white shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-slate-900 font-display">System Activity Log</h3>
            <p className="text-xs text-slate-500">Recent logins, orders, dispatches, invoices & payments</p>
          </div>
          <span className="text-xs font-semibold text-slate-500">{activityLogs.length} events</span>
        </div>
        <div className="overflow-x-auto max-h-80 overflow-y-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 uppercase sticky top-0">
              <tr>
                <th className="px-6 py-3 font-semibold">Time</th>
                <th className="px-4 py-3 font-semibold">Role</th>
                <th className="px-4 py-3 font-semibold">Action</th>
                <th className="px-4 py-3 font-semibold">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {activityLogs.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-6 py-8 text-center text-slate-500">No activity recorded yet.</td>
                </tr>
              ) : activityLogs.slice(0, 25).map((log) => (
                <tr key={String(log.id)}>
                  <td className="px-6 py-3 text-slate-500 whitespace-nowrap">
                    {String(log.createdAt || '').slice(0, 16).replace('T', ' ')}
                  </td>
                  <td className="px-4 py-3"><StatusBadge label={String(log.actorRole)} /></td>
                  <td className="px-4 py-3 font-semibold text-slate-900">{String(log.action)}</td>
                  <td className="px-4 py-3 text-slate-600">{String(log.details)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </DashboardLayout>
  );
};

export const AdminSettingsPage: React.FC = () => {
  const { showToast } = useToast();
  const [companyName, setCompanyName] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(SETTINGS_STORAGE_KEY) || '{}');
      return saved.companyName || 'E26 Trade Global Distribution';
    } catch {
      return 'E26 Trade Global Distribution';
    }
  });
  const [currency, setCurrency] = useState<CurrencyOption>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(SETTINGS_STORAGE_KEY) || '{}');
      if (saved.currency === 'USD ($)' || saved.currency === 'EUR (€)' || saved.currency === 'INR (₹)') {
        return saved.currency;
      }
      return 'INR (₹)';
    } catch {
      return 'INR (₹)';
    }
  });
  const [autoApprove, setAutoApprove] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(SETTINGS_STORAGE_KEY) || '{}');
      return typeof saved.autoApprove === 'boolean' ? saved.autoApprove : true;
    } catch {
      return true;
    }
  });

  const handleSaveSettings = () => {
    localStorage.setItem(
      SETTINGS_STORAGE_KEY,
      JSON.stringify({ companyName, currency, autoApprove })
    );
    notifyCurrencyChanged(currency);
    showToast('Settings saved', `System preferences saved. Active currency: ${currency}.`, 'success');
  };

  return (
    <DashboardLayout
      navItems={ADMIN_NAV_ITEMS}
      pageTitle="Settings"
      pageSubtitle="Organization profile and billing defaults"
    >
      <div className="max-w-2xl rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm space-y-5">
        <div className="flex items-center gap-3 pb-4 border-b border-slate-100">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
            <Sliders className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-slate-900 font-display">Organization Configuration</h3>
            <p className="text-xs text-slate-500">System preferences</p>
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
            Organization Name
          </label>
          <input
            type="text"
            value={companyName}
            onChange={(e) => setCompanyName(e.target.value)}
            className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-blue-500 focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
            Default Currency
          </label>
          <select
            value={currency}
            onChange={(e) => setCurrency(e.target.value as CurrencyOption)}
            className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-blue-500 focus:outline-none"
          >
            <option value="INR (₹)">INR (₹)</option>
            <option value="USD ($)">USD ($)</option>
            <option value="EUR (€)">EUR (€)</option>
          </select>
          <p className="mt-1.5 text-[11px] text-slate-500">
            Updates currency symbol and number formatting across all dashboards, reports, and CSV exports (no FX conversion of stored amounts).
          </p>
        </div>

        <label className="flex items-center justify-between rounded-xl border border-slate-200 p-4 cursor-pointer">
          <div>
            <p className="text-sm font-semibold text-slate-900">Auto-Route Platinum Dealer Orders</p>
            <p className="text-xs text-slate-500">Send orders directly to dispatch queue when credit is clear</p>
          </div>
          <input
            type="checkbox"
            checked={autoApprove}
            onChange={(e) => setAutoApprove(e.target.checked)}
            className="h-4 w-4 rounded text-blue-600"
          />
        </label>

        <div className="pt-2 flex justify-end">
          <button
            onClick={handleSaveSettings}
            className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
          >
            <CheckCircle2 className="h-4 w-4" />
            Save Preferences
          </button>
        </div>
      </div>
    </DashboardLayout>
  );
};
