import { notFound } from 'next/navigation';
import { packSrc } from '@/components/Pack';
import Grid from '@/components/Grid';
import { BuyBox } from '@/components/Cart';
import { one, all } from '@/lib/db';
import Badge from '@/components/Badge';
import Price from '@/components/Price';
import { withOffers } from '@/lib/offers';
import { currentCustomer } from '@/lib/customer-auth';
import ProductGallery from '@/components/ProductGallery';
import ProductReviews from '@/components/ProductReviews';
import WishlistButton from '@/components/WishlistButton';

export default async function Product({ params }) {
  const { slug } = await params;
  const row = one('SELECT * FROM products WHERE slug=? AND active=1', slug);
  if (!row) notFound();
  const [p] = withOffers([row]);
  const more = withOffers(all('SELECT * FROM products WHERE active=1 AND id<>? ORDER BY category=? DESC, id LIMIT 3', p.id, p.category));
  const storedGallery = JSON.parse(p.gallery || '[]');
  if (!Array.isArray(storedGallery)) throw new Error(`Invalid photo gallery for product ${p.id}.`);
  const additionalPhotos = storedGallery.filter(src => typeof src === 'string' && /^\/uploads\/[a-f0-9]{16}\.(?:jpg|png|webp)$/i.test(src));
  const images = [...new Set([packSrc(p), p.hero_image, ...additionalPhotos].filter(src => typeof src === 'string' && src))];
  const customer = await currentCustomer();
  const isWishlisted = customer && !!one('SELECT 1 FROM customer_wishlist WHERE customer_id=? AND product_id=?', customer.id, p.id);
  const reviewSummary = one('SELECT COUNT(*) AS count,COALESCE(AVG(rating),0) AS average FROM product_reviews WHERE product_id=?', p.id);
  const reviews = all(`SELECT r.id,r.rating,r.comment,r.created_at,c.name
    FROM product_reviews r JOIN customers c ON c.id=r.customer_id
    WHERE r.product_id=? ORDER BY r.created_at DESC,r.id DESC LIMIT 50`, p.id);
  const hasReviewed = customer && !!one('SELECT 1 FROM product_reviews WHERE product_id=? AND customer_id=?', p.id, customer.id);
  const canReview = customer && !hasReviewed && !!one(`SELECT 1 FROM orders o JOIN order_items oi ON oi.order_id=o.id
    WHERE o.customer_id=? AND oi.product_id=? AND o.status='Delivered' LIMIT 1`, customer.id, p.id);
  return (
    <>
      <section className="detail">
        <div className="product-gallery"><ProductGallery product={p} images={images}><Badge p={p} /></ProductGallery></div>
        <div>
          <h1>{p.name}</h1>
          <p className="bn">{p.bangla}</p>
          <p>{p.description}</p>
          <p className="product-rating-link">
            <a href="#product-reviews">
              <span aria-label={`${Number(reviewSummary.average).toFixed(1)} out of 5 stars`}>★</span>
              {reviewSummary.count ? ` ${Number(reviewSummary.average).toFixed(1)} · ${reviewSummary.count} ${reviewSummary.count === 1 ? 'review' : 'reviews'}` : ' No customer reviews yet'}
            </a>
          </p>
          <p className="price"><Price p={p} /> <small>{p.weight}</small></p>
          <p className={`stock-status ${p.stock > 0 ? 'in-stock' : 'out-of-stock'}`} role="status">
            {p.stock > 0 ? (p.stock < 10 ? `Only ${p.stock} left in stock` : 'In stock') : 'Sold out'}
          </p>
          <BuyBox p={p} />
          <WishlistButton productId={p.id} saved={!!isWishlisted} signedIn={!!customer} />
        </div>
      </section>
      <section className="wrap product-extra">
        <ProductReviews
          productId={p.id}
          customer={!!customer}
          canReview={!!canReview}
          hasReviewed={!!hasReviewed}
          reviews={reviews}
          average={Number(reviewSummary.average)}
          count={Number(reviewSummary.count)}
        />
        <section className="panel product-faq">
          <h2>Frequently asked questions</h2>
          <details>
            <summary>What is this snack like?</summary>
            <p>{p.description || 'See the product name and packet details above.'}</p>
          </details>
          <details>
            <summary>How much is in a pack?</summary>
            <p>{p.weight || 'Check the product packaging for pack size.'}</p>
          </details>
          <details>
            <summary>How should I store it?</summary>
            <p>Keep the pack sealed in a cool, dry place. Reseal it after opening.</p>
          </details>
          <details>
            <summary>How do I follow my delivery?</summary>
            <p>After ordering, sign in and open My orders to see the latest status.</p>
          </details>
        </section>
      </section>
      <section className="wrap"><h2>Goes well with</h2><Grid products={more} /></section>
    </>
  );
}
