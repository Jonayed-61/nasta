import { all, settings } from '@/lib/db';
import { requireAdmin } from '@/lib/auth';
import { ImageSlot, HeroTextForm, HeroProducts, HeroItem } from '@/components/AdminForms';
import { packSrc } from '@/components/Pack';

const BITS = [['chili', 'Chili'], ['peanut', 'Peanut'], ['sev', 'Yellow sev'], ['chip', 'Chip'], ['stick', 'Orange stick']];

export default async function Page() {
  await requireAdmin();
  const cfg = settings();
  const products = all('SELECT * FROM products WHERE active=1 ORDER BY hero DESC, hero_order, id');
  const shown = products.filter(p => p.hero);
  return (
    <>
      <h1>Hero section</h1>
      <p>The first screen of your home page. Transparent PNG or WEBP pictures look best (under 2 MB).</p>
      <h2>Hero products and offers</h2>
      {shown.map(p => <HeroItem key={p.id} p={p} />)}
      <p><a href="/admin/products/new">Add a new product</a></p>
      <h2>Packet pictures</h2>
      <div className="slots">{shown.map(p => <ImageSlot key={p.id} slot="pack" id={p.id} label={p.name} src={p.hero_image || packSrc(p)} custom={!!p.hero_image} />)}</div>
      <h2>Floating snacks</h2>
      <div className="slots">{BITS.map(([k, l]) => <ImageSlot key={k} slot={`bit_${k}`} label={l} src={cfg[`bit_${k}`] || `/bits/${k}.webp`} custom={!!cfg[`bit_${k}`]} />)}</div>
      <h2>Background picture</h2>
      <div className="slots"><ImageSlot slot="hero_bg" label="Background (wide picture)" src={cfg.hero_bg} custom={!!cfg.hero_bg} /></div>
      <h2>Which products appear</h2>
      <HeroProducts products={products} />
      <h2>Text</h2>
      <HeroTextForm cfg={cfg} />
    </>
  );
}
