let counter = 1000;

export function syncIdCounter(data: object): void {
  let max = counter;
  const extract = (val: unknown) => {
    if (typeof val === 'string') {
      const m = val.match(/(\d+)$/);
      if (m) {
        const n = Number(m[1]);
        if (Number.isFinite(n) && n > max && n < 1_000_000_000) {
          max = n;
        }
      }
    }
  };

  for (const collection of Object.values(data)) {
    if (!Array.isArray(collection)) continue;
    for (const item of collection) {
      if (item && typeof item === 'object') {
        const rec = item as Record<string, unknown>;
        extract(rec.id);
        extract(rec.orderNumber);
        extract(rec.invoiceNumber);
        extract(rec.receiptNumber);
        extract(rec.challanNumber);
        extract(rec.returnNumber);
        extract(rec.creditNoteNumber);
        extract(rec.grnNumber);
      }
    }
  }
  counter = max;
}

export function generateId(prefix: string): string {
  counter += 1;
  return `${prefix}-${counter}`;
}

export function generateDocNumber(prefix: string): string {
  counter += 1;
  const year = new Date().getFullYear();
  return `${prefix}-${year}-${counter}`;
}
