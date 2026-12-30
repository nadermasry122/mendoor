import { formatMass, formatShare } from '../../lib/materials.js';

/*
 * Kennzahlen-Reihe auf dem Ergebnis-Screen.
 *
 * Frühere Platzhalter („87 % reparierbar“, „0,3 g Gold“) waren erfunden.
 * Jetzt stehen hier nur Werte, die aus dem Materialprofil des Geräts
 * folgen — Metallanteil, Elektronikanteil und das Gewicht, auf dem die
 * Gramm-Angaben der Detailseite beruhen.
 *
 * Zwei Ehrlichkeits-Regeln:
 *   · Anteile sind Mittelwerte einer Studie oder Erhebung über die
 *     Geräteklasse, keine Messung am gescannten Gerät → „≈“.
 *   · Ein Gewicht ohne Herstellerangabe/Datenblatt ist nur der
 *     Klassendurchschnitt → „ca.“.
 *
 * „Elektronik & Platinen“ fasst Leiterplatten (21 %) und sonstige
 * Elektronik (17 %) zusammen. Die Detailseite trennt beide Gruppen —
 * deshalb heißt die Studienkategorie dort „Sonstige Elektronik“.
 */
export function ScoreRow({ profile }) {
  if (!profile) return null;

  const scores = [
    { value: `≈ ${formatShare(profile.metalsShare)}`, label: 'Metalle', alt: false },
    {
      value: `≈ ${formatShare(profile.electronicsShare)}`,
      label: 'Elektronik & Platinen',
      alt: true,
    },
    {
      value: profile.weightIsExact
        ? formatMass(profile.weightG)
        : `ca. ${formatMass(profile.weightG)}`,
      label: profile.weightIsExact ? 'Gewicht' : 'Gewicht (typisch)',
      alt: true,
    },
  ];

  return (
    <div className="score-block">
      <div className="score-row">
        {scores.map((score) => (
          <div key={score.label} className={`score-pill ${score.alt ? 'score-pill--alt' : ''}`}>
            <div className="score-pill__val">{score.value}</div>
            <div className="score-pill__lbl">{score.label}</div>
          </div>
        ))}
      </div>
      <p className="score-note">
        Schätzwerte für die Geräteklasse {profile.label} ({profile.qualityLabel}) – keine Messung
        am Gerät.
      </p>
    </div>
  );
}
