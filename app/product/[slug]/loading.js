export default function ProductLoading() {
  return (
    <>
      <p className="visually-hidden" role="status">Loading</p>
      <section className="detail product-loading" aria-hidden="true">
        <div className="product-gallery">
          <div className="detail-art" style={{ '--flavour': 'var(--line)' }}>
            <span className="skeleton-shape skeleton-product-main-image" />
          </div>
        </div>
        <div>
          <h1><span className="skeleton-shape skeleton-product-title" /></h1>
          <p className="bn"><span className="skeleton-shape skeleton-product-bangla" /></p>
          <p className="product-loading-description">
            <span className="skeleton-shape" />
            <span className="skeleton-shape" />
            <span className="skeleton-shape" />
          </p>
          <p className="product-rating-link"><span className="skeleton-shape skeleton-product-rating" /></p>
          <p className="price"><span className="skeleton-shape skeleton-product-price" /></p>
          <p className="stock-status"><span className="skeleton-shape skeleton-product-stock" /></p>
          <div className="buy">
            <div className="stepper skeleton-stepper">
              <span className="skeleton-shape skeleton-stepper-button" />
              <span className="skeleton-shape skeleton-stepper-value" />
              <span className="skeleton-shape skeleton-stepper-button" />
            </div>
            <span className="btn skeleton-shape skeleton-product-button" />
          </div>
          <span className="wishlist-button skeleton-shape skeleton-wishlist-button" />
        </div>
      </section>
    </>
  );
}
