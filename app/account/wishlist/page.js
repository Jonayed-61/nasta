import Link from 'next/link';
import { redirect } from 'next/navigation';
import Grid from '@/components/Grid';
import { currentCustomer } from '@/lib/customer-auth';
import { all } from '@/lib/db';
import { withOffers } from '@/lib/offers';

export default async function WishlistPage() {
  const customer = await currentCustomer();
  if (!customer) redirect('/account');
  const products = withOffers(all(`SELECT p.* FROM customer_wishlist w
    JOIN products p ON p.id=w.product_id
    WHERE w.customer_id=? AND p.active=1 ORDER BY w.created_at DESC,w.product_id DESC`, customer.id));
  return (
    <section className="wrap">
      <div className="row between account-page-heading">
        <h1>My wishlist</h1>
        <Link href="/account">My account</Link>
      </div>
      <Grid products={products} wishlist />
    </section>
  );
}
