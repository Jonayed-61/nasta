import { all } from './db';

export const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Dhaka' }).format(new Date());

export const liveOffers = () => all("SELECT * FROM offers WHERE active=1 AND (starts='' OR starts<=?) AND (ends='' OR ends>=?) ORDER BY percent DESC, id DESC", today(), today());

// Offers do not stack: the biggest matching discount wins
export function withOffers(products, offers = liveOffers()) {
  return products.map(p => {
    const off = Math.min(90, Math.max(p.offer || 0, ...offers.filter(o => o.target === 'all' || o.target === `cat:${p.category}` || o.target === `prod:${p.id}`).map(o => o.percent)));
    return off ? { ...p, off, was: p.price, price: Math.round(p.price * (100 - off) / 100) } : p;
  });
}
