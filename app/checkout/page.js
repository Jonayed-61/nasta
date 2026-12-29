import Checkout from '@/components/Checkout';
import { currentCustomer } from '@/lib/customer-auth';
import { all, settings } from '@/lib/db';
import { redirect } from 'next/navigation';
export default async function Page() {
  const customer = await currentCustomer();
  if (!customer) redirect('/account?next=%2Fcheckout');
  const addresses = all(`SELECT id,label,house_no,road_no,area_name,delivery_area,is_default
    FROM customer_addresses WHERE customer_id=? ORDER BY is_default DESC,id DESC`, customer.id);
  return <section className="wrap"><h1>Checkout</h1><Checkout cfg={settings()} customer={customer} addresses={addresses} /></section>;
}
