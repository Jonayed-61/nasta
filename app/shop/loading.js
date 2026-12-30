export default function ShopLoading() {
  return (
    <section className="wrap shop-loading">
      <p className="visually-hidden" role="status">Loading</p>
      <div aria-hidden="true">
        <p className="shop-eyebrow"><span className="skeleton-shape skeleton-eyebrow" /></p>
        <h1><span className="skeleton-shape skeleton-heading" /></h1>
        <p className="shop-intro"><span className="skeleton-shape skeleton-intro" /></p>
        <div className="shop-filter-panel">
          <div className="shop-filter-form shop-loading-filter">
            <div className="skeleton-filter-field skeleton-filter-search">
              <span className="skeleton-shape skeleton-filter-label" />
              <span className="skeleton-shape skeleton-filter-input" />
            </div>
            <div className="skeleton-filter-field skeleton-filter-category">
              <span className="skeleton-shape skeleton-filter-label" />
              <span className="skeleton-shape skeleton-filter-input" />
            </div>
            <div className="skeleton-filter-field skeleton-filter-min">
              <span className="skeleton-shape skeleton-filter-label" />
              <span className="skeleton-shape skeleton-filter-input" />
            </div>
            <div className="skeleton-filter-field skeleton-filter-max">
              <span className="skeleton-shape skeleton-filter-label" />
              <span className="skeleton-shape skeleton-filter-input" />
            </div>
            <div className="skeleton-filter-field skeleton-filter-sort">
              <span className="skeleton-shape skeleton-filter-label" />
              <span className="skeleton-shape skeleton-filter-input" />
            </div>
            <div className="skeleton-filter-actions">
              <span className="skeleton-shape skeleton-filter-submit" />
              <span className="skeleton-shape skeleton-filter-reset" />
            </div>
            <div className="skeleton-filter-chips">
              <span className="skeleton-shape skeleton-chip skeleton-chip-all" />
              <span className="skeleton-shape skeleton-chip skeleton-chip-wide" />
              <span className="skeleton-shape skeleton-chip" />
              <span className="skeleton-shape skeleton-chip skeleton-chip-wide" />
            </div>
            <span className="skeleton-shape skeleton-filter-toggle" />
          </div>
        </div>
        <p className="shop-results"><span className="skeleton-shape skeleton-results" /></p>
        <ul className="shelf">
          {Array.from({ length: 6 }, (_, index) => (
            <li key={index} style={{ '--c': 'var(--line)' }}>
              <div className="shelf-art"><span className="skeleton-shape skeleton-product-image" /></div>
              <h3><span className="skeleton-shape skeleton-product-title" /></h3>
              <p><span className="skeleton-shape skeleton-product-subtitle" /></p>
              <div className="row between">
                <strong><span className="skeleton-shape skeleton-product-price" /></strong>
                <span className="btn skeleton-shape skeleton-card-button" />
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
