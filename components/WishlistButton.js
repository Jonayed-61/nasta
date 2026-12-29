'use client';
import Link from 'next/link';
import { useActionState } from 'react';
import { setCustomerWishlist } from '@/lib/actions';

export default function WishlistButton({ productId, saved = false, signedIn = false }) {
  const [state, action, busy] = useActionState(setCustomerWishlist, { saved });
  const isSaved = typeof state.saved === 'boolean' ? state.saved : saved;
  if (!signedIn) return <Link className="wishlist-button" href="/account">Log in to save</Link>;
  return (
    <form action={action} className="wishlist-form">
      <input type="hidden" name="productId" value={productId} />
      <input type="hidden" name="intent" value={isSaved ? 'remove' : 'add'} />
      <button className="wishlist-button" type="submit" aria-pressed={isSaved} disabled={busy}>
        {busy ? 'Updating…' : isSaved ? 'Saved to wishlist' : 'Save to wishlist'}
      </button>
      {state.error && <span className="error" role="alert">{state.error}</span>}
    </form>
  );
}
