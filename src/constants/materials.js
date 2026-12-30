/* ══════════════════════════════════════════════════════════════
   Material- und Rohstoffdaten (ADR D10)

   Warum eine kuratierte Tabelle und keine Live-API?
   ──────────────────────────────────────────────────────────────
   Es gibt keine öffentliche Schnittstelle, die die verbauten
   Materialien eines beliebigen Geräts liefert. Hersteller-
   Umweltberichte (z. B. Apples Product Environmental Reports)
   nennen recycelte Anteile, aber keine Massenbilanz; iFixit liefert
   Anleitungen, keine Werkstoffe. Belastbare Zahlen existieren nur
   als Studien (pro Geräteklasse) oder als Erhebung über
   Sammelgruppen. Deshalb:

     · jede Zeile trägt eine Quelle und eine Datenqualität,
     · Geräteklassen werden aus dem Gerätenamen erkannt,
     · Geräte ohne eigene Daten bekommen die Sammelgruppe und
       einen sichtbaren Hinweis — statt einer erfundenen Zahl.

   Quellen (alle nachprüfbar):
     Q-M1  Bruno, Sotera & Fiore (2022): Analysis of the influence
           of mobile phones' material composition on the economic
           profitability of their manual dismantling.
           J Environ Manage 309:114677.
           doi:10.1016/j.jenvman.2022.114677
           100 zerlegte Geräte; Makro-Bilanz Smartphones:
           Kunststoff 37 ± 8 %, Metalle 25 ± 11 %, Leiterplatten
           21 ± 8 %, sonstige Elektronik 17 ± 10 %.
     Q-M2  Szamałek & Galos (2016): Metals in Spent Mobile Phones.
           Gospodarka Surowcami Mineralnymi 32(4):45–58.
           doi:10.1515/gospo-2016-0037
           Zitiert die Öko-Institut-Werte (Buchert et al. 2012)
           je Smartphone: 305 mg Silber, 30 mg Gold, 11 mg Palladium,
           50 mg Neodym, 10 mg Praseodym.
     Q-M3  EAK GmbH / Umweltbundesamt Österreich (2025):
           Waste composition of WEEE … in Austria 2022.
           Zenodo, CC BY 4.0. doi:10.5281/zenodo.14718719
           Massenanteile je Sammelgruppe (Kühlgeräte, Bildschirme,
           Großgeräte, Kleingeräte, Gasentladungslampen).
     Q-M4  Cenci et al. (2024): Assessment of smartphones' components
           and materials for a recycling perspective.
           J Mater Cycles Waste Manag 26:1379–1393.
           doi:10.1007/s10163-024-01896-9
           30 Geräte, 50 Metalle: Kupfer, Aluminium, Gold, Palladium,
           Kobalt und Lithium tragen 73 % der Metallmasse und
           99 % des wirtschaftlichen Potenzials.
   ══════════════════════════════════════════════════════════════ */

/* ── Quellen ─────────────────────────────────────────────────── */
export const MATERIAL_SOURCES = {
  'bruno-2022': {
    label: 'Bruno, Sotera & Fiore 2022 – Material composition of mobile phones',
    short: 'J Environ Manage 309:114677',
    url: 'https://doi.org/10.1016/j.jenvman.2022.114677',
  },
  'szamalek-2016': {
    label: 'Szamałek & Galos 2016 – Metals in Spent Mobile Phones',
    short: 'Gospodarka Surowcami Mineralnymi 32(4)',
    url: 'https://doi.org/10.1515/gospo-2016-0037',
  },
  'eak-2022': {
    label: 'EAK / Umweltbundesamt Österreich 2022 – Abfallzusammensetzung (CC BY 4.0)',
    short: 'Zenodo, Erhebung 2022',
    url: 'https://doi.org/10.5281/zenodo.14718719',
  },
  'cenci-2024': {
    label: 'Cenci et al. 2024 – Smartphone components and materials',
    short: 'J Mater Cycles Waste Manag 26:1379',
    url: 'https://doi.org/10.1007/s10163-024-01896-9',
  },
};

