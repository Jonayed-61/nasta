import { notFound } from 'next/navigation';
import Pack from '@/components/Pack';
import Grid from '@/components/Grid';
import { BuyBox } from '@/components/Cart';
import { one, all } from '@/lib/db';
import Badge from '@/components/Badge';
import Price from '@/components/Price';
import { withOffers } from '@/lib/offers';

export default async function Product({ params }) {
  const { slug } = await params;
  const row = one('SELECT * FROM products WHERE slug=? AND active=1', slug);
  if (!row) notFound();
  const [p] = withOffers([row]);
  const more = withOffers(all('SELECT * FROM products WHERE active=1 AND id<>? ORDER BY category=? DESC, id LIMIT 3', p.id, p.category));
  return (
    <>
      <section className="detail">
        <div className="detail-art" style={{ '--flavour': p.color }}><Pack p={p} /><Badge p={p} /></div>
        <div>
          <h1>{p.name}</h1>
          <p className="bn">{p.bangla}</p>
          <p>{p.description}</p>
          <p className="price"><Price p={p} /> <small>{p.weight}</small></p>
          <p>{p.stock > 0 ? (p.stock < 10 ? `Only ${p.stock} left` : 'In stock') : 'Sold out'}</p>
          <BuyBox p={p} />
        </div>
      </section>
      <section className="wrap"><h2>Goes well with</h2><Grid products={more} /></section>
    </>
  );
}
