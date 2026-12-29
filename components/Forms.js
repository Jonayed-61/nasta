'use client';
import { useActionState } from 'react';
import { login, saveProduct } from '@/lib/actions';
import { FileInput, OfferFields } from './AdminForms';

export function LoginForm() {
  const [s, action, busy] = useActionState(login, {});
  return (
    <form action={action} className="form">
      <label>Password<input type="password" name="password" required autoFocus /></label>
      {s.error && <p className="error" role="alert">{s.error}</p>}
      <button className="btn" disabled={busy}>Log in</button>
    </form>
  );
}

export function ProductForm({ p = {} }) {
  const [s, action, busy] = useActionState(saveProduct, {});
  const gallery = JSON.parse(p.gallery || '[]');
  return (
    <form action={action} className="form wide">
      <input type="hidden" name="id" value={p.id || ''} />
      <label>Name (English)<input name="name" defaultValue={p.name} required /></label>
      <label>Name (Bangla)<input name="bangla" defaultValue={p.bangla} /></label>
      <label>Category<input name="category" defaultValue={p.category} /></label>
      <label>Weight<input name="weight" defaultValue={p.weight} placeholder="200 g" /></label>
      <label>Price (৳)<input name="price" type="number" min="1" defaultValue={p.price} required /></label>
      <label>Stock<input name="stock" type="number" min="0" defaultValue={p.stock ?? 0} /></label>
      <label>Packet colour<input name="color" type="color" defaultValue={p.color || '#E5341F'} /></label>
      <label>Photo (JPG, PNG, WEBP, max 2 MB)<FileInput /></label>
      <label className="full">Additional photos (up to 5, each under 2 MB)<FileInput name="galleryImages" multiple maxFiles={5} /><small>New uploads replace the current additional photos.</small></label>
      {gallery.length > 0 && <div className="full product-gallery-admin">
        <strong>Current additional photos</strong>
        <div>{gallery.map((src, index) => <img key={`${src}-${index}`} src={src} alt={`Current product photo ${index + 1}`} />)}</div>
      </div>}
      {gallery.length > 0 && <label className="full check"><input type="checkbox" name="clearGallery" /> Remove current additional photos if no new ones are selected</label>}
      <OfferFields p={p} />
      <label className="full">Description<textarea name="description" rows="4" defaultValue={p.description} /></label>
      <label className="check"><input type="checkbox" name="active" defaultChecked={p.active !== 0} /> Show in the shop</label>
      {s.error && <p className="error full" role="alert">{s.error}</p>}
      <button className="btn" disabled={busy}>Save product</button>
    </form>
  );
}
