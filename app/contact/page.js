import { settings } from '@/lib/db';
export default function Page() {
  const s = settings();
  return (
    <section className="wrap narrow"><h1>Contact us</h1>
      {s.phone || s.email ? <>{s.phone && <p>Phone: <a href={`tel:${s.phone}`}>{s.phone}</a></p>}{s.email && <p>Email: <a href={`mailto:${s.email}`}>{s.email}</a></p>}</>
        : <p>Contact details are coming soon.</p>}
    </section>
  );
}
