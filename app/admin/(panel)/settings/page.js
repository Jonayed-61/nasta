import { settings } from '@/lib/db';
import { requireAdmin } from '@/lib/auth';
import { saveSettings } from '@/lib/actions';
import { TestNotificationForm } from '@/components/AdminForms';

export default async function Page() {
  await requireAdmin();
  const s = settings();
  const fields = [['delivery_dhaka', 'Delivery charge inside Dhaka (৳)'], ['delivery_outside', 'Delivery charge outside Dhaka (৳)'],
    ['bkash', 'bKash number (leave empty to hide bKash)'], ['nagad', 'Nagad number (leave empty to hide Nagad)'], ['phone', 'Shop phone'], ['email', 'Shop email']];
  return (
    <><h1>Settings</h1>
      <form action={saveSettings} className="form">
        {fields.map(([k, l]) => <label key={k + s[k]}>{l}<input name={k} defaultValue={s[k]} /></label>)}
        <button className="btn">Save settings</button>
      </form>
      <h2>Order notifications</h2>
      <TestNotificationForm />
    </>
  );
}