/* ── Datenqualität: wird in der UI immer mit angezeigt ───────── */
export const MATERIAL_QUALITY = {
  measured: {
    label: 'Studiendaten',
    short: 'Studie',
    hint: 'Peer-reviewte Studie an zerlegten Geräten dieser Klasse.',
  },
  survey: {
    label: 'Branchenerhebung',
    short: 'Erhebung',
    hint: 'Durchschnitt einer Sammelgruppe aus Recyclingbetrieben.',
  },
  derived: {
    label: 'Übertrag',
    short: 'Übertrag',
    hint: 'Aus der Studienklasse übertragen – kein eigener Messwert.',
  },
};

/* ── Materialgruppen ─────────────────────────────────────────── */
export const MATERIAL_GROUPS = {
  steel: {
    label: 'Eisenmetalle',
    examples: 'Stahl, Edelstahl, Guss',
    recyclable: 'sehr gut',
    contains: ['Eisen', 'Stahl'],
  },
  nonFerrous: {
    label: 'Nichteisenmetalle',
    examples: 'Aluminium, Kupfer, Messing',
    recyclable: 'sehr gut',
    contains: ['Aluminium', 'Kupfer', 'Messing'],
  },
  plastic: {
    label: 'Kunststoffe',
    examples: 'PC/ABS, PP, PMMA',
    recyclable: 'eingeschränkt',
    contains: [],
  },
  glass: {
    label: 'Glas & Keramik',
    examples: 'Displayglas, Glasbauteile',
    recyclable: 'eingeschränkt',
    contains: ['Glas', 'Keramik'],
  },
  pcb: {
    label: 'Leiterplatten',
    examples: 'Platinen mit Edelmetallkontakten',
    recyclable: 'sehr gut',
    contains: ['Gold', 'Silber', 'Palladium', 'Kupfer', 'Zinn'],
  },
  electronics: {
    /* Wortlaut der Studienkategorie („sonstige Elektronikkomponenten“):
       Display, Kamera und Lautsprecher stecken hier mit drin. */
    label: 'Sonstige Elektronik',
    examples: 'Display, Kamera, Lautsprecher, Kompressor',
    recyclable: 'teilweise',
    contains: ['Kupfer', 'Seltene Erden', 'Tantal'],
  },
  battery: {
    label: 'Akkus & Batterien',
    examples: 'Lithium-Ionen, NiMH',
    recyclable: 'gut',
    hazardous: true,
    contains: ['Lithium', 'Kobalt', 'Nickel'],
  },
  insulation: {
    label: 'Dämmung & Reststoffe',
    examples: 'PUR-Schaum, Restfraktion',
    recyclable: 'gering',
    contains: [],
  },
  refrigerant: {
    label: 'Kältemittel & Öle',
    examples: 'Kältemittel, Kompressoröl',
    recyclable: 'nein',
    hazardous: true,
    contains: ['Kältemittel', 'Öl'],
  },
  mercury: {
    label: 'Quecksilberhaltiger Abfall',
    examples: 'Leuchtstoff, Amalgam',
    recyclable: 'nein',
    hazardous: true,
    contains: ['Quecksilber'],
  },
};

/*
 * Profile = Datenebene. `parts[].share` ist ein Massenanteil in Prozent.
 * `weight` ist ein typisches Gerätegewicht in Gramm (nur für die
 * Gramm-Spalte; die Prozente sind davon unabhängig).
 */
