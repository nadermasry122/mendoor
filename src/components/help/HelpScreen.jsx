import { useApp } from '../../context/AppContext.jsx';
import { ScreenHeader } from '../ui/ScreenHeader.jsx';
import { BottomNav } from '../ui/BottomNav.jsx';
import { Icon } from '../ui/Icon.jsx';

/*
 * Hilfe-Screen („Hilfe & FAQ“).
 *
 * Freiwillige, jederzeit erreichbare Erklärung statt Onboarding-Zwang:
 * Die Inhalte fassen ausschließlich die öffentlich dokumentierten
 * Funktionen und Datenquellen des Teststands zusammen (siehe
 * README_TESTING.md) — keine internen Schlüssel, Endpunkte oder
 * Betriebsdetails.
 *
 * Erreichbar über das „?“ in den Kopfzeilen, den Eintrag „Hilfe“ in der
 * Bottom-Nav bzw. Desktop-Sidebar und den Tipp auf der Startseite.
 */
const STEPS = [
  {
    icon: 'scan',
    title: 'Typenschild scannen',
    text: 'Richte die Kamera auf das Typenschild deines Geräts – meist auf der Rück- oder Unterseite. Alternativ gibst du Marke und Modell direkt ein.',
  },
  {
    icon: 'wrench',
    title: 'Ergebnis lesen',
    text: 'mendooR erkennt die Geräteklasse und zeigt dir, welche Materialien typischerweise verbaut sind – als Schätzung, nicht als Messung am Gerät.',
  },
  {
    icon: 'recycle',
    title: 'Reparieren oder abgeben',
    text: 'Du bekommst Reparaturanleitungen, technische Daten, alte Handbücher, Community-Tipps und Hinweise zur richtigen Entsorgung.',
  },
];

const FAQS = [
  {
    q: 'Wie scanne ich ein Gerät?',
    a: 'Öffne „Scannen“ und halte das Typenschild in den Rahmen (meist Rückseite oder Unterseite). Der erkannte Text wird ausgewertet und als Modellvorschlag angezeigt. Du kannst den Vorschlag antippen oder das Modell von Hand korrigieren. Ohne Kamera bzw. bei unlesbarem Etikett funktioniert die manuelle Eingabe genauso.',
  },
  {
    q: 'Was finde ich auf dem Ergebnis-Screen?',
    a: 'Oben stehen das erkannte Gerät und Schätzwerte zu Metallen, Elektronik und Gewicht. Darunter erreichst du Repairguides, Einzelheiten (technische Daten und Materialzusammensetzung), Web-Suche & Archiv, Community & Foren, „Gerät kaputt?“ für die Entsorgung sowie den Reparaturassistenten.',
  },
  {
    q: 'Woher kommen die Reparaturanleitungen?',
    a: 'Die Schritt-für-Schritt-Anleitungen stammen von iFixit. Ergänzend durchsucht „Web-Suche & Archiv“ alte Bedienungsanleitungen im Internet Archive sowie passende Fachartikel im Web. Community & Foren verlinkt kuratierte Suchanfragen auf Reddit.',
  },
  {
    q: 'Woher kommen die Angaben zu Materialien und Gewicht?',
    a: 'Die Werte sind Schätzungen für die Geräteklasse, keine Messung am gescannten Exemplar. Massenanteile stützen sich auf veröffentlichte Studien bzw. Branchenerhebungen; Modellmaße und -gewicht kommen aus Datenblättern oder Wikidata. Deshalb stehen „≈“ bei Anteilen und „ca.“ bei Gewichten ohne Herstellerangabe. Akku- und Displaymasse sind aus Datenblattwerten berechnet (Toleranz ±15 % bzw. ±20 %).',
  },
  {
    q: 'Was bedeuten die farbigen Punkte?',
    a: 'Grün: Der jeweilige Dienst ist erreichbar. Rot: nicht erreichbar. Gelb: Die Prüfung läuft gerade. Grau: noch nicht geprüft. Ein ausgefallener Bereich wird nur dort angezeigt – Anleitungen, manuelle Eingabe und die übrige App bleiben nutzbar.',
  },
  {
    q: 'Brauche ich ein Konto? Was passiert mit meinen Daten?',
    a: 'Nein, mendooR funktioniert ohne Anmeldung. Deine zuletzt gescannten Geräte und der Verlauf des Reparaturassistenten bleiben lokal in deinem Browser gespeichert. Es gibt keine serverseitige Speicherung deiner Eingaben.',
  },
  {
    q: 'Was, wenn mein Gerät nicht erkannt wird?',
    a: 'Richte die Kamera näher auf das Typenschild, achte auf gleichmäßiges Licht und vermeide Spiegelungen. Häufig hilft die Modellnummer direkt vom Etikett. Alternativ gibst du Marke und Modell im Scan-Dialog einfach manuell ein.',
  },
  {
    q: 'Wie entsorge ich ein Gerät richtig?',
    a: 'Unter „Gerät kaputt?“ findest du eine Karte mit Recyclinghöfen in deiner Nähe und die wichtigsten Schritte vor der Abgabe: Daten sichern, auf Werkseinstellungen zurücksetzen, Speicherkarten und SIM entfernen, Akkus nicht öffnen. mendooR berechnet bewusst keinen Durchschnittspreis, verlinkt aber Suchen zu Kleinanzeigen und eBay.',
  },
  {
    q: 'Wie funktioniert der Reparaturassistent?',
    a: 'Der Assistent beantwortet Fragen zu deinem Gerät und nennt zu jeder Antwort die Quellen (iFixit, Archiv, Web oder die in der App angezeigten Werte). Schritte enthalten nach Möglichkeit Bilder. Ist der Dienst gerade nicht erreichbar, bleiben Anleitungen, Archiv und Websuche trotzdem nutzbar.',
  },
  {
    q: 'Funktioniert mendooR auch ohne Internet?',
    a: 'Die manuelle Geräte-Eingabe und die App-Oberfläche funktionieren ohne externe Dienste. Kamera-Erkennung (OCR), Reparaturanleitungen, Archiv, Web-Suche und der Reparaturassistent benötigen dagegen eine Verbindung. Fällt etwas aus, zeigt nur der betroffene Bereich einen Hinweis.',
  },
];

