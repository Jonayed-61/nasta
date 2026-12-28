const ART = ['jhal-chanachur', 'tok-jhal-mix', 'masala-peanuts', 'salted-potato-chips', 'nimki', 'toast-biscuit'];
// An uploaded photo wins; otherwise the rendered packet art is used
export const packSrc = p => p.image || `/packs/${ART.includes(p.slug) ? p.slug : 'generic'}.webp`;

export default function Pack({ p, className = '' }) {
  const src = packSrc(p);
  return <img className={`pack ${className}`} src={src} alt={`${p.name} packet`} width="700" height="940" />;
}