export const MATERIAL_PROFILES = {
  smartphone: {
    id: 'smartphone',
    label: 'Smartphone',
    icon: 'smartphone',
    kind: 'it',
    weight: 200,
    quality: 'measured',
    basis: '100 zerlegte Mobiltelefone, Makro-Bilanz (2022)',
    caveat:
      'Anzeige, Akku und Kamera stecken in den „sonstigen Elektronikkomponenten“ – die Studie trennt sie nicht auf.',
    /* `tolerance` = Streuung der Studie als Anteil (0,11 → ± 11 %).
       Die Anteile sind Mittelwerte über 100 Geräte, keine Messung am
       gescannten Exemplar. */
    parts: [
      { group: 'plastic', share: 37, tolerance: 0.08 },
      { group: 'nonFerrous', share: 25, tolerance: 0.11 },
      { group: 'pcb', share: 21, tolerance: 0.08 },
      { group: 'electronics', share: 17, tolerance: 0.1 },
    ],
    elements: [
      { symbol: 'Ag', label: 'Silber', mg: 305 },
      { symbol: 'Au', label: 'Gold', mg: 30 },
      { symbol: 'Pd', label: 'Palladium', mg: 11 },
      { symbol: 'Nd', label: 'Neodym', mg: 50 },
      { symbol: 'Pr', label: 'Praseodym', mg: 10 },
    ],
    elementNote: 'Mengen je Gerät laut Öko-Institut-Erhebung, zitiert in Szamałek & Galos 2016.',
    sources: ['bruno-2022', 'szamalek-2016', 'cenci-2024'],
  },

  tablet: {
    id: 'tablet',
    label: 'Tablet',
    icon: 'tablet',
    kind: 'it',
    weight: 480,
    quality: 'derived',
    derivedFrom: 'smartphone',
    basis: 'Übertrag der Smartphone-Studie (keine eigene Tablet-Studie)',
    caveat:
      'Tablets haben einen größeren Akku- und Displayanteil als Smartphones; die Anteile sind deshalb eine Näherung.',
  },

  laptop: {
    id: 'laptop',
    label: 'Notebook',
    icon: 'laptop',
    kind: 'it',
    weight: 1500,
    quality: 'survey',
    basis: 'Sammelgruppe Elektrokleingeräte & IT, Erhebung 2022',
    caveat:
      'Die Sammelgruppe enthält auch Drucker, Router und Kleingeräte. Business-Notebooks haben meist mehr Aluminium und weniger Stahl als dieser Durchschnitt.',
    parts: [
      { group: 'steel', share: 44 },
      { group: 'plastic', share: 30 },
      { group: 'insulation', share: 17 },
      { group: 'nonFerrous', share: 9 },
    ],
    sources: ['eak-2022'],
  },

  desktop: {
    id: 'desktop',
    label: 'Desktop-PC',
    icon: 'desktop',
    kind: 'it',
    weight: 8000,
    quality: 'derived',
    derivedFrom: 'laptop',
    basis: 'Übertrag der Notebook-Erhebung (keine eigene Desktop-Erhebung)',
    caveat:
      'Desktop-PCs bestehen meist aus mehr Stahl und weniger Akku als Notebooks; die Anteile sind eine Näherung.',
  },

  console: {
    id: 'console',
    label: 'Spielkonsole',
    icon: 'gameController',
    kind: 'it',
    weight: 3500,
    quality: 'derived',
    derivedFrom: 'small',
    basis: 'Übertrag der Sammelgruppe Elektrokleingeräte & IT',
    caveat:
      'Konsolen unterscheiden sich stark in Größe und Aufbau; die Anteile sind eine Näherung.',
  },

  wearable: {
    id: 'wearable',
    label: 'Wearable',
    icon: 'watch',
    kind: 'it',
    weight: 50,
    quality: 'derived',
    derivedFrom: 'smartphone',
    basis: 'Übertrag der Smartphone-Studie (keine eigene Wearable-Studie)',
    caveat:
      'Wearables sind deutlich kleiner als Smartphones; die Anteile sind eine Näherung.',
  },

  screen: {
    id: 'screen',
    label: 'Bildschirm / Fernseher',
    icon: 'monitor',
    kind: 'screens',
    weight: 3500,
    quality: 'survey',
    basis: 'Sammelgruppe Flachbildschirme, Erhebung 2022',
    caveat: 'Das Display selbst zählt in der Erhebung zur Restfraktion und wird nicht separat ausgewiesen.',
    parts: [
      { group: 'plastic', share: 35 },
      { group: 'steel', share: 30 },
      { group: 'insulation', share: 20 },
      { group: 'nonFerrous', share: 15 },
    ],
    sources: ['eak-2022'],
  },

  kitchen: {
    id: 'kitchen',
    label: 'Küchengerät',
    icon: 'cookingPot',
    kind: 'small',
    weight: 1500,
    quality: 'derived',
    derivedFrom: 'small',
    basis: 'Übertrag der Sammelgruppe Elektrokleingeräte & IT',
    caveat:
      'Küchengeräte reichen von der Kaffeemaschine bis zum Backofen; die Anteile sind eine Näherung.',
  },

  cooking: {
    id: 'cooking',
    label: 'Herd / Backofen',
    icon: 'oven',
    kind: 'large',
    quality: 'derived',
    derivedFrom: 'large',
    basis: 'Übertrag der Sammelgruppe Elektrogroßgeräte',
    caveat:
      'Herd und Backofen sind stark metall- und glaslastig; die Erhebung trennt sie nicht separat aus.',
  },

  audio: {
    id: 'audio',
    label: 'Audio-Gerät',
    icon: 'headphones',
    kind: 'small',
    weight: 300,
    quality: 'derived',
    derivedFrom: 'small',
    basis: 'Übertrag der Sammelgruppe Elektrokleingeräte & IT',
    caveat:
      'Kopfhörer und Lautsprecher unterscheiden sich im Aufbau; die Anteile sind eine Näherung.',
  },

  camera: {
    id: 'camera',
    label: 'Kamera',
    icon: 'camera',
    kind: 'small',
    weight: 600,
    quality: 'derived',
    derivedFrom: 'small',
    basis: 'Übertrag der Sammelgruppe Elektrokleingeräte & IT',
    caveat:
      'Kameras und Objektive bestehen überwiegend aus Kunststoff, Glas und Elektronik; die Anteile sind eine Näherung.',
  },

  printer: {
    id: 'printer',
    label: 'Drucker',
    icon: 'printer',
    kind: 'small',
    weight: 8000,
    quality: 'derived',
    derivedFrom: 'small',
    basis: 'Übertrag der Sammelgruppe Elektrokleingeräte & IT',
    caveat:
      'Drucker enthalten je nach Bauart viel Kunststoff und Mechanik; die Anteile sind eine Näherung.',
  },

  network: {
    id: 'network',
    label: 'Netzwerkgerät',
    icon: 'router',
    kind: 'small',
    weight: 500,
    quality: 'derived',
    derivedFrom: 'small',
    basis: 'Übertrag der Sammelgruppe Elektrokleingeräte & IT',
    caveat:
      'Router und Modems sind sehr klein und elektroniklastig; die Anteile sind eine Näherung.',
  },

  drone: {
    id: 'drone',
    label: 'Drohne',
    icon: 'drone',
    kind: 'small',
    weight: 800,
    quality: 'derived',
    derivedFrom: 'small',
    basis: 'Übertrag der Sammelgruppe Elektrokleingeräte & IT',
    caveat:
      'Drohnen bestehen aus Kunststoff, Motoren, Akku und Elektronik; die Anteile sind eine Näherung.',
  },

  smarthome: {
    id: 'smarthome',
    label: 'Smart-Home-Gerät',
    icon: 'home',
    kind: 'small',
    weight: 200,
    quality: 'derived',
    derivedFrom: 'small',
    basis: 'Übertrag der Sammelgruppe Elektrokleingeräte & IT',
    caveat:
      'Smart-Home-Geräte sind sehr unterschiedlich; die Anteile sind eine Näherung.',
  },

  vehicle: {
    id: 'vehicle',
    label: 'Fahrzeug',
    icon: 'car',
    kind: 'large',
    quality: 'derived',
    derivedFrom: 'large',
    basis: 'Übertrag der Sammelgruppe Elektrogroßgeräte',
    caveat:
      'Für Fahrzeuge liegt keine eigene Recycling-Studie vor; die Werte sind eine grobe Näherung an Elektrogroßgeräte.',
  },

  cooling: {
    id: 'cooling',
    label: 'Kühl- / Gefriergerät',
    icon: 'snowflake',
    kind: 'cooling',
    weight: 60000,
    quality: 'survey',
    basis: 'Sammelgruppe Kühlgeräte, Erhebung 2022',
    caveat:
      'Kältekreis und Dämmung sind getrennt erfasst: Beides muss vor dem Schreddern entnommen werden.',
    parts: [
      { group: 'steel', share: 37 },
      { group: 'electronics', share: 20 },
      { group: 'plastic', share: 18 },
      { group: 'insulation', share: 16 },
      { group: 'nonFerrous', share: 4 },
      { group: 'refrigerant', share: 5 },
    ],
    sources: ['eak-2022'],
  },

  large: {
    id: 'large',
    label: 'Großgerät',
    icon: 'plug',
    kind: 'large',
    weight: 50000,
    quality: 'survey',
    basis: 'Sammelgruppe Elektrogroßgeräte, Erhebung 2022',
    caveat: 'Waschmaschinen, Herde und Heizgeräte unterscheiden sich im Detail, dominieren aber alle mit Stahl.',
    parts: [
      { group: 'steel', share: 55 },
      { group: 'nonFerrous', share: 16 },
      { group: 'plastic', share: 16 },
      { group: 'insulation', share: 13 },
    ],
    sources: ['eak-2022'],
  },

  small: {
    id: 'small',
    label: 'Kleingerät',
    icon: 'wrench',
    kind: 'small',
    weight: 1200,
    quality: 'survey',
    basis: 'Sammelgruppe Elektrokleingeräte & IT, Erhebung 2022',
    caveat: 'Die Bandbreite ist groß: Ein Toaster wiegt 1 kg, ein Staubsauger 6 kg.',
    parts: [
      { group: 'steel', share: 44 },
      { group: 'plastic', share: 30 },
      { group: 'insulation', share: 17 },
      { group: 'nonFerrous', share: 9 },
    ],
    sources: ['eak-2022'],
  },

  lamp: {
    id: 'lamp',
    label: 'Leuchtmittel',
    icon: 'lightbulb',
    kind: 'lamps',
    weight: 150,
    quality: 'survey',
    basis: 'Sammelgruppe Gasentladungslampen, Erhebung 2022',
    caveat:
      'Die Erhebung erfasst Gasentladungslampen (Leuchtstoff, Energiesparlampe). LED-Leuchtmittel enthalten kein Quecksilber und bestehen überwiegend aus Kunststoff, Aluminium und Elektronik.',
    parts: [
      { group: 'glass', share: 90 },
      { group: 'mercury', share: 6 },
      { group: 'nonFerrous', share: 4 },
    ],
    sources: ['eak-2022'],
  },

  generic: {
    id: 'generic',
    label: 'Elektrogerät (Näherung)',
    icon: 'recycle',
    kind: 'small',
    weight: 1200,
    quality: 'survey',
    basis: 'Geräteklasse nicht erkannt – Durchschnitt Elektrokleingeräte, Erhebung 2022',
    caveat:
      'Für dieses Gerät liegt keine passende Geräteklasse vor. Die Werte sind ein Durchschnitt über sehr verschiedene Kleingeräte.',
    parts: [
      { group: 'steel', share: 44 },
      { group: 'plastic', share: 30 },
      { group: 'insulation', share: 17 },
      { group: 'nonFerrous', share: 9 },
    ],
    sources: ['eak-2022'],
  },
};

