import { formatMass, formatShare } from '../../lib/materials.js';

/*
 * Kennzahlen-Reihe auf dem Ergebnis-Screen.
 *
 * Frühere Platzhalter („87 % reparierbar“, „0,3 g Gold“) waren erfunden.
 * Jetzt stehen hier nur Werte, die aus dem Materialprofil des Geräts
 * folgen — Metallanteil, Elektronikanteil und das Gewicht, auf dem die
 * Gramm-Angaben der Detailseite beruhen.
 */
export function ScoreRow({ profile }) {
  const scores = profile
    ? [
        { value: formatShare(profile.metalsShare), label: 'Metalle', alt: false },
        {
          value: formatShare(profile.electronicsShare),
          label: 'Elektronik',
          alt: true,
        },
        { value: formatMass(profile.weightG), label: 'Gewicht', alt: true },
      ]
    : [];

  if (scores.length === 0) return null;

  return (
    <div className="score-row">
      {scores.map((s) => (
        <div key={s.label} className={`score-pill ${s.alt ? 'score-pill--alt' : ''}`}>
          <div className="score-pill__val">{s.value}</div>
          <div className="score-pill__lbl">{s.label}</div>
        </div>
      ))}
    </div>
  );
}
