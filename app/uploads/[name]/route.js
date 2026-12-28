import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { DATA_DIR } from '@/lib/db';

export async function GET(_, { params }) {
  const { name } = await params;
  if (!/^[a-f0-9]{16}\.(jpg|png|webp)$/.test(name)) return new Response('Not found', { status: 404 });
  try {
    const body = await readFile(path.join(DATA_DIR, 'uploads', name));
    return new Response(body, { headers: { 'Content-Type': `image/${name.endsWith('jpg') ? 'jpeg' : name.split('.')[1]}`, 'X-Content-Type-Options': 'nosniff' } });
  } catch { return new Response('Not found', { status: 404 }); }
}