/*
 * Gerätename → Profil. Reihenfolge ist wichtig: „LED-TV“ muss als
 * Bildschirm erkannt werden, nicht als Lampe.
 */
export const PROFILE_MATCHERS = [
  [/\b(ipad|tablet|galaxy\s?tab|surface\s?(go|pro)|matepad|tab\s?[asp]\d|kindle|e-reader|ereader)\b/i, 'tablet'],
  [
    /\b(macbook|thinkpad|ideapad|yoga|latitude|inspiron|xps|vostro|precision|elitebook|probook|spectre|envy|pavilion|omen|zenbook|vivobook|aspire|nitro|predator|swift|vaio|chromebook|notebook|laptops?|surface\s?laptop)\b/i,
    'laptop',
  ],
  [
    /\b(desktop|desktop-pc|desktop\s?pc|workstation|all-in-one|aio-pc|imac|pc-tower|computer|rechner)\b/i,
    'desktop',
  ],
  [
    /\b(iphone|smartphone|handy|mobiltelefon|mobile\s?phone|cell\s?phone|mobile\s?telephone|galaxy\s?[sanm]\d+|pixel\s?\d+|oneplus|xiaomi|redmi|poco|fairphone|xperia|moto\s?[gez]|nokia\s?\d+|honor\s?\d+|realme|oppo|vivo)\b/i,
    'smartphone',
  ],
  [
    /\b(playstation|ps\s?[1-5]|xbox|nintendo|game\s?boy|steam\s?deck|spielkonsolen?|konsolen?|consoles?|handheld)\b/i,
    'console',
  ],
  [
    /\b(smartwatch|smart\s?watch|apple\s?watch|galaxy\s?watch|fitnessuhr|fitbit|garmin|wearable|armbanduhr)\b/i,
    'wearable',
  ],
  [
    /\b(monitor|bildschirm|fernseher|bravia|flachbildschirm|\btv\b|television|display|screen|beamer|projektor|projector)\b/i,
    'screen',
  ],
  [
    /\b(kühlschrank|kuehlschrank|gefrierschrank|gefriertruhe|kühlgerät|kuehlgeraet|klimaanlage|klimagerät|wärmepumpe|waermepumpe)\b/i,
    'cooling',
  ],
  [
    /\b(küchengerät|kuechengeraet|küchenmaschine|kuechenmaschine|thermomix|kaffeemaschine|kaffeeautomat|espressomaschine|wasserkocher|toaster|mixer|pürierstab|puerierstab|küchenwaage|kuechenwaage|kitchen\s?(appliance|equipment|machine))\b/i,
    'kitchen',
  ],
  [
    /\b(backofen|herd|kochfeld|mikrowelle|microwave|oven|stove|cooktop|dunstabzug|kochplatte)\b/i,
    'cooking',
  ],
  [
    /\b(waschmaschine|trockner|wäschetrockner|waeschetrockner|spülmaschine|spuelmaschine|geschirrspüler|geschirrspueler|großgerät|grossgeraet|kühlkombination)\b/i,
    'large',
  ],
  [/\b(lampe|leuchte|leuchtmittel|glühbirne|gluehbirne|birne|halogen|leuchtstoffröhre|leuchtstoffroehre|energiesparlampe)\b/i, 'lamp'],
  [
    /\b(kopfhörer|kopfhoerer|headphones?|airpods?|earbuds?|wh-?\d{3,4}[a-z0-9]*|lautsprecher|speaker|loudspeaker|soundbar|sound\s?system|hifi|sonos|jbl|bose|sennheiser|beats)\b/i,
    'audio',
  ],
  [/\b(kameras?|kameraobjektiv|cameras?|camcorder|gopro|actioncam|webcam|objektiv|lens)\b/i, 'camera'],
  [/\b(drucker|printer|druckerpatrone|scanner|kopierer|multifunktionsgerät)\b/i, 'printer'],
  [/\b(router|fritzbox|modem|access\s?point|repeater|netzwerkgerät|netzwerkgeraet|network\s?device|switch)\b/i, 'network'],
  [/\b(drohne|drone|quadrocopter|quadcopter|dji)\b/i, 'drone'],
  [
    /\b(fahrzeug|fahrzeuge|fahrzeugen|auto|automobile|car|electric\s?car|elektroauto|tesla|e-scooter|escooter|scooter|e-bike|ebike|fahrrad|bicycle|bike|motorrad|motorcycle|roller|bus|truck|lkw|transporter|traktor|tractor|boot|boat|zug|train)\b/i,
    'vehicle',
  ],
  [
    /\b(smart\s?home|smarthome|alexa|echo\s?dot|google\s?nest|nest\s?thermostat|thermostat|hue\s?bridge|homematic|tuya|schaltbare\s?steckdose)\b/i,
    'smarthome',
  ],
  [
    /\b(fön|foen|haartrockner|rasierer|bügeleisen|buegeleisen|staubsauger|ventilator|fan|luftreiniger|luftbefeuchter|nähmaschine|naehmaschine)\b/i,
    'small',
  ],
];

