import Link from 'next/link';
import Grid from '@/components/Grid';
import ShopFilterToggle from '@/components/ShopFilterToggle';
import { all } from '@/lib/db';
import { withOffers } from '@/lib/offers';

const stringParam = value => typeof value === 'string' ? value : '';
const priceParam = value => /^\d{1,9}$/.test(stringParam(value)) ? Number(value) : null;

export default async function Shop({ searchParams }) {
  const { cat, q, min, max, sort } = await searchParams;
  const list = withOffers(all(`SELECT p.*,COALESCE(s.units_sold,0) AS units_sold
    FROM products p LEFT JOIN (
      SELECT oi.product_id,SUM(oi.qty) AS units_sold
      FROM order_items oi JOIN orders o ON o.id=oi.order_id
      WHERE o.status<>'Cancelled'
      GROUP BY oi.product_id
    ) s ON s.product_id=p.id
    WHERE p.active=1 ORDER BY p.id`));
  const categories = [...new Set(list.map(product => product.category))];
  const category = categories.includes(stringParam(cat)) ? stringParam(cat) : '';
  const query = stringParam(q).trim().slice(0, 100);
  const needle = query.toLocaleLowerCase();
  const minimum = priceParam(min);
  const maximum = priceParam(max);
  const sortOptions = ['featured', 'newest', 'best-selling', 'price-low', 'price-high'];
  const selectedSort = sortOptions.includes(stringParam(sort)) ? stringParam(sort) : 'featured';
  const activeFilterCount = Number(minimum !== null) + Number(maximum !== null) + Number(selectedSort !== 'featured');
  const categoryHref = value => {
    const params = new URLSearchParams();
    if (value) params.set('cat', value);
    if (query) params.set('q', query);
    if (minimum !== null) params.set('min', String(minimum));
    if (maximum !== null) params.set('max', String(maximum));
    params.set('sort', selectedSort);
    return `/shop?${params.toString()}`;
  };
  const shown = list.filter(product =>
    (!category || product.category === category) &&
    `${product.name} ${product.bangla || ''}`.toLocaleLowerCase().includes(needle) &&
    (minimum === null || product.price >= minimum) &&
    (maximum === null || product.price <= maximum)
  );
  shown.sort((a, b) => {
    if (selectedSort === 'newest') return b.id - a.id;
    if (selectedSort === 'best-selling') return b.units_sold - a.units_sold || b.id - a.id;
    if (selectedSort === 'price-low') return a.price - b.price || a.id - b.id;
    if (selectedSort === 'price-high') return b.price - a.price || b.id - a.id;
    return a.id - b.id;
  });
  return (
    <section className="wrap">
      <p className="shop-eyebrow">Find your favourites</p>
      <h1>Shop all snacks</h1>
      <p className="shop-intro">Search the shelf, narrow it down, and find a new favourite.</p>
      <div className="shop-filter-panel">
        <form key={JSON.stringify([category, query, minimum, maximum, selectedSort])} action="/shop" method="get" role="search" className="shop-filter-form">
          <label className="shop-search">Search snacks<input type="search" name="q" defaultValue={query} placeholder="Try chanachur or চানাচুর" /></label>
          <nav className="shop-category-chips" aria-label="Product categories">
            <Link href={categoryHref('')} aria-current={!category ? 'page' : undefined}>All</Link>
            {categories.map(value => (
              <Link key={value} href={categoryHref(value)} aria-current={category === value ? 'page' : undefined}>{value}</Link>
            ))}
          </nav>
          <ShopFilterToggle activeCount={activeFilterCount}>
            <label className="shop-filter-category">Category
              <select name="cat" defaultValue={category}>
                <option value="">All categories</option>
                {categories.map(value => <option key={value} value={value}>{value}</option>)}
              </select>
            </label>
            <label>Minimum price<input type="number" name="min" min="0" step="1" defaultValue={minimum ?? ''} placeholder="৳0" /></label>
            <label>Maximum price<input type="number" name="max" min="0" step="1" defaultValue={maximum ?? ''} placeholder="No limit" /></label>
            <label>Sort by
              <select name="sort" defaultValue={selectedSort}>
                <option value="featured">Featured</option>
                <option value="newest">Newest</option>
                <option value="best-selling">Best selling</option>
                <option value="price-low">Price: low to high</option>
                <option value="price-high">Price: high to low</option>
              </select>
            </label>
            <div className="shop-filter-actions">
              <button className="btn" type="submit">Apply filters</button>
              <Link href="/shop">Reset</Link>
            </div>
          </ShopFilterToggle>
        </form>
      </div>
      <p className="shop-results" aria-live="polite">{shown.length} {shown.length === 1 ? 'snack' : 'snacks'} found</p>
      <Grid products={shown} />
    </section>
  );
}
