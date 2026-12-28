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
          <li><h3>Fill your cart</h3><p>Choose your packets. No account needed.</p></li>
          <li><h3>Tell us where</h3><p>Give your address and choose how you want to pay.</p></li>
          <li><h3>Track and enjoy</h3><p>Use your order code to see where your snacks are.</p></li>
        </ol>
      </section>
    </>
  );
}
