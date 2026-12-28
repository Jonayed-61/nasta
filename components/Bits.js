// Snack pieces floating around a scene. Each entry: [name, left %, top %, size px, depth, rotation]
export default function Bits({ items, custom = {} }) {
  return (
    <div className="bits" aria-hidden="true">
      {items.map(([n, x, y, s, depth, r], i) => (
        <span key={i} style={{ left: `${x}%`, top: `${y}%`, width: s, '--d': depth }}>
          <img src={custom[n] || `/bits/${n}.webp`} alt="" style={{ '--r': `${r}deg`, animationDelay: `${-i * .9}s`, filter: depth < 12 ? 'blur(2px)' : undefined }} />
        </span>
      ))}
    </div>
  );
}
