import { tk } from '@/lib/format';
export default function Price({ p }) {
  return <>{tk(p.price)}{p.off ? <><s className="was">{tk(p.was)}</s></> : null}</>;
}
