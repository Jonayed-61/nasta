'use client';
import { useActionState } from 'react';
import { saveHeroImage, saveHeroText, saveHeroProducts, saveOffer, saveHeroItem, testNotifications } from '@/lib/actions';

const Status = ({ s }) => s.error ? <p className="error" role="alert">{s.error}</p> : s.ok ? <p className="ok" role="status">{s.ok}</p> : null;

export function FileInput({ maxFiles, ...props }) {
  const check = e => {
    const inputs = [...e.currentTarget.form.querySelectorAll('input[type="file"]')];
    const totalSize = inputs.reduce((total, input) =>
      total + [...input.files].reduce((size, file) => size + file.size, 0), 0);
    for (const input of inputs) {
      const files = [...input.files];
      const fileLimit = Number(input.dataset.maxFiles);
      const error = files.some(file => file.size >= 2_000_000)
        ? 'Each picture must be under 2 MB.'
        : Number.isInteger(fileLimit) && files.length > fileLimit
          ? `Choose no more than ${fileLimit} pictures.`
          : totalSize >= 12_000_000
            ? 'Selected pictures must total less than 12 MB.'
            : '';
      input.setCustomValidity(error);
    }
    e.currentTarget.reportValidity();
  };
  return <input type="file" name="image" accept="image/jpeg,image/png,image/webp"
    data-max-files={maxFiles} onChange={check} {...props} />;
}

export function ImageSlot({ slot, id, label, src, custom }) {
  const [s, action, busy] = useActionState(saveHeroImage, {});
  return (
    <form action={action} className="slot">
      <input type="hidden" name="slot" value={slot} />
      {id && <input type="hidden" name="id" value={id} />}
      <div className="thumb">{src ? <img src={src} alt="" /> : <span>No picture</span>}</div>
      <strong>{label}</strong>
      <FileInput aria-label={`New picture for ${label}`} />
      <div className="row">
        <button className="btn" disabled={busy}>Change picture</button>
        {custom && <button className="btn ghost" name="intent" value="reset" formNoValidate disabled={busy}>Use default</button>}
      </div>
      <Status s={s} />
    </form>
  );
}

export function HeroTextForm({ cfg }) {
  const [s, action, busy] = useActionState(saveHeroText, {});
  return (
    <form action={action} className="form panel" key={cfg.hero_title + cfg.hero_text + cfg.hero_button + cfg.hero_bits}>
      <label>Headline<input name="hero_title" defaultValue={cfg.hero_title} required /></label>
      <label>Line under the headline<textarea name="hero_text" rows="2" defaultValue={cfg.hero_text} /></label>
      <label>Button text<input name="hero_button" defaultValue={cfg.hero_button} /></label>
      <label className="check"><input type="checkbox" name="hero_bits" defaultChecked={cfg.hero_bits === '1'} /> Show floating snacks</label>
      <Status s={s} />
      <button className="btn" disabled={busy}>Save text</button>
    </form>
  );
}

export function HeroProducts({ products }) {
  const [s, action, busy] = useActionState(saveHeroProducts, {});
  return (
    <form action={action} className="panel" key={products.map(p => `${p.hero}${p.hero_order}`).join()}>
      {products.map(p => (
        <div key={p.id} className="row between pickrow">
          <label className="row"><input type="checkbox" name="show" value={p.id} defaultChecked={!!p.hero} /> {p.name}</label>
          <label className="row">Position <input type="number" min="0" name={`order_${p.id}`} defaultValue={p.hero_order} /></label>
        </div>
      ))}
      <Status s={s} />
      <button className="btn" disabled={busy}>Save selection</button>
    </form>
  );
}

export function OfferForm({ categories, products }) {
  const [s, action, busy] = useActionState(saveOffer, {});
  return (
    <form action={action} className="form wide panel">
      <label className="full">Offer text (shown at the top of the website)<input name="title" placeholder="Winter offer: 10% off all snacks" required /></label>
      <label>Discount % (0 = announcement only)<input name="percent" type="number" min="0" max="90" defaultValue="10" /></label>
      <label>Applies to
        <select name="target">
          <option value="all">All products</option>
          <optgroup label="Category">{categories.map(c => <option key={c} value={`cat:${c}`}>{c}</option>)}</optgroup>
          <optgroup label="One product">{products.map(p => <option key={p.id} value={`prod:${p.id}`}>{p.name}</option>)}</optgroup>
        </select>
      </label>
      <label>Start date (optional)<input name="starts" type="date" /></label>
      <label>End date (optional)<input name="ends" type="date" /></label>
      <div className="full"><Status s={s} /></div>
      <button className="btn" disabled={busy}>Add offer</button>
    </form>
  );
}

export function OfferFields({ p = {} }) {
  return (
    <>
      <label>Offer % (0 = no offer)<input name="offer" type="number" min="0" max="90" defaultValue={p.offer || 0} /></label>
      <label>Badge words (optional)<input name="badge" maxLength="14" defaultValue={p.badge} placeholder="BEST PRICE" /></label>
      <label>Badge shape<select name="badge_style" defaultValue={p.badge_style || 'burst'}><option value="burst">Star sticker</option><option value="tag">Price tag</option></select></label>
    </>
  );
}

export function TestNotificationForm() {
  const [s, action, busy] = useActionState(testNotifications, {});
  return (
    <form action={action} className="panel">
      <p>Send a test message to the configured email and Telegram destinations.</p>
      {s.email && <p className={s.email.ok ? 'ok' : 'error'} role="status">Email: {s.email.message}</p>}
      {s.telegram && <p className={s.telegram.ok ? 'ok' : 'error'} role="status">Telegram: {s.telegram.message}</p>}
      <button className="btn" disabled={busy}>Send test notification</button>
    </form>
  );
}

export function HeroItem({ p }) {
  const [s, action, busy] = useActionState(saveHeroItem, {});
  return (
    <form action={action} className="form wide panel" key={JSON.stringify(p)}>
      <h3 className="full">{p.name}</h3>
      <input type="hidden" name="id" value={p.id} />
      <label>Name<input name="name" defaultValue={p.name} required /></label>
      <label>Bangla name<input name="bangla" defaultValue={p.bangla} /></label>
      <label>Price (৳)<input name="price" type="number" min="1" defaultValue={p.price} required /></label>
      <label>Weight<input name="weight" defaultValue={p.weight} /></label>
      <label className="full">Description<textarea name="description" rows="2" defaultValue={p.description} /></label>
      <OfferFields p={p} />
      <div className="full"><Status s={s} /></div>
      <button className="btn" disabled={busy}>Save product</button>
    </form>
  );
}
