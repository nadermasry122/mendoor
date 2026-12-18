import { STATUS_TEXT } from '../../core/FeatureStatus.js';
import { useFeatureStatus, useServiceContainer } from '../../context/ServicesContext.jsx';

/*
 * Ampel eines Funktionsbereichs.
 *
 *   grün  = erreichbar
 *   rot   = nicht erreichbar
 *   amber = Prüfung läuft
 *   grau  = noch nicht geprüft
 *
 * Der Zustand kommt aus dem FeatureStatusStore; die Komponente selbst
 * kennt keine Dienste und stellt keine Anfragen. Der Text steht als
 * aria-label/title bereit, damit die Farbe nicht die einzige Information
 * ist (Barrierefreiheit).
 */
export function FeatureStatusDot({ feature, showLabel = false, className = '' }) {
  const status = useFeatureStatus(feature);
  const { registry } = useServiceContainer();
  const definition = registry.get(feature);
  const label = definition?.label || feature;
  const source = definition?.source ? ` (${definition.source})` : '';
  const text = STATUS_TEXT[status.status] || STATUS_TEXT.unknown;
  const description = status.reason ? `${text} – ${status.reason}` : text;

  return (
    <span
      className={`status-dot status-dot--${status.status}${className ? ` ${className}` : ''}`}
      data-feature={feature}
      data-status={status.status}
      role="img"
      aria-label={`${label}${source}: ${description}`}
      title={`${label}${source}: ${description}`}
    >
      <span className="status-dot__pip" aria-hidden="true" />
      {showLabel && <span className="status-dot__label">{label}</span>}
    </span>
  );
}
