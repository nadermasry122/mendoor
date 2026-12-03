/*
 * FAQ-Inhalte werden sowohl als sichtbare <details>-Liste als auch als
 * schema.org/FAQPage-JSON-LD ausgegeben. Eine Quelle, zwei Darstellungen.
 */
export const faq = [
  {
    q: 'Was ist mendooR?',
    a: '<p>mendooR ist eine browserbasierte Web-App, die Elektrogeräte anhand ihres Typenschilds erkennt und passende Reparatur-, Archiv- und Wiederverwendungsinformationen bündelt. Statt für jedes Gerät mehrere Suchmaschinen, Foren und PDF-Archive zu durchsuchen, führt ein Scan zu einer geordneten Ergebnisansicht.</p>'
  },
  {
    q: 'Brauche ich ein Konto oder eine Installation?',
    a: '<p>Nein. mendooR läuft im Browser und benötigt kein Nutzerkonto. Es gibt keinen App-Store-Download. Für den Scan brauchst du eine Kamera und die Berechtigung, sie im Browser freizugeben. Alternativ kannst du ein Gerät manuell eingeben.</p>'
  },
  {
    q: 'Wie erkennt mendooR mein Gerät?',
    a: '<p>Die App fotografiert das Typenschild, liest den Text und schlägt mögliche Modellbezeichnungen vor. Du bestätigst den passenden Vorschlag oder korrigierst ihn. Bei unscharfen oder ungewöhnlichen Etiketten bleibt der Mensch die letzte Instanz.</p>'
  },
  {
    q: 'Was passiert mit meinen Fotos und Daten?',
    a: '<p>Das aufgenommene Bild wird nur zur Erkennung des Geräts verarbeitet. Es wird kein Nutzerkonto angelegt. Für den KI-Assistenten werden sensible Kennungen vor der Anfrage entfernt; der Gesprächsverlauf bleibt in deinem Browser. Details stehen in der <a href="/datenschutz/">Datenschutz-Übersicht</a>.</p>'
  },
  {
    q: 'Ist die KI-Antwort immer richtig?',
    a: '<p>Nein. Der Reparaturassistent antwortet ausschließlich auf Basis der gefundenen Quellen und soll Lücken offen benennen. Antworten enthalten Schritte, Quellen und – wo verfügbar – Bilder. Trotzdem können Quellen veraltet, unvollständig oder für dein konkretes Gerät nicht passend sein. Prüfe sicherheitsrelevante Schritte immer selbst.</p>'
  },
  {
    q: 'Welche Geräte werden unterstützt?',
    a: '<p>Der Ansatz ist geräteoffen: Erkannt werden Modellcodes und Produktlinien auf Typenschildern, unabhängig von einer festen Markenliste. Die Menge verfügbarer Anleitungen und Ersatzteile hängt aber von den Quellen ab. Für sehr alte, exotische oder wenig dokumentierte Geräte kann die Trefferlage dünn sein.</p>'
  },
  {
    q: 'Kann ich mendooR am Desktop nutzen?',
    a: '<p>Ja, die App ist eine responsive Web-Anwendung. Der Scan ist für die Nutzung mit einer mobilen Kamera gedacht. Am Desktop kannst du Geräte manuell eingeben und die Ergebnisansicht, Anleitungen und Quellen nutzen.</p>'
  },
  {
    q: 'Ist mendooR kostenlos?',
    a: '<p>mendooR ist ein MVP im Rahmen einer Bachelorarbeit und hat derzeit kein Bezahlmodell. Externe Quellen wie iFixit, Internet Archive oder verlinkte Webseiten haben eigene Nutzungsbedingungen. Cloud-Dienste können im Betrieb Kosten verursachen; die App ist nicht als unbegrenzter Gratis-Dienst zugesichert.</p>'
  },
  {
    q: 'Ist mendooR eine Reparaturwerkstatt?',
    a: '<p>Nein. mendooR ist eine Recherche- und Orientierungshilfe. Die App führt keine Reparaturen durch, übernimmt keine Gewährleistung und ersetzt keine fachkundige Beratung. Bei Akkus, Netzspannung, Wasser oder beschädigten Bauteilen gilt: im Zweifel Fachpersonal einbeziehen.</p>'
  },
  {
    q: 'Wie melde ich einen Fehler oder ein Sicherheitsproblem?',
    a: '<p>Schreib eine E-Mail an <a href="mailto:{{EMAIL}}">{{EMAIL}}</a>. Sicherheitsrelevante Hinweise werden bevorzugt behandelt. Bitte veröffentliche keine personenbezogenen Daten oder Zugangsdaten in einem öffentlichen Issue.</p>'
  }
];
