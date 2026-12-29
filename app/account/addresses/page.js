import Link from 'next/link';
import { redirect } from 'next/navigation';
import AddressBook from '@/components/AddressBook';
import { currentCustomer } from '@/lib/customer-auth';
import { all } from '@/lib/db';

export default async function AddressesPage() {
  const customer = await currentCustomer();
  if (!customer) redirect('/account');
  const addresses = all(`SELECT id,label,house_no,road_no,area_name,delivery_area,is_default
    FROM customer_addresses WHERE customer_id=? ORDER BY is_default DESC,id DESC`, customer.id);
  return (
    <section className="wrap narrow">
      <div className="row between account-page-heading">
        <h1>Saved addresses</h1>
        <Link href="/account">My account</Link>
      </div>
      <AddressBook addresses={addresses} />
    </section>
  );
}