export function HelpScreen() {
  const { navigate, goBack, showToast } = useApp();

  const handleNav = (target) => {
    if (target === 'home') navigate('home');
    else if (target === 'help') navigate('help');
    else showToast('Profil – coming soon');
  };

  return (
    <div className="screen help-screen">
      <ScreenHeader
        onBack={() => goBack('home')}
        title="Hilfe"
        subtitle="So funktioniert mendooR"
      />

      <div className="scroll">
        <div className="help-layout">
          <section className="help-intro">
            <span className="help-intro__icon" aria-hidden="true">
              <Icon name="help" size={26} weight="bold" />
            </span>
            <div>
              <h2>In drei Schritten zum Ergebnis</h2>
              <p>
                mendooR hilft dir herauszufinden, ob sich eine Reparatur lohnt, wie du das Gerät
                weiternutzen oder richtig entsorgen kannst.
              </p>
            </div>
          </section>

          <div className="help-steps">
            {STEPS.map((step, index) => (
              <article className="help-step" key={step.title}>
                <span className="help-step__num" aria-hidden="true">
                  {index + 1}
                </span>
                <span className="help-step__icon" aria-hidden="true">
                  <Icon name={step.icon} size={20} />
                </span>
                <div>
                  <h3>{step.title}</h3>
                  <p>{step.text}</p>
                </div>
              </article>
            ))}
          </div>

          <div className="help-privacy">
            <span aria-hidden="true">
              <Icon name="lock" size={18} />
            </span>
            <p>
              <strong>Kein Konto nötig:</strong> Deine Scans und der Verlauf des Reparaturassistenten
              bleiben auf diesem Gerät gespeichert.
            </p>
          </div>

          <section className="help-faq" aria-labelledby="help-faq-title">
            <h2 className="section-label" id="help-faq-title">
              Häufige Fragen
            </h2>
            <div className="help-faq__list">
              {FAQS.map((item) => (
                <details className="help-faq__item" key={item.q}>
                  <summary>{item.q}</summary>
                  <p>{item.a}</p>
                </details>
              ))}
            </div>
          </section>

          <button className="btn btn--primary btn--block help-cta" onClick={() => navigate('scanner')}>
            <Icon name="scan" size={18} weight="bold" />
            Gerät scannen
          </button>
        </div>
      </div>

      <BottomNav active="help" onNavigate={handleNav} onScan={() => navigate('scanner')} />
    </div>
  );
}
