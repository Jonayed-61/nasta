'use client';
import { useState } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion, MotionConfig } from 'framer-motion';
import Pack from './Pack';
import Bits from './Bits';
import { AddButton } from './Cart';
import Price from './Price';
import Badge from './Badge';

const SCENE = [['chili', 30, 12, 110, 40, -25], ['peanut', 66, 8, 90, 26, 30], ['sev', 27, 62, 130, 55, 15],
  ['chip', 68, 56, 120, 45, -20], ['peanut', 36, 40, 56, 10, -40], ['stick', 63, 33, 90, 8, 60], ['chip', 4, 6, 70, 10, 20], ['chili', 90, 70, 80, 9, 140]];

export default function Hero({ products, cfg }) {
  const [i, setI] = useState(0);
  const p = products[i] || products[0];
  const shot = x => ({ ...x, image: x.hero_image || x.image });
  const custom = Object.fromEntries(['chili', 'peanut', 'sev', 'chip', 'stick'].map(k => [k, cfg[`bit_${k}`]]));
  const move = e => {
    if (e.pointerType !== 'mouse' || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const r = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty('--mx', ((e.clientX - r.left) / r.width - .5).toFixed(3));
    e.currentTarget.style.setProperty('--my', ((e.clientY - r.top) / r.height - .5).toFixed(3));
  };
  return (
    <MotionConfig reducedMotion="user">
      <section className="hero" onPointerMove={move} style={{ '--flavour': p.color, ...(cfg.hero_bg && { background: `linear-gradient(rgba(30,3,5,.55),rgba(30,3,5,.55)), url(${cfg.hero_bg}) center/cover` }) }}>
        {cfg.hero_bits === '1' && <Bits items={SCENE} custom={custom} />}
        <div className="hero-copy">
          <h1>{cfg.hero_title}</h1>
          <p>{cfg.hero_text}</p>
          <Link href="/shop" className="btn big">{cfg.hero_button}</Link>
        </div>
        <div className="stage">
          <div className="plate" />
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.div key={p.id} className="stage-pack" initial={{ x: 260, rotate: 35, scale: .5, opacity: 0 }}
              animate={{ x: 0, rotate: -5, scale: 1, opacity: 1 }} exit={{ x: -260, rotate: -40, scale: .5, opacity: 0 }}
              transition={{ type: 'spring', stiffness: 130, damping: 17 }}>
              <div className="float"><Pack p={shot(p)} /><Badge p={p} /></div>
            </motion.div>
          </AnimatePresence>
        </div>
        <div className="pick">
          <h2>{p.name}</h2>
          <p>{p.description}</p>
          <p className="price"><Price p={p} /> <small>{p.weight}</small></p>
          <AddButton key={p.id} p={p} />
        </div>
        <div className="rail" role="group" aria-label="Choose a flavour">
          {products.map((x, n) => (
            <button key={x.id} aria-pressed={n === i} aria-label={x.name} title={x.name} onClick={() => setI(n)}><Pack p={shot(x)} /></button>
          ))}
        </div>
      </section>
    </MotionConfig>
  );
}
