import { FeatureStatusDot } from '../ui/FeatureStatusDot.jsx';
import { FeatureState } from '../../core/FeatureStatus.js';
import { useFeatureStatuses, useServiceContainer } from '../../context/ServicesContext.jsx';

/*
 * Statusübersicht der Ergebnis-Tabs.
 *
 * Zeigt nach jedem Scan/jeder Eingabe für jeden Dienst eine Ampel und
 * fasst zusammen, wie viele Bereiche gerade verfügbar sind. „Erneut
 * prüfen“ startet die Gesundheitsabfrage erneut (force → Worker-Cache
 * umgehen). Ausfälle einzelner Dienste blockieren die anderen nicht.
 */
export function ServiceStatusBar() {
  const container = useServiceContainer();
  const { counts } = useFeatureStatuses();
  const tabs = container.registry.list({ tab: true });

  const tabCounts = tabs.reduce(
    (acc, feature) => {
      const entry = container.status.get(feature.id);
      acc[entry.status] = (acc[entry.status] || 0) + 1;
      return acc;
    },
    { [FeatureState.UP]: 0, [FeatureState.DOWN]: 0, [FeatureState.CHECKING]: 0, [FeatureState.UNKNOWN]: 0 }
  );

  const checking = tabCounts[FeatureState.CHECKING];
  const unknown = tabCounts[FeatureState.UNKNOWN];

  return (
    <section className="service-status" aria-label="Status der Dienste">
      <div className="service-status__head">
        <h2 className="service-status__title">Dienste</h2>
        <button
          type="button"
          className="service-status__refresh"
          onClick={() =>
            container.probeServices(container.devices.name, { force: true })
          }
        >
          Erneut prüfen
        </button>
      </div>

      <div className="service-status__grid">
        {tabs.map((feature) => (
          <span className="service-status__item" key={feature.id}>
            <FeatureStatusDot feature={feature.id} />
            <span className="service-status__label">{feature.label}</span>
          </span>
        ))}
      </div>

      <p className="service-status__summary">
        {tabCounts[FeatureState.UP]} von {tabs.length} verfügbar
        {tabCounts[FeatureState.DOWN] > 0 && ` · ${tabCounts[FeatureState.DOWN]} nicht erreichbar`}
        {checking > 0 && ` · ${checking} wird geprüft`}
        {unknown > 0 && ` · ${unknown} unbekannt`}
        {counts.up + counts.down === 0 && ' · Status wird ermittelt'}
      </p>
    </section>
  );
}
