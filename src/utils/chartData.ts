import type { Invoice, Order, PaymentRecord, StockMovement } from '../types';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function lastSixMonthBuckets() {
  const now = new Date();
  const buckets: { key: string; month: string }[] = [];
  for (let i = 5; i >= 0; i -= 1) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    buckets.push({ key, month: MONTHS[d.getMonth()] });
  }
  return buckets;
}

export function buildRevenueChartData(orders: Order[]) {
  const buckets = lastSixMonthBuckets();
  const map = new Map<string, { month: string; revenue: number; orders: number; target: number }>(
    buckets.map((b) => [b.key, { month: b.month, revenue: 0, orders: 0, target: 0 }])
  );

  for (const order of orders) {
    if (order.status === 'Cancelled') continue;
    const key = String(order.date || '').slice(0, 7);
    const entry = map.get(key);
    if (entry) {
      entry.revenue = Number((entry.revenue + Number(order.totalAmount || 0)).toFixed(2));
      entry.orders += 1;
    }
  }

  return Array.from(map.values()).map((row) => ({
    ...row,
    target: row.revenue > 0 ? Math.round(row.revenue * 1.1) : 0,
  }));
}

export function buildInventoryChartData(movements: StockMovement[]) {
  const map = new Map<string, { day: string; received: number; dispatched: number }>([
    ['Mon', { day: 'Mon', received: 0, dispatched: 0 }],
    ['Tue', { day: 'Tue', received: 0, dispatched: 0 }],
    ['Wed', { day: 'Wed', received: 0, dispatched: 0 }],
    ['Thu', { day: 'Thu', received: 0, dispatched: 0 }],
    ['Fri', { day: 'Fri', received: 0, dispatched: 0 }],
    ['Sat', { day: 'Sat', received: 0, dispatched: 0 }],
    ['Sun', { day: 'Sun', received: 0, dispatched: 0 }],
  ]);

  for (const m of movements) {
    const d = new Date(String(m.date || '').replace(' ', 'T'));
    const label = Number.isNaN(d.getTime()) ? 'Mon' : DAYS[d.getDay()];
    const entry = map.get(label);
    if (!entry) continue;
    if (m.type === 'Goods Received' || m.type === 'Return') {
      entry.received += Math.abs(Number(m.quantity || 0));
    } else if (m.type === 'Dispatch') {
      entry.dispatched += Math.abs(Number(m.quantity || 0));
    }
  }

  return Array.from(map.values());
}

export function buildFinanceChartData(invoices: Invoice[], payments: PaymentRecord[]) {
  const buckets = lastSixMonthBuckets();
  const map = new Map<string, { month: string; collected: number; outstanding: number }>(
    buckets.map((b) => [b.key, { month: b.month, collected: 0, outstanding: 0 }])
  );

  for (const p of payments) {
    const key = String(p.date || '').slice(0, 7);
    const entry = map.get(key);
    if (entry) {
      entry.collected = Number((entry.collected + Number(p.amount || 0)).toFixed(2));
    }
  }

  for (const inv of invoices) {
    const key = String(inv.issueDate || '').slice(0, 7);
    const entry = map.get(key);
    if (entry) {
      const bal = Math.max(0, Number(inv.totalAmount || 0) - Number(inv.paidAmount || 0));
      entry.outstanding = Number((entry.outstanding + bal).toFixed(2));
    }
  }

  return Array.from(map.values());
}
