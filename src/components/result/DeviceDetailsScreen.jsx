import { useEffect, useMemo, useRef, useState } from 'react';
import { useApp } from '../../context/AppContext.jsx';
import { FeatureStatusDot } from '../ui/FeatureStatusDot.jsx';
import { useDeviceSpecs } from '../../hooks/useDeviceSpecs.js';
import { ScreenHeader } from '../ui/ScreenHeader.jsx';
import { Icon } from '../ui/Icon.jsx';
import { MaterialChart } from './MaterialChart.jsx';
import {
  buildMaterialFacts,
  formatMass,
  formatNumber,
  formatShare,
  resolveMaterialProfile,
} from '../../lib/materials.js';

/*
 * Gerätedetails: technische Daten + Materialzusammensetzung.
 *
 * Ein einziger Menüpunkt „Einzelheiten“ führt hierher; die
 * Materialzusammensetzung steht weiter unten auf derselben Seite.
 * Der Deep-Link `…/materialien` springt über `focus` direkt zum
 * Ringdiagramm.
 *
 * Datenherkunft ist pro Zeile sichtbar:
 *   Datenblatt → Display, Akku, Prozessor (constants/devices.js)
 *   Wikidata   → Masse, Maße, Erscheinungsjahr, Hersteller (/api/specs)
 *   Studie     → Anteile der Geräteklasse (constants/materials.js)
 *   berechnet  → Akku- und Displaymasse aus Datenblattwerten
 */

const SOURCE_LABELS = {
  datasheet: 'Datenblatt',
  wikidata: 'Wikidata',
  class: 'Geräteklasse',
  device: 'berechnet',
};

