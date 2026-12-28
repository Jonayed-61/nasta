import { TrackForm } from '@/components/Forms';
export default async function Page({ searchParams }) {
  const { code } = await searchParams;
  return <section className="wrap narrow"><h1>Track your order</h1><TrackForm initialCode={typeof code === 'string' ? code : ''} /></section>;
}
