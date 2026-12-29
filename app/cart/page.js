import { CartView } from '@/components/Checkout';
import { settings } from '@/lib/db';

export default function Page() {
  return (
    <section className="wrap cart-page">
      <p className="cart-kicker">YOUR SELECTION</p>
      <h1>Your cart</h1>
      <p className="cart-intro">Review your favourites and choose where we should deliver them.</p>
      <CartView cfg={settings()} />
    </section>
  );
}