/* Typische Gerätegewichte (Herstellerangaben, auf Gramm gerundet). Nur
   nötig, wo das Profilgewicht deutlich daneben liegt; sonst gilt
   `profile.weight`. Das Profilgewicht ist ein Klassendurchschnitt und
   wird in der UI als „ca.“ gekennzeichnet, solange hier kein Treffer
   steht (siehe resolveMaterialProfile → weightIsExact). */
export const WEIGHT_OVERRIDES = [
  [/\biphone\s?14\s?pro\s?max\b/i, 240],
  [/\biphone\s?14\s?pro\b/i, 206],
  [/\biphone\s?1[34]\b/i, 172],
  [/\biphone\s?15\b/i, 171],
  [/\bgalaxy\s?s6\b/i, 138],
  [/\bgalaxy\s?s7\b/i, 152],
  [/\bgalaxy\s?s8\b/i, 155],
  [/\bgalaxy\s?s9\b/i, 163],
  [/\bgalaxy\s?s10\b/i, 157],
  [/\bgalaxy\s?s2[0-4]\b/i, 170],
  [/\bmacbook\s?air\b/i, 1240],
  [/\bmacbook\s?pro\s?14\b/i, 1600],
  [/\bthinkpad\s?t14\b/i, 1470],
  [/\blatitude\s?5420\b/i, 1520],
];
