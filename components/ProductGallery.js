'use client';

import { useState } from 'react';

export default function ProductGallery({ product, images, children }) {
  const [selected, setSelected] = useState(images[0]);
  const selectedIndex = images.indexOf(selected);
  return (
    <>
      <div className="detail-art" style={{ '--flavour': product.color }}>
        <img
          className="pack product-gallery-main"
          src={selected}
          alt={`${product.name}, photo ${selectedIndex + 1}`}
          width="700"
          height="940"
        />
        {children}
      </div>
      {images.length > 1 && (
        <div className="product-gallery-thumbs" role="group" aria-label={`${product.name} photos`}>
          {images.map((image, index) => (
            <button
              key={image}
              type="button"
              className="product-gallery-thumb"
              aria-label={`Show photo ${index + 1}`}
              aria-pressed={selected === image}
              onClick={() => setSelected(image)}
            >
              <img src={image} alt="" width="72" height="90" loading="lazy" />
            </button>
          ))}
        </div>
      )}
    </>
  );
}
