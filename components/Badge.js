// Offer sticker: a starburst or a hanging price tag
const BURST = Array.from({ length: 40 }, (_, i) => {
  const a = (i * Math.PI) / 20, r = i % 2 ? 43 : 50;
  return `${(50 + r * Math.cos(a)).toFixed(1)},${(50 + r * Math.sin(a)).toFixed(1)}`;
}).join(' ');

export default function Badge({ p }) {
  if (!p.off && !p.badge) return null;
  const top = p.off ? `${p.off}%` : p.badge.split(' ')[0];
  const bottom = p.off ? p.badge || 'OFF' : p.badge.split(' ').slice(1).join(' ');
  const tag = p.badge_style === 'tag';
  return (
    <svg className="badge" viewBox="0 0 100 100" role="img" aria-label={`${top} ${bottom}`}>
      {tag ? (
        <g transform="rotate(-14 50 50)">
          <path d="M8 50L30 20H90Q96 20 96 26V74Q96 80 90 80H30Z" fill="#E3172F" stroke="#fff" strokeWidth="3" />
          <circle cx="24" cy="50" r="5" fill="#fff" /><path d="M24 50C8 40 0 24 10 14" fill="none" stroke="#2A0507" strokeWidth="2.5" />
        </g>
      ) : <polygon points={BURST} fill={p.off ? '#E3172F' : '#F4641A'} stroke="#fff" strokeWidth="2" />}
      <g transform={tag ? 'rotate(-14 50 50) translate(10 0)' : 'rotate(-12 50 50)'} textAnchor="middle">
        <text x="50" y={bottom ? 49 : 58} fill="#fff" fontSize={top.length > 4 ? 19 : 27} textLength={top.length > 5 ? 62 : undefined} lengthAdjust="spacingAndGlyphs">{top}</text>
        {bottom && <text x="50" y="70" fill="#FFE03A" fontSize={bottom.length > 5 ? 14 : 20} textLength={bottom.length > 7 ? 62 : undefined} lengthAdjust="spacingAndGlyphs">{bottom}</text>}
      </g>
    </svg>
  );
}
