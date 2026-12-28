import Link from 'next/link';
import Grid from '@/components/Grid';
import { all } from '@/lib/db';
import { withOffers } from '@/lib/offers';

export default async function Shop({ searchParams }) {
  const { cat = '', q = '' } = await searchParams;
  const list = withOffers(all('SELECT * FROM products WHERE active=1 ORDER BY id'));
  const needle = String(q).toLowerCase();
  const shown = list.filter(p => (!cat || p.category === cat) && `${p.name} ${p.bangla}`.toLowerCase().includes(needle));
  return (
    <section className="wrap">
      <h1>All snacks</h1>
      <div className="filters">
        <div className="chips">
          <Link href="/shop" aria-current={!cat || undefined}>All</Link>
          {[...new Set(list.map(p => p.category))].map(c => <Link key={c} href={`/shop?cat=${encodeURIComponent(c)}`} aria-current={c === cat || undefined}>{c}</Link>)}
        </div>
        <form role="search"><input name="q" defaultValue={q} placeholder="Search snacks" aria-label="Search snacks" /></form>
      </div>
      <Grid products={shown} />
    </section>
  );
}
