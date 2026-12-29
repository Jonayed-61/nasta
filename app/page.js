import Hero from '@/components/Hero';
import Grid from '@/components/Grid';
import Burst from '@/components/Burst';
import { all, settings } from '@/lib/db';
import { withOffers } from '@/lib/offers';

export default function Home() {
  const products = withOffers(all('SELECT * FROM products WHERE active=1 ORDER BY id'));
  const chosen = products.filter(p => p.hero).sort((a, b) => a.hero_order - b.hero_order);
  const hero = chosen.length ? chosen : products.slice(0, 5);
  const words = [...products.map(p => p.name), ...products.map(p => p.bangla).filter(Boolean)];
  return (
    <>
      {hero.length > 0 && <Hero products={hero} cfg={settings()} />}
      <div className="ribbon" aria-hidden="true">
        <div>{[0, 1].map(k => <p key={k}>{words.map((w, i) => <span key={i}>{w}<img src="/bits/chili.webp" alt="" /></span>)}</p>)}</div>
      </div>
      <section className="wrap">
        <h2 className="script">Pick your packet</h2>
        <Grid products={products.slice(0, 6)} />
      </section>
      <Burst />
      <section className="how">
        <h2 className="script">From our shelf to your cha</h2>
        <ol>
          <li><h3>Fill your cart</h3><p>Choose your packets, then log in or create an account to place your order.</p></li>
          <li><h3>Tell us where</h3><p>Enter your delivery address. Home and road numbers are optional.</p></li>
          <li><h3>Follow your order</h3><p>See your order status any time in My orders.</p></li>
        </ol>
      </section>
    </>
  );
}
