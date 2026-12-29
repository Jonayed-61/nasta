import Link from 'next/link';
import Pack from './Pack';
import { AddButton } from './Cart';
import Price from './Price';
import Badge from './Badge';
import WishlistButton from './WishlistButton';

export default function Grid({ products, wishlist = false }) {
  if (!products.length) return <p className="empty">{wishlist ? 'Your wishlist is empty.' : 'No snacks match.'} <Link href="/shop">See everything</Link></p>;
  return (
    <ul className="shelf">
      {products.map(p => (
        <li key={p.id} style={{ '--c': p.color }}>
          <Badge p={p} />
          <Link href={`/product/${p.slug}`} className="shelf-art" tabIndex={-1} aria-hidden="true"><Pack p={p} /></Link>
          <h3><Link href={`/product/${p.slug}`}>{p.name}</Link></h3>
          <p>{p.bangla}{p.weight && `, ${p.weight}`}</p>
          <div className="row between"><strong><Price p={p} /></strong><AddButton p={p} /></div>
          {wishlist && <WishlistButton productId={p.id} saved signedIn />}
        </li>
      ))}
    </ul>
  );
}
