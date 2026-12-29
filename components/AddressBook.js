'use client';
import { useActionState } from 'react';
import { deleteCustomerAddress, saveCustomerAddress, setDefaultCustomerAddress } from '@/lib/actions';

function AddressActions({ address }) {
  const [defaultState, setDefaultAction, defaultBusy] = useActionState(setDefaultCustomerAddress, {});
  const [deleteState, deleteAction, deleteBusy] = useActionState(deleteCustomerAddress, {});
  return (
    <>
      <div className="row address-actions">
        {!address.is_default && (
          <form action={setDefaultAction}>
            <input type="hidden" name="id" value={address.id} />
            <button className="btn ghost" disabled={defaultBusy}>Make default</button>
          </form>
        )}
        <form action={deleteAction}>
          <input type="hidden" name="id" value={address.id} />
          <button className="btn ghost" disabled={deleteBusy}>Remove</button>
        </form>
      </div>
      {defaultState.error && <p className="error" role="alert">{defaultState.error}</p>}
      {deleteState.error && <p className="error" role="alert">{deleteState.error}</p>}
    </>
  );
}

export default function AddressBook({ addresses }) {
  const [state, action, busy] = useActionState(saveCustomerAddress, {});
  return (
    <div className="address-book">
      <section className="panel">
        <h2>Add an address</h2>
        <p>Enter your full delivery address. Home and road numbers are optional.</p>
        <form action={action} className="form wide">
          <label>Address label<input name="label" required minLength="2" maxLength="40" placeholder="Home, Work..." /></label>
          <label>Home No. (optional)<input name="houseNo" maxLength="80" autoComplete="address-line1" /></label>
          <label>Road No. (optional)<input name="roadNo" maxLength="80" autoComplete="address-line2" /></label>
          <label>Delivery address<textarea name="deliveryAddress" required minLength="2" maxLength="240" autoComplete="street-address" rows="3" /></label>
          <label>Delivery area
            <select name="deliveryArea" defaultValue="dhaka" required>
              <option value="dhaka">Inside Dhaka</option>
              <option value="outside">Outside Dhaka</option>
            </select>
          </label>
          <label className="check"><input type="checkbox" name="isDefault" /> Make this my default address</label>
          {state.error && <p className="error full" role="alert">{state.error}</p>}
          {state.ok && <p className="ok full" role="status">{state.ok}</p>}
          <button className="btn" disabled={busy}>{busy ? 'Saving…' : 'Save address'}</button>
        </form>
      </section>
      <section>
        <h2>Your saved addresses</h2>
        {!addresses.length ? <p className="empty">No saved addresses yet.</p> : (
          <div className="address-list">
            {addresses.map(address => (
              <article className="panel saved-address" key={address.id}>
                <div className="row between">
                  <h3>{address.label}</h3>
                  {address.is_default ? <span className="tag Delivered">Default</span> : null}
                </div>
                <p>{[
                  address.house_no && `Home No: ${address.house_no}`,
                  address.road_no && `Road No: ${address.road_no}`,
                  `Delivery address: ${address.area_name}`
                ].filter(Boolean).join(', ')}</p>
                <p>{address.delivery_area === 'dhaka' ? 'Inside Dhaka' : 'Outside Dhaka'}</p>
                <AddressActions address={address} />
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
