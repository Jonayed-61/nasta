import Checkout from '@/components/Checkout';
import { currentCustomer } from '@/lib/customer-auth';
import { settings } from '@/lib/db';
export default async function Page() {
  const customer = await currentCustomer();
  return <section className="wrap"><h1>Checkout</h1><Checkout cfg={settings()} customer={customer} /></section>;
}
