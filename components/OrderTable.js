import Link from 'next/link';
import { tk } from '@/lib/format';
export default function OrderTable({ orders }) {
  if (!orders.length) return <p className="empty">No orders yet. New orders show up here.</p>;
  return (
    <div className="scroll"><table>
      <thead><tr><th>Order</th><th>Customer</th><th>Payment</th><th>Total</th><th>Status</th></tr></thead>
      <tbody>{orders.map(o => (
        <tr key={o.id}><td><Link href={`/admin/orders/${o.id}`}>{o.code}</Link></td><td>{o.name}<small>{o.phone}</small></td>
          <td>{o.payment}</td><td>{tk(o.total)}</td><td><span className={`tag ${o.status}`}>{o.status}</span></td></tr>
      ))}</tbody>
    </table></div>
  );
}
