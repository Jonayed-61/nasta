'use client';

import { useEffect, useRef } from 'react';
import { animate, motion, useMotionValue, useReducedMotion, useTransform } from 'framer-motion';
import { tk } from '@/lib/format';

export default function AnimatedPrice({ value, className }) {
  const target = Math.round(Number(value || 0));
  const count = useMotionValue(target);
  const formatted = useTransform(count, latest => tk(Math.round(latest)));
  const previous = useRef(target);
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    if (reduceMotion) {
      count.set(target);
      previous.current = target;
      return;
    }
    if (previous.current === target) return;

    previous.current = target;
    const animation = animate(count, target, {
      duration: .4,
      ease: 'easeOut',
      onComplete: () => count.set(target)
    });
    return () => animation.stop();
  }, [count, reduceMotion, target]);

  return (
    <>
      <motion.span className={className} aria-hidden="true">{formatted}</motion.span>
      <span className="visually-hidden">{tk(target)}</span>
    </>
  );
}
