import ExcelJS from 'exceljs';
import PDFDocument from 'pdfkit';
import { dealerReportService, inventoryReportService, outstandingReportService, salesReportService, collectionsReportService, productPerformanceService } from './reports.service';

const money = (value: number) => Number(value || 0).toFixed(2);

export async function buildReportsWorkbook(): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'E26 Trade';
  workbook.created = new Date();

  const titleStyle = { font: { bold: true, color: { argb: 'FFFFFFFF' } }, fill: { type: 'pattern' as const, pattern: 'solid' as const, fgColor: { argb: 'FF17365D' } } };
  const addSheet = (name: string, headers: string[], rows: Array<Array<string | number | boolean | null | undefined>>) => {
    const sheet = workbook.addWorksheet(name);
    sheet.addRow(headers);
    sheet.getRow(1).eachCell((cell) => { Object.assign(cell, titleStyle); });
    sheet.views = [{ state: 'frozen', ySplit: 1 }];
    for (const row of rows) sheet.addRow(row);
    sheet.columns.forEach((column) => {
      let max = 12;
      if (column.eachCell) {
        column.eachCell({ includeEmpty: false }, (cell) => { max = Math.min(42, Math.max(max, String(cell.value ?? '').length + 2)); });
      }
      column.width = max;
    });
    return sheet;
  };

  const sales = salesReportService();
  addSheet('Sales Summary', ['Metric', 'Value'], [
    ['Total Orders', sales.totalOrders], ['Total Revenue', sales.totalRevenue], ['Average Order Value', sales.averageOrderValue],
  ]);
  addSheet('Inventory', ['Product ID', 'SKU', 'Product', 'Warehouse ID', 'On Hand', 'Reserved', 'Available', 'Low Stock'], inventoryReportService().items.map((i) => [i.productId, i.sku, i.name, i.warehouseId, i.onHandQty, i.reservedQty, i.availableQty, i.lowStock]));
  addSheet('Dealers', ['Dealer ID', 'Dealer', 'Tier', 'Orders', 'Ordered Value', 'Credit Limit', 'Outstanding'], dealerReportService().map((d) => [d.dealerId, d.name, d.tier, d.ordersCount, d.totalOrderedValue, d.creditLimit, d.outstandingBalance]));
  addSheet('Outstanding', ['Invoice Number', 'Dealer ID', 'Total', 'Paid', 'Outstanding', 'Status'], outstandingReportService().invoices.map((i) => [i.invoiceNumber, i.dealerId, i.totalAmount, i.paidAmount, i.outstandingAmount, i.status]));
  addSheet('Collections', ['Receipt Number', 'Invoice Number', 'Amount', 'Method', 'Type', 'Created At'], collectionsReportService().payments.map((p) => [p.receiptNumber, p.invoiceNumber, p.amount, p.method, p.type, p.createdAt]));
  addSheet('Product Performance', ['Product ID', 'SKU', 'Product', 'Units Sold', 'Revenue'], productPerformanceService().map((p) => [p.productId, p.sku, p.name, p.unitsSold, p.revenue]));

  return Buffer.from(await workbook.xlsx.writeBuffer());
}

export async function buildReportsPdf(): Promise<Buffer> {
  const sales = salesReportService();
  const inventory = inventoryReportService();
  const collections = collectionsReportService();
  const outstanding = outstandingReportService();
  const doc = new PDFDocument({ margin: 48, size: 'A4' });
  const chunks: Buffer[] = [];
  doc.on('data', (chunk: Buffer) => chunks.push(chunk));
  const completed = new Promise<Buffer>((resolve, reject) => {
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
  });

  doc.fontSize(20).fillColor('#17365D').text('E26 Trade — Operations Report');
  doc.moveDown(0.4).fontSize(9).fillColor('#5B6573').text(`Generated ${new Date().toLocaleString()}`);
  doc.moveDown().fontSize(12).fillColor('#111827').text('Sales and collections');
  doc.fontSize(10).text(`Orders: ${sales.totalOrders}`);
  doc.text(`Revenue: ${money(sales.totalRevenue)}`);
  doc.text(`Collections: ${money(collections.netCollections)}`);
  doc.text(`Outstanding: ${money(outstanding.totalOutstanding)}`);
  doc.text(`Invoices with balance: ${outstanding.invoiceCount}`);
  doc.moveDown().fontSize(12).text('Inventory');
  doc.fontSize(10).text(`Units on hand: ${inventory.totalOnHand}`);
  doc.text(`Reserved units: ${inventory.totalReserved}`);
  doc.text(`Low-stock items: ${inventory.lowStockCount}`);
  doc.moveDown().fontSize(12).text('Outstanding invoices');
  doc.fontSize(9);
  if (!outstanding.invoices.length) {
    doc.text('No outstanding invoices.');
  } else {
    outstanding.invoices.slice(0, 30).forEach((invoice) => {
      doc.text(`${invoice.invoiceNumber} | ${invoice.status} | Outstanding ${money(invoice.outstandingAmount)}`);
    });
  }
  doc.end();
  return completed;
}

