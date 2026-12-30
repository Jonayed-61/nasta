'use client';

import { useState } from 'react';

export default function ShopFilterToggle({ activeCount, children }) {
  const [open, setOpen] = useState(false);

  return (
    <div className="shop-filter-disclosure">
      <button
        className="shop-filter-toggle"
        type="button"
        aria-expanded={open}
        aria-controls="shop-filter-options"
        onClick={() => setOpen(value => !value)}
      >
        Filter{activeCount > 0 && <span>{activeCount}</span>}
      </button>
      <div id="shop-filter-options" className={`shop-filter-options${open ? ' is-open' : ''}`}>
        {children}
      </div>
    </div>
  );
}
