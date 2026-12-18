import { useState } from 'react';
import { formatMass, formatShare } from '../../lib/materials.js';

/*
 * Ringdiagramm der Materialanteile — bewusst ohne Diagramm-Bibliothek.
 * *
 * Ein Donut aus vier bis sechs Segmenten braucht kein Charting-Paket:
 * Ein SVG-Kreis mit `stroke-dasharray` ist wenige Zeilen, bleibt scharf,
 * druckt sauber und erbt die Farben aus den Design-Tokens (C10) statt
 * eine eigene Palette mitzubringen.
 *
 * Bedienung: Antippen/Klicken oder Fokus auf einen Legendeneintrag
 * wählt eine Gruppe; die Mitte zeigt dann Anteil und Menge. Ohne Auswahl
 * steht dort die Gesamtmasse. Die Segmente selbst sind reine Anzeige —
 * die Tastaturbedienung läuft über die Legende.
 *
 * Alle Anteile sind Schätzwerte (Studie/Erhebung bzw. berechnete
 * Bauteile) und tragen deshalb ein „≈“; ein Gewicht ohne
 * Herstellerangabe/Datenblatt trägt „ca.“.
 */

const SIZE = 148;
const RADIUS = 56;
const STROKE = 20;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

export function MaterialChart({ parts, weightG, weightIsExact = false, selected, onSelect }) {
  const [hovered, setHovered] = useState(null);
  const activeKey = hovered || selected;
  const active = parts.find((part) => part.key === activeKey) || null;
  const approx = (share) => `≈ ${formatShare(share)}`;
  const totalMass = weightIsExact ? formatMass(weightG) : `ca. ${formatMass(weightG)}`;

  /* Kleine Lücke zwischen den Segmenten, damit Grenzen auch bei
     ähnlichen Farbtönen sichtbar bleiben. */
  const gap = parts.length > 1 ? 2.4 : 0;
  let offset = 0;

  return (
    <div className="mat-chart">
      <div className="mat-donut">
        <svg
          viewBox={`0 0 ${SIZE} ${SIZE}`}
          className="mat-donut__svg"
          role="img"
          aria-label={
            active
              ? `${active.label}: ${approx(active.share)} der Gerätemasse`
              : `Materialzusammensetzung: ${parts.map((p) => `${p.label} ${approx(p.share)}`).join(', ')}`
          }
        >
          <circle
            cx={SIZE / 2}
            cy={SIZE / 2}
            r={RADIUS}
            className="mat-donut__track"
            fill="none"
            strokeWidth={STROKE}
          />
          {parts.map((part) => {
            const length = (part.share / 100) * CIRCUMFERENCE;
            const visible = Math.max(length - gap, 0.6);
            const dash = `${visible} ${CIRCUMFERENCE - visible}`;
            const rotation = (offset / CIRCUMFERENCE) * 360 - 90;
            offset += length;

            return (
              <circle
                key={part.key}
                cx={SIZE / 2}
                cy={SIZE / 2}
                r={RADIUS}
                fill="none"
                strokeWidth={STROKE}
                strokeLinecap="butt"
                className={`mat-donut__arc mat-tone-${part.tone}${active === part ? ' is-active' : ''}${
                  active && active !== part ? ' is-dim' : ''
                }`}
                strokeDasharray={dash}
                transform={`rotate(${rotation} ${SIZE / 2} ${SIZE / 2})`}
                onMouseEnter={() => setHovered(part.key)}
                onMouseLeave={() => setHovered(null)}
              >
                <title>{`${part.label}: ${approx(part.share)}`}</title>
              </circle>
            );
          })}
        </svg>

        <div className="mat-donut__center" aria-hidden="true">
          {active ? (
            <>
              <strong>{approx(active.share)}</strong>
              <span>{active.label}</span>
              {active.grams > 0 && <em>{formatMass(active.grams)}</em>}
            </>
          ) : (
            <>
              <strong>{totalMass}</strong>
              <span>Gesamtmasse</span>
              <em>{parts.length} Gruppen</em>
            </>
          )}
        </div>
      </div>

      <ul className="mat-legend">
        {parts.map((part) => {
          const isActive = activeKey === part.key;
          return (
            <li key={part.key}>
              <button
                type="button"
                className={`mat-legend__item mat-tone-${part.tone}${isActive ? ' is-active' : ''}`}
                aria-pressed={selected === part.key}
                onMouseEnter={() => setHovered(part.key)}
                onMouseLeave={() => setHovered(null)}
                onFocus={() => setHovered(part.key)}
                onBlur={() => setHovered(null)}
                onClick={() => onSelect(selected === part.key ? null : part.key)}
              >
                <span className="mat-legend__dot" aria-hidden="true" />
                <span className="mat-legend__label">
                  {part.label}
                  {part.hazardous && <span className="mat-legend__flag">Sondermüll</span>}
                </span>
                <span className="mat-legend__value">{approx(part.share)}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
