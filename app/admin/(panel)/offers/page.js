import { all } from '@/lib/db';
import { requireAdmin } from '@/lib/auth';
import { today } from '@/lib/offers';
import { changeOffer } from '@/lib/actions';
import { OfferForm } from '@/components/AdminForms';

export default async function Page() {
  await requireAdmin();
  const products = all('SELECT id,name,category FROM products WHERE active=1 ORDER BY name');
  const offers = all('SELECT * FROM offers ORDER BY id DESC');
  const now = today();
  const state = o => !o.active ? 'Off' : o.ends && o.ends < now ? 'Ended' : o.starts && o.starts > now ? 'Scheduled' : 'Running';
  const target = t => t === 'all' ? 'All products' : t.startsWith('cat:') ? t.slice(4) : products.find(p => `prod:${p.id}` === t)?.name || 'Hidden product';
  return (
    <>
      <h1>Offers</h1>
      <p>A running offer appears at the top of the website and lowers prices automatically. If two offers cover one product, the bigger discount is used.</p>
      <OfferForm categories={[...new Set(products.map(p => p.category))]} products={products} />
      {!offers.length ? <p className="empty">No offers yet. Add one above.</p> : (
        <div className="scroll"><table>
          <thead><tr><th>Offer</th><th>Discount</th><th>For</th><th>Dates</th><th>Status</th><th>Actions</th></tr></thead>
          <tbody>{offers.map(o => (
            <tr key={o.id}><td>{o.title}</td><td>{o.percent ? `${o.percent}%` : 'None'}</td><td>{target(o.target)}</td>
              <td>{o.starts || 'Now'} to {o.ends || 'no end'}</td><td><span className={`tag ${state(o)}`}>{state(o)}</span></td>
              <td><form action={changeOffer} className="row"><input type="hidden" name="id" value={o.id} />
                <button className="btn ghost">{o.active ? 'Turn off' : 'Turn on'}</button>
                <button className="btn ghost" name="intent" value="delete">Delete</button></form></td></tr>
          ))}</tbody>
        </table></div>
      )}
    </>
  );
}
