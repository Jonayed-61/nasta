import { packSrc } from '@/components/Pack';
import { tk } from '@/lib/format';

export default function OrderItems({ items }) {
  if (!items.length) return <p>Order items are unavailable.</p>;
  return (
    <div className="my-order-items">
      {items.map((item, index) => (
        <div className="my-order-item" key={`${item.product_id || item.name}-${index}`}>
          <img src={packSrc(item)} alt={`${item.name} packet`} width="56" height="64" loading="lazy" />
          <span><strong>{item.qty} × {item.name}</strong><small>{tk(item.price * item.qty)}</small></span>
        </div>
      ))}
    </div>
  );
}
