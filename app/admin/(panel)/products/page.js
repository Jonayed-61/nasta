import Link from 'next/link';
import { all } from '@/lib/db';
import { requireAdmin } from '@/lib/auth';
import { tk } from '@/lib/format';

export default async function Page() {
  await requireAdmin();
  return (
    <>
      <div className="row between"><h1>Products</h1><Link href="/admin/products/new" className="btn">Add product</Link></div>
      <div className="scroll"><table>
        <thead><tr><th>Name</th><th>Category</th><th>Price</th><th>Offer</th><th>Stock</th><th>In shop</th></tr></thead>
        <tbody>{all('SELECT * FROM products ORDER BY id').map(p => (
          <tr key={p.id}><td><Link href={`/admin/products/${p.id}`}>{p.name}</Link></td><td>{p.category}</td><td>{tk(p.price)}</td><td>{p.offer ? `${p.offer}%` : 'None'}</td><td>{p.stock}</td><td>{p.active ? 'Yes' : 'No'}</td></tr>
        ))}</tbody>
      </table></div>
    </>
  );
}
