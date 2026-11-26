import { useApp } from '../../context/AppContext.jsx';
import { ScreenHeader } from '../ui/ScreenHeader.jsx';
import { Icon } from '../ui/Icon.jsx';
import { recyclingMapUrl, resaleSearchUrls } from '../../lib/disposal.js';

/*
 * „Gerät kaputt?“: Entsorgung und Wiederverkauf.
 *
 * Bewusst keine Preisschätzung: Für einen belastbaren Durchschnittspreis
 * fehlt eine offizielle, verlässliche Datenquelle. Stattdessen führen
 * direkte Suchen zu Kleinanzeigen und zu verkauften eBay-Angeboten.
 */
export function DisposalScreen() {
  const { currentDevice, navigate } = useApp();
  const resale = resaleSearchUrls(currentDevice);
  const mapUrl = recyclingMapUrl();

  const openMap = () => {
    window.open(mapUrl, '_blank', 'noopener,noreferrer');
  };

  return (
    <div className="screen disposal-screen">
      <ScreenHeader
        onBack={() => navigate('result')}
        title="Gerät kaputt?"
        subtitle={currentDevice}
        badge="Entsorgung"
      />

      <div className="scroll">
        <div className="disposal-layout">
          <section className="disposal-hero">
            <span className="disposal-hero__icon" aria-hidden="true">
              <Icon name="recycle" size={28} weight="light" />
            </span>
            <div>
              <h2>Nicht wegwerfen. Richtig abgeben.</h2>
              <p>
                Wenn eine Reparatur nicht mehr lohnt, findest du hier den nächsten
                Recyclinghof und die wichtigsten Schritte vor der Abgabe.
              </p>
            </div>
          </section>

          <button className="disposal-map" onClick={openMap}>
            <span className="disposal-map__icon" aria-hidden="true">
              <Icon name="globe" size={24} weight="bold" />
            </span>
            <span className="disposal-map__body">
              <strong>Recyclinghof in der Nähe</strong>
              <small>Öffnet deine Karten-App mit einer Suche nach Recyclinghöfen.</small>
            </span>
            <Icon name="external" size={18} weight="bold" />
          </button>

          <section className="disposal-card">
            <h2 className="disposal-card__title">Vor der Abgabe</h2>
            <ul className="insp-list">
              <li>Daten sichern und das Gerät auf Werkseinstellungen zurücksetzen.</li>
              <li>Speicherkarten und SIM-Karte entfernen, falls vorhanden.</li>
              <li>Akku nicht öffnen, beschädigen oder in den Hausmüll geben.</li>
              <li>Zubehör wie Ladegerät oder Kabel nach Möglichkeit mit abgeben.</li>
            </ul>
          </section>

          <section className="disposal-card">
            <h2 className="disposal-card__title">Was ist es noch wert?</h2>
            <p>
              Ein Blick auf vergleichbare Angebote lohnt sich, bevor du das Gerät
              abgibst. mendooR berechnet bewusst keinen Durchschnittspreis.
            </p>
            <div className="disposal-links">
              <a href={resale.kleinanzeigen} target="_blank" rel="noopener noreferrer">
                <Icon name="search" size={15} />
                Kleinanzeigen durchsuchen
              </a>
              <a href={resale.ebay} target="_blank" rel="noopener noreferrer">
                <Icon name="external" size={15} />
                eBay-Verkäufe ansehen
              </a>
            </div>
            <p className="disposal-note">
              Preise sind nur eine Orientierung. Zustand, Zubehör und Modellvariante
              beeinflussen den tatsächlichen Wert.
            </p>
          </section>

          <section className="disposal-card disposal-card--muted disposal-card--wide">
            <h2 className="disposal-card__title">Wo kann ich abgeben?</h2>
            <ul className="insp-list">
              <li>Kommunaler Recyclinghof oder Wertstoffhof.</li>
              <li>Rücknahmestelle im Elektrofachhandel.</li>
              <li>Sammelstelle für Batterien und Akkus.</li>
              <li>Hersteller-Rücknahmeprogramm, falls vorhanden.</li>
            </ul>
          </section>
        </div>
      </div>
    </div>
  );
}