export function DeviceDetailsScreen({ focus = 'specs' }) {
  const { currentDevice, deviceContext, navigate, goBack } = useApp();

  /* Erst die Klasse (liefert das Fallback-Gewicht), dann die Gerätedaten,
     dann die Bilanz mit Bauteilen. */
  const classProfile = useMemo(() => resolveMaterialProfile(currentDevice), [currentDevice]);
  const specs = useDeviceSpecs(currentDevice, classProfile.weightG);
  const profile = useMemo(
    () => resolveMaterialProfile(currentDevice, specs),
    [currentDevice, specs]
  );

  const [selected, setSelected] = useState(null);
  const materialsRef = useRef(null);

  const facts = buildMaterialFacts(profile);
  const specRows = specs.rows.filter((row) => row.key !== 'weight');

  /* Deep-Link „materialien“ → direkt zum Diagramm scrollen.
     Nur einmal beim Einhängen, nicht bei jeder Auswahl. */
  useEffect(() => {
    if (focus !== 'materials') return;
    const node = materialsRef.current;
    if (!node) return;
    const raf = requestAnimationFrame(() => node.scrollIntoView({ block: 'start' }));
    return () => cancelAnimationFrame(raf);
  }, [focus]);

  const nameplate = String(deviceContext?.rawText || '')
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean)
    .slice(0, 12);

  const specSources = specs.sources.filter((source) => source.url);

  return (
    <div className="screen device-details-screen">
      <ScreenHeader
        onBack={() => goBack('result')}
        title="Gerätedetails"
        subtitle={currentDevice}
        badge="Material"
        right={<FeatureStatusDot feature="specs" />}
      />

      <div className="scroll">
        <div className="details-layout">
          <section className="details-facts" aria-label="Gerätedaten">
            {facts.map((fact) => (
              <div className="details-fact" key={fact.label}>
                <span>{fact.label}</span>
                <strong>{fact.value}</strong>
              </div>
            ))}
          </section>

          {specRows.length > 0 && (
            <section className="details-card" id="technik">
              <div className="details-card__head">
                <h2>Technische Daten</h2>
                <span className="spec-model">{specs.deviceLabel || 'Modell'}</span>
              </div>
              <dl className="spec-list">
                {specRows.map((row) => (
                  <div className="spec-row" key={row.key}>
                    <dt>{row.label}</dt>
                    <dd>
                      {row.value}
                      <span className={`spec-src spec-src--${row.source}`}>
                        {SOURCE_LABELS[row.source] || row.source}
                      </span>
                    </dd>
                  </div>
                ))}
              </dl>
              {specSources.length > 0 && (
                <p className="details-note details-note--muted">
                  <Icon name="info" size={14} />
                  <span>
                    Werte aus{' '}
                    {specSources.map((source, index) => (
                      <span key={source.key}>
                        {index > 0 && ' und '}
                        <a href={source.url} target="_blank" rel="noopener noreferrer">
                          {source.note || source.label}
                        </a>
                      </span>
                    ))}
                    .
                    {!specs.hasDatasheet &&
                      ' Für dieses Modell liegt kein Datenblatt vor, deshalb fehlen Display und Akku.'}
                  </span>
                </p>
              )}
            </section>
          )}

          <section className="details-card" id="materialien" ref={materialsRef}>
            <div className="details-card__head">
              <h2>Materialzusammensetzung</h2>
              <span className={`details-quality details-quality--${profile.quality}`}>
                {profile.qualityLabel}
              </span>
            </div>

            <p className="details-lead">
              {profile.componentsUsed ? (
                <>
                  Akku und Display stammen aus den Gerätedaten, alle übrigen Anteile aus den
                  Studienwerten der Geräteklasse <strong>{profile.label}</strong>. Antippen einer
                  Gruppe zeigt Anteil und Menge.
                </>
              ) : (
                <>
                  Massenanteile der Geräteklasse <strong>{profile.label}</strong>. Antippen einer
                  Gruppe zeigt Anteil und Menge.
                </>
              )}
            </p>

            <MaterialChart
              parts={profile.parts}
              weightG={profile.weightG}
              weightIsExact={profile.weightIsExact}
              selected={selected}
              onSelect={setSelected}
            />

            <table className="mat-table">
              <caption className="mat-table__caption">
                Anteile am Gesamtgewicht – Schätzwerte der Geräteklasse, Mengen bei{' '}
                {profile.weightIsExact
                  ? formatMass(profile.weightG)
                  : `ca. ${formatMass(profile.weightG)}`}
              </caption>
              <thead>
                <tr>
                  <th scope="col">Material</th>
                  <th scope="col">Anteil</th>
                  <th scope="col">Menge</th>
                </tr>
              </thead>
              <tbody>
                {profile.parts.map((part) => (
                  <tr key={part.key} className={selected === part.key ? 'is-active' : undefined}>
                    <th scope="row">
                      <span className="mat-table__name">
                        <span className={`mat-table__dot mat-tone-${part.tone}`} aria-hidden="true" />
                        {part.label}
                      </span>
                      {part.examples && <small>{part.examples}</small>}
                      {part.tolerance > 0 && (
                        <small
                          className={
                            part.basis === 'device' ? 'mat-table__basis' : 'mat-table__tol'
                          }
                        >
                          {part.basis === 'device' ? 'berechnet' : 'Studienwert'}
                          {` · ± ${formatNumber(part.tolerance * 100, 0)} %`}
                        </small>
                      )}
                    </th>
                    <td>{`≈ ${formatShare(part.share)}`}</td>
                    <td>{part.grams > 0 ? formatMass(part.grams) : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            {profile.basis && (
              <p className="details-note">
                <Icon name="info" size={14} />
                <span>
                  Datenbasis: {profile.basis}
                  {profile.derivedFrom && ` (übertragen von: ${profile.derivedFrom})`}
                </span>
              </p>
            )}
            {profile.componentsUsed && (
              <p className="details-note details-note--muted">
                Akku und Display sind aus den Gerätedaten berechnet (Kapazität bzw. Displayfläche,
                Umrechnung kalibriert an einem veröffentlichten Teardown). Die übrigen Anteile sind
                die Studienwerte der Geräteklasse, umgelegt auf die Restmasse.
              </p>
            )}
            {profile.caveat && <p className="details-note details-note--muted">{profile.caveat}</p>}
          </section>

          <section className="details-card">
            <h2>Wertstoffe &amp; kritische Rohstoffe</h2>
            <p className="details-lead">
              Diese Rohstoffe stecken in den Gruppen oben. Sie sind der Grund, warum sich die
              getrennte Sammlung lohnt.
            </p>

            <ul className="mat-chips">
              {profile.contains.map((item) => (
                <li key={item} className="mat-chip">
                  {item}
                </li>
              ))}
            </ul>

            {profile.elements.length > 0 && (
              <>
                <h3 className="details-subtitle">Mengen je Gerät</h3>
                <ul className="mat-elements">
                  {profile.elements.map((element) => (
                    <li key={element.symbol}>
                      <span className="mat-elements__sym">{element.symbol}</span>
                      <span className="mat-elements__label">{element.label}</span>
                      <strong>{formatMass(element.mg / 1000)}</strong>
                    </li>
                  ))}
                </ul>
                {profile.elementNote && (
                  <p className="details-note details-note--muted">{profile.elementNote}</p>
                )}
              </>
            )}

            <p className="details-note">
              <Icon name="recycle" size={14} />
              <span>
                Akkus und Bauteile mit Schadstoffen gehören nicht in den Restmüll – die
                Sammelstelle trennt sie ohnehin ab.
              </span>
            </p>
          </section>

          {nameplate.length > 0 && (
            <section className="details-card">
              <h2>Vom Typenschild gelesen</h2>
              <p className="details-lead">
                Text aus dem Scan, bereinigt. Angaben wie Seriennummer oder Leistungsdaten helfen
                beim Ersatzteilkauf.
              </p>
              <ul className="details-nameplate">
                {nameplate.map((line, index) => (
                  <li key={`${line}-${index}`}>{line}</li>
                ))}
              </ul>
            </section>
          )}

          <section className="details-card details-card--muted">
            <h2>Woher die Zahlen kommen</h2>
            <ul className="details-sources">
              {profile.sources.map((source) => (
                <li key={source.key}>
                  <a href={source.url} target="_blank" rel="noopener noreferrer">
                    {source.label}
                    <Icon name="external" size={13} />
                  </a>
                  <small>{source.short}</small>
                </li>
              ))}
            </ul>
            <p className="details-note details-note--muted">
              Die Materialanteile gelten für die Geräteklasse, nicht für das einzelne Exemplar.
              Hersteller veröffentlichen keine vollständige Massenbilanz; genaue Werte liefert erst
              die Demontage.
            </p>
          </section>

          <div className="details-actions">
            <button className="btn btn--ghost" onClick={() => navigate('guides')}>
              <Icon name="wrench" size={16} />
              Repairguides
            </button>
            <button className="btn btn--primary" onClick={() => navigate('disposal')}>
              <Icon name="recycle" size={16} />
              Entsorgung &amp; Wiederverkauf
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
