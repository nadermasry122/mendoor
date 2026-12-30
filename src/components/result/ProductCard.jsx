import { Icon } from '../ui/Icon.jsx';

/* Produktkarte auf dem Ergebnis-Screen. */
export function ProductCard({ device, deviceClass }) {
  const icon = deviceClass?.icon || 'recycle';
  const label = deviceClass?.label || 'Gerät';

  return (
    <div className="product-card">
      <div className="product-card__info">
        <span className="product-tag">
          <Icon name={icon} size={12} />
          {label}
        </span>
        <h2>{device}</h2>
        <p className="product-model">Erkannt via OCR-Scan</p>
        <div className="product-status">
          <span className="product-status__dot" />
          <span>Wiederverwendbar</span>
        </div>
      </div>
      <div className="product-card__img" aria-hidden="true">
        <Icon name={icon} size={44} weight="light" />
      </div>
    </div>
  );
}
