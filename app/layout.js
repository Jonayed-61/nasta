import '@fontsource-variable/fraunces';
import '@fontsource-variable/anek-bangla';
import '@fontsource-variable/outfit';
import '@fontsource/hind-siliguri/400.css';
import '@fontsource/hind-siliguri/600.css';
import './globals.css';
import Link from 'next/link';
import { CartLink, CartProvider } from '@/components/Cart';
import CartDrawer from '@/components/CartDrawer';
import { packSrc } from '@/components/Pack';
import SiteNavigation from '@/components/SiteNavigation';
import { currentCustomer } from '@/lib/customer-auth';
import { settings, all, one } from '@/lib/db';
import { liveOffers, withOffers } from '@/lib/offers';

export const metadata = { title: 'Nasta | Snacks for every adda', description: 'Order Bangladeshi snacks online: chanachur, chips, nuts and bakery.' };
export const dynamic = 'force-dynamic';

export default async function Layout({ children }) {
  const s = settings();
  const offers = liveOffers();
  const customer = await currentCustomer();
  const notificationCount = customer
    ? Number(one('SELECT COUNT(*) AS count FROM customer_notifications WHERE customer_id=? AND read_at IS NULL', customer.id).count)
    : 0;
  const catalog = withOffers(all('SELECT id,name,price,stock,category,offer,slug,image FROM products WHERE active=1'), offers)
    .map(p => ({ id: p.id, name: p.name, price: p.price, stock: p.stock, image: packSrc(p) }));
  const best = Math.max(0, ...all('SELECT offer FROM products WHERE active=1').map(p => p.offer));
  return (
    <html lang="en">
      <body>
        <CartProvider catalog={catalog}>
          <div className="head">
            {(offers.length > 0 || best > 0) && <div className="offerbar">
              {offers.map(o => <Link key={o.id} href="/shop">{o.title}</Link>)}
              {!offers.length && <Link href="/shop">Offer running: up to {best}% off</Link>}
            </div>}
            <header className="top">
              <Link href="/" className="logo"><img src="/logo.png" alt="Nasta home" /></Link>
              <SiteNavigation customer={!!customer} notificationCount={notificationCount} />
            </header>
          </div>
          <main>{children}</main>
          <CartLink floating />
          <CartDrawer />
          <footer className="foot">
            <div className="foot-inner">
              <div className="foot-main">
                <div className="foot-brand">
                  <Link href="/" className="foot-logo"><img src="/logo.png" alt="Nasta home" /></Link>
                  <p className="foot-tagline">Every Bite <strong>Pure Delight</strong></p>
                  <p className="foot-copy">Bangladeshi snacks, packed with care and delivered to your door.</p>
                </div>
                <nav className="foot-nav" aria-label="Footer navigation">
                  <h2>Explore</h2>
                  <Link href="/shop">Shop all snacks</Link>
                  <Link href="/my-orders">My orders</Link>
                  <Link href="/contact">Contact us</Link>
                  <Link href="/account">{customer ? 'My account' : 'Log in / Sign up'}</Link>
                </nav>
                <div className="foot-contact">
                  <h2>Need a hand?</h2>
                  <p>We are here to help with your order.</p>
                  {s.phone && <a href={`tel:${s.phone.replace(/[^\d+]/g, '')}`}>{s.phone}</a>}
                  {s.email && <a href={`mailto:${s.email}`}>{s.email}</a>}
                  {!s.phone && !s.email && <Link href="/contact">Visit our contact page</Link>}
                </div>
              </div>
              <div className="foot-bottom">
                <p>&copy; {new Date().getFullYear()} Nasta. All rights reserved.</p>
                <p>Made for good food and good adda.</p>
              </div>
            </div>
          </footer>
        </CartProvider>
      </body>
    </html>
  );
}
