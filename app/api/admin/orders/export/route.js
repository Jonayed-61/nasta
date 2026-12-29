import { requireAdmin } from '@/lib/auth';
import { all } from '@/lib/db';

function csvCell(value) {
  let text = String(value ?? '');
  if (/^[\s]*[=+\-@]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
}

export async function GET() {
  await requireAdmin();
  const orders = all(`SELECT o.code,o.created,o.name,o.phone,o.address,o.area,o.payment,o.trx,o.note,
      o.subtotal,o.delivery,o.total,o.status,
      COALESCE(GROUP_CONCAT(oi.qty || ' x ' || oi.name, '; '),'') AS items
    FROM orders o LEFT JOIN order_items oi ON oi.order_id=o.id
    GROUP BY o.id ORDER BY o.id DESC`);
  const columns = ['Order code', 'Created', 'Customer', 'Phone', 'Address', 'Delivery area', 'Payment',
    'Transaction ID', 'Note', 'Subtotal', 'Delivery', 'Total', 'Status', 'Items'];
  const csv = [columns, ...orders.map(order => [
    order.code, order.created, order.name, order.phone, order.address, order.area, order.payment, order.trx,
    order.note, order.subtotal, order.delivery, order.total, order.status, order.items
  ])].map(row => row.map(csvCell).join(',')).join('\r\n');
  return new Response(`\uFEFF${csv}\r\n`, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': 'attachment; filename="nasta-orders.csv"',
      'Cache-Control': 'no-store'
    }
  });
}
