import OrderConfirmation from '@/components/OrderConfirmation';
export default async function Page({ params }) {
  const { code } = await params;
  return (
    <section className="wrap narrow">
      <h1>Order placed</h1>
      <OrderConfirmation code={code} />
    </section>
  );
}
