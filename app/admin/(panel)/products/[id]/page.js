import { notFound } from 'next/navigation';
import { one } from '@/lib/db';
import { requireAdmin } from '@/lib/auth';
import { ProductForm } from '@/components/Forms';

export default async function Page({ params }) {
  await requireAdmin();
  const { id } = await params;
  const p = id === 'new' ? {} : one('SELECT * FROM products WHERE id=?', Number(id));
  if (!p) notFound();
  return <><h1>{p.id ? `Edit ${p.name}` : 'Add product'}</h1><ProductForm p={p} /></>;
}
