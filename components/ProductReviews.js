'use client';

import Link from 'next/link';
import { useActionState } from 'react';
import { addProductReview } from '@/lib/actions';

const stars = rating => '★'.repeat(rating) + '☆'.repeat(5 - rating);

export default function ProductReviews({ productId, customer, canReview, hasReviewed, reviews, average, count }) {
  const [state, action, busy] = useActionState(addProductReview, {});
  return (
    <section className="panel product-reviews" id="product-reviews">
      <h2>Customer reviews</h2>
      {count > 0 ? (
        <p className="product-rating-summary">
          <span aria-label={`${average.toFixed(1)} out of 5 stars`}>{stars(Math.round(average))}</span>
          <strong>{average.toFixed(1)} / 5</strong> · {count} {count === 1 ? 'review' : 'reviews'}
        </p>
      ) : <p>No reviews yet. Be the first verified customer to share your thoughts.</p>}
      <div className="product-review-list">
        {reviews.map(review => (
          <article className="product-review" key={review.id}>
            <div className="row between">
              <strong>{review.name}</strong>
              <time>{review.created_at}</time>
            </div>
            <p className="product-review-stars" aria-label={`${review.rating} out of 5 stars`}>{stars(review.rating)}</p>
            <p>{review.comment}</p>
          </article>
        ))}
      </div>
      {hasReviewed ? <p className="product-review-note">You have already reviewed this product.</p>
        : canReview ? (
          <form action={action} className="form product-review-form">
            <input type="hidden" name="productId" value={productId} />
            <label>Your rating
              <select name="rating" defaultValue="5">
                <option value="5">5 — Loved it</option>
                <option value="4">4 — Very good</option>
                <option value="3">3 — Good</option>
                <option value="2">2 — Could be better</option>
                <option value="1">1 — Not for me</option>
              </select>
            </label>
            <label>Your review<textarea name="comment" rows="4" minLength="10" maxLength="1000" required /></label>
            {state.error && <p className="error" role="alert">{state.error}</p>}
            {state.ok && <p className="ok" role="status">{state.ok}</p>}
            <button className="btn" disabled={busy}>Share review</button>
          </form>
        ) : customer ? <p className="product-review-note">You can review this product after an order containing it is marked Delivered.</p>
          : <p className="product-review-note"><Link href="/account">Log in</Link> to review this product after delivery.</p>}
    </section>
  );
}
