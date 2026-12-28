'use client';
import { useRef } from 'react';
import Link from 'next/link';
import { motion, useScroll, useTransform, useReducedMotion } from 'framer-motion';

// name, start offset from centre (vw, vh), size px, spin
const PIECES = [['chip', -36, -26, 190, -60], ['chili', 34, -28, 170, 80], ['peanut', -30, 24, 160, 90], ['sev', 30, 22, 220, -70],
  ['nimki', -14, -34, 120, 45], ['toast', 14, 32, 130, -45], ['stick', -42, 2, 150, 120], ['chip', 42, -2, 120, 60]];

function Piece({ data: [n, x, y, size, spin], t }) {
  const tx = useTransform(t, [0, 1], ['0vw', `${x}vw`]);
  const ty = useTransform(t, [0, 1], ['0vh', `${y}vh`]);
  const r = useTransform(t, [0, 1], [0, spin]);
  return <motion.img src={`/bits/${n}.webp`} alt="" style={{ x: tx, y: ty, rotate: r, width: `min(${size}px,${size / 9}vw)` }} />;
}

export default function Burst() {
  const ref = useRef(null);
  const still = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'center center'] });
  return (
    <section className="burst" ref={ref}>
      <div className="burst-bits" aria-hidden="true">{PIECES.map((d, i) => <Piece key={i} data={d} t={still ? 1 : scrollYProgress} />)}</div>
      <div className="burst-copy">
        <h2>One packet is never enough</h2>
        <p>Mix your favourites in one order, one delivery.</p>
        <Link href="/shop" className="btn big">Fill your cart</Link>
      </div>
    </section>
  );
}
