/* ══════════════════════════════════════════════════════════════
   TypePlateClassifier — Domänenklasse der Typenschild-Erkennung
   ──────────────────────────────────────────────────────────────
   Reine Fachlogik ohne React und ohne Netzwerkzugriff: Cloud Vision
   liefert jeden erkannten Text (inklusive Verpackungsprosa und
   Marketing). Diese Klasse behält nur, was nach Typenschild aussieht,
   und übersetzt ein OCR-Ergebnis in `{ raw, candidates }`.

   Die Regeln (Prosa-Filter, Bewertung, drei Extraktionsregeln)
   stammen unverändert aus test/app.js (ADR B2/B3/B4/B5).
   ══════════════════════════════════════════════════════════════ */

/**
 * Klassifiziert OCR-Text und extrahiert Modell-Kandidaten.
 * Alle Muster und Wortlisten sind privat; nach außen gibt es nur
 * vier Methoden.
 */
export class TypePlateClassifier {
  /** Häufige Funktionswörter — eine Zeile voll davon ist Prosa. @private */
  static #STOPWORDS = new Set([
    // Englisch
    'the', 'a', 'an', 'and', 'or', 'of', 'to', 'in', 'on', 'for', 'with', 'from', 'by', 'at', 'as',
    'is', 'are', 'was', 'were', 'be', 'been', 'this', 'that', 'these', 'those', 'it', 'its', 'you',
    'your', 'we', 'our', 'they', 'their', 'can', 'will', 'may', 'should', 'must', 'not', 'no',
    'all', 'any', 'more', 'than', 'when', 'if', 'how', 'what', 'which', 'please', 'use', 'using',
    // Deutsch
    'der', 'die', 'das', 'den', 'dem', 'des', 'ein', 'eine', 'einen', 'einem', 'einer', 'und', 'oder',
    'von', 'zu', 'im', 'in', 'auf', 'für', 'mit', 'aus', 'bei', 'nach', 'über', 'unter', 'ist', 'sind',
    'war', 'waren', 'wird', 'werden', 'kann', 'können', 'soll', 'sollen', 'muss', 'müssen', 'nicht',
    'alle', 'mehr', 'als', 'wenn', 'wie', 'was', 'welche', 'bitte', 'sie', 'ihr', 'ihre', 'diese', 'dieser',
  ]);

  /** Labels, die stark auf ein Typenschild hindeuten. @private */
  static #PLATE_LABELS = /\b(model|modell|type|typ|p\/?n|part\s*(no|number)|s\/?n|serial|seriennummer|art\.?-?nr|ref|imei|fcc\s*id|ic\s*:|mtm|sku|ean|upc)\b/i;

  /** Elektrische / regulatorische Kennzeichnungen typischer Typenschilder. @private */
  static #PLATE_SPECS = /\b(\d+([.,]\d+)?\s*(v|va|w|kw|a|ma|mah|wh|hz|khz|ghz|db|kg|g|ml|l)\b|~|⎓|dc|ac|rohs|weee|ce\b|ul\b|class\s*[ivx]+)\b/i;

  /** Bekannte Marken zur Priorisierung menschenlesbarer Namen. @private */
  static #KNOWN_BRANDS = [
    'apple', 'iphone', 'ipad', 'macbook', 'imac', 'samsung', 'galaxy', 'sony', 'lg',
    'philips', 'bosch', 'siemens', 'miele', 'aeg', 'panasonic', 'toshiba', 'sharp', 'hp', 'dell', 'lenovo',
    'thinkpad', 'asus', 'acer', 'msi', 'huawei', 'xiaomi', 'redmi', 'poco', 'oneplus', 'oppo', 'vivo', 'realme',
    'honor', 'motorola', 'nokia', 'google', 'pixel', 'microsoft', 'surface', 'xbox', 'playstation', 'nintendo',
    'canon', 'nikon', 'fujifilm', 'gopro', 'bose', 'jbl', 'sennheiser', 'logitech', 'razer', 'anker', 'fairphone',
    'kindle', 'amazon', 'dyson', 'braun', 'krups', 'delonghi', 'tefal', 'severin', 'medion', 'grundig', 'beko',
    'latitude', 'xps', 'inspiron', 'precision', 'vostro', 'elitebook', 'pavilion', 'envy', 'spectre', 'omen',
    'ideapad', 'legion', 'yoga', 'zenbook', 'vivobook', 'rog', 'tuf', 'predator', 'aspire', 'nitro', 'swift',
    'vaio', 'satellite', 'portege', 'probook', 'chromebook',
    'fujitsu', 'fellowes', 'gbc', 'ubiquiti', 'cisco', 'synology', 'apc', 'yealink', 'netgear', 'jabra',
    'gigaset', 'garmin', 'makita', 'metabo', 'festool', 'dewalt', 'mirka', 'steinel', 'weller', 'milwaukee',
    'fein', 'einhell', 'wacker', 'atika', 'hilti', 'kaeser', 'honda', 'stihl', 'husqvarna', 'gardena',
    'jura', 'wmf', 'liebherr', 'bartscher', 'rational', 'caso', 'brita', 'kaercher', 'kärcher', 'kraenzle',
    'kränzle', 'trotec', 'epson', 'behringer', 'cameo', 'manfrotto', 'fluke', 'benning', 'flir', 'leica',
    'rigol', 'kern', 'zeiss', 'testo', 'elcometer', 'jungheinrich', 'zebra', 'zoll', 'omron', 'draeger',
    'dräger', 'dji', 'brother', "de'longhi", 'solo',
  ];

  /** Einheitenähnliche Token, die keine Modellbezeichnung sind. @private */
  static #UNIT_LIKE = /^(?:(?:dc|ac)[\s-]?)?\d+(?:[.,]\d+)?[-\/]?\d*(?:v|va|w|kw|a|ma|mah|wh|hz|khz|ghz|db|kg|g|ml|l)(?:dc|ac)?$/i;

  /** Mehrfache elektrische Angaben wie „5V-1500mA“, „DC5V-800mA“ oder „19V 3.34A“. @private */
  static #UNIT_SEQUENCE = /^(?:(?:dc|ac)[\s-]?)?(?:\d+(?:[.,]\d+)?\s*(?:v|va|w|kw|a|ma|mah|wh|hz|khz|ghz|db|kg|g|ml|l)(?:dc|ac)?)(?:\s*[-–—\/~⎓]\s*\d+(?:[.,]\d+)?\s*(?:v|va|w|kw|a|ma|mah|wh|hz|khz|ghz|db|kg|g|ml|l)(?:dc|ac)?)*$/i;

  /** Ein zusammenhängender Modellcode wie G502, T14 oder DS923+. @private */
  static #MODEL_TOKEN = /^[A-Za-z0-9][A-Za-z0-9+\-./:_]{2,29}$/;

  /** Namenszusatz hinter einem Modellcode, z. B. HERO in „G502 HERO“. @private */
  static #SUFFIX_TOKEN = /^[A-Za-z][A-Za-z+\-]{1,15}$/;

  /** Vollständig aus Großbuchstaben, Ziffern und Code-Trennzeichen. @private */
  static #CODE_LINE = /^[A-Z0-9][A-Z0-9+\-./:_]*(?:\s+[A-Z0-9][A-Z0-9+\-./:_]*){0,7}$/;

  /** Regel R1: explizites Label gefolgt von einem Identifier. @private */
  static #LABELED = /\b(?:model|modell|typ|type|p\/?n|part\s*(?:no|number)|mtm)\b\.?\s*[:#]?\s*([A-Za-z0-9][A-Za-z0-9\-\/]{2,24})/i;

  /** Regel R3: menschenlesbares Muster „Wort + Zahl“ mit Modellzusätzen. @private */
  static #WORD_NUMBER = /\b([A-Z][A-Za-z0-9+'.-]{2,20}(?:\s+[A-Z][A-Za-z+\-]{1,15}){0,2}\s+[A-Z]{0,3}\d{1,5}(?:[.,]\d{1,3})?[A-Z]{0,3}(?:-[A-Z0-9]{1,5})?\+?(?:\s+[A-Z][A-Za-z0-9+]{0,15}){0,2})\b/;

  /** Regulatorische/technische Zeilen, deren Werte keine Modellnamen sind. @private */
  static #REGULATORY_MARKERS = /\b(?:fcc\s*id|ic\s*:|nom\b|anatel|conatel|cmiit|msip|rrm\b|imda\b|vcci\b|eac\b|kc\b|rohs\b|weee\b|made\s+in|fabricado\s+en|hecho\s+en|assembled\s+in|designed\s+in|input\b|output\b|rating\b|voltage\b|current\b|frequency\b|serial\s*(?:no|number)?|s\/n\b|imei\b|meid\b|mac\s*(?:address|id)?)\b/i;

  /** Wörter, die nie als Namenszusatz eines Modellcodes taugen. @private */
  static #NOISE_WORDS = new Set([
    'fcc', 'id', 'ic', 'nom', 'anatel', 'conatel', 'cmiit', 'msip', 'rrm', 'imda', 'vcci', 'eac',
    'kc', 'ce', 'ul', 'rohs', 'weee', 'made', 'china', 'fabricado', 'hecho', 'assembled', 'designed',
    'input', 'output', 'rating', 'voltage', 'current', 'frequency', 'power', 'battery', 'serial', 'dc', 'ac',
    'imei', 'meid', 'mac', 'sku', 'ean', 'upc', 'model', 'modell', 'typ', 'type', 'p/n', 's/n',
    'part', 'no', 'number', 'ref',
  ]);

  /**
   * Übersetzt ein OCR-Ergebnis in eine interpretierte Struktur.
   *
   * @param {{ words?: Array<{ text: string, confidence: number }>, text?: string }} ocrResult
   *   Antwort des Vision-Dienstes.
   * @returns {{ raw: string | null, candidates: string[] }}
   *   `raw === null` → Rauschen verworfen, `raw === ''` → nichts Verwertbares,
   *   sonst gefilterter Text. `candidates` → bis zu 6 Vorschläge.
   */
  interpret(ocrResult = {}) {
    const words = Array.isArray(ocrResult.words) ? ocrResult.words : [];
    const text = ocrResult.text || '';

    if (!this.isRealText(words)) {
      return { raw: null, candidates: [] };
    }

    const plateText = this.filterToTypePlate(text);
    const candidates = plateText ? this.#extractCandidatesFromPlate(plateText) : [];

    if (!plateText && candidates.length === 0) {
      return { raw: '', candidates: [] };
    }

    return { raw: plateText || text, candidates };
  }

  /**
   * Prüft, ob eine Wortliste nach echtem Label aussieht (kein Rauschen).
   *
   * @param {Array<{ text: string, confidence: number }> | undefined} words Erkannte Wörter.
   * @returns {boolean} `true`, wenn mindestens zwei sichere Wörter vorliegen.
   */
  isRealText(words) {
    if (!words || words.length === 0) return false;

    const confidentWords = words.filter((w) => w.confidence >= 70 && w.text.trim().length >= 2);
    if (confidentWords.length < 2) return false;

    const avgConf = words.reduce((sum, w) => sum + w.confidence, 0) / words.length;
    if (avgConf < 60) return false;

    const hasRealWord = words.some((w) => w.confidence >= 65 && /[A-Za-z0-9]{2,}/.test(w.text));
    if (!hasRealWord) return false;

    const allText = words.map((w) => w.text).join('');
    // Absicherung gegen eine Division durch null.
    if (allText.length === 0) return false;

    const symbolCount = (allText.match(/[|=\-.~^_]/g) || []).length;
    return symbolCount / allText.length <= 0.3;
  }

  /**
   * Reduziert rohen OCR-Text auf plausible Typenschild-Zeilen (max. 12).
   *
   * @param {string} text Roher OCR-Volltext.
   * @returns {string} Gefilterter, zeilengetrennter Text.
   */
  filterToTypePlate(text) {
    if (!text) return '';

    const lines = text
      .split(/\n+/)
      .map((line) => line.replace(/\s+/g, ' ').trim())
      .filter(Boolean);

    return lines
      .filter((line) => !this.#isProseLine(line))
      .map((line) => ({ line, score: this.#typePlateScore(line) }))
      .filter((entry) => entry.score >= 2)
      .sort((a, b) => b.score - a.score)
      .slice(0, 12)
      .map((entry) => entry.line)
      .join('\n');
  }

  /**
   * Extrahiert bis zu sechs priorisierte Modell-Kandidaten.
   * Bewusst Recall vor Precision — die Bestätigung macht der Nutzer.
   *
   * @param {string} text Roher OCR-Volltext.
   * @returns {string[]} Sortierte, deduplizierte Kandidaten.
   */
  extractCandidates(text) {
    if (!text) return [];
    const plateText = this.filterToTypePlate(text);
    return plateText ? this.#extractCandidatesFromPlate(plateText) : [];
  }

  /**
   * Wendet die drei strukturellen Regeln (ADR B3) auf den gefilterten
   * Text an: R1 explizites Label, R2 identifier-förmiges Token,
   * R3 „Wort + Zahl“.
   * @private
   * @param {string} plateText Bereits gefilterter Typenschild-Text.
   * @returns {string[]} Sortierte Kandidatenliste.
   */
  #extractCandidatesFromPlate(plateText) {
    const lines = plateText
      .split(/\n+/)
      .map((line) => line.trim())
      .filter(Boolean);

    const scored = [];
    for (const line of lines) {
      this.#collectFromLine(line, scored);
    }

    const deduplicated = new Map();
    for (const { text, score } of scored) {
      const key = text.toLowerCase();
      const existing = deduplicated.get(key);
      if (!existing || existing.score < score) {
        deduplicated.set(key, { text, score });
      }
    }

    return Array.from(deduplicated.values())
      .sort((a, b) => b.score - a.score)
      .map((entry) => entry.text)
      .slice(0, 6);
  }

  /**
   * Wendet die Extraktionsregeln auf eine einzelne Zeile an.
   * @private
   * @param {string} line Eine bereinigte Typenschild-Zeile.
   * @param {Array<{ text: string, score: number }>} scored Sammelbehälter.
   */
  #collectFromLine(line, scored) {
    // RULE 1: explizites Label — stärkstes Signal, unabhängig von
    // Marke/Format. Wird auch auf regulatorischen Zeilen geprüft.
    const labelMatch = line.match(TypePlateClassifier.#LABELED);
    if (labelMatch?.[1]) {
      this.#pushCandidate(scored, labelMatch[1], 8, { labeled: true });
    }

    // Regulatorik-Zeilen enthalten Zertifizierungs-/Normdaten statt
    // Modellbezeichnungen (z. B. FCC ID, IC, ANATEL, CONATEL, NOM).
    if (TypePlateClassifier.#REGULATORY_MARKERS.test(line)) return;

    const tokens = line.match(/[A-Za-z0-9][A-Za-z0-9\-\/+._:]{2,29}/g) || [];

    // RULE 2: identifier-förmige Token (Buchstabe + Ziffer, keine Einheit)
    for (const token of tokens) {
      if (this.#isModelToken(token)) this.#pushCandidate(scored, token, 4);
    }

    // RULE 2b: Modellcode + Bezeichnung, z. B. „G502 HERO“
    for (let index = 0; index < tokens.length - 1; index += 1) {
      const code = tokens[index];
      const suffix = tokens[index + 1];
      const suffixKey = suffix.toLowerCase();
      if (
        this.#isModelToken(code) &&
        TypePlateClassifier.#SUFFIX_TOKEN.test(suffix) &&
        !TypePlateClassifier.#STOPWORDS.has(suffixKey) &&
        !TypePlateClassifier.#NOISE_WORDS.has(suffixKey)
      ) {
        this.#pushCandidate(scored, `${code} ${suffix}`, 6);
      }
    }

    // RULE 3: „Wort + Zahl“ — nicht erneut auf einen bereits erkannten
    // Modellcode anwenden (sonst wird z. B. „CFI-ZCT1W DC 5V“ ein Kandidat).
    const wordNumberMatch = line.match(TypePlateClassifier.#WORD_NUMBER);
    if (wordNumberMatch?.[1]) {
      const firstWord = wordNumberMatch[1].split(/\s+/)[0];
      if (!this.#isModelToken(firstWord)) {
        this.#pushCandidate(scored, wordNumberMatch[1], 5);
      }
    }

    // RULE 4: reine Code-Zeile wie „3 601 JH5 000“ oder „9987654-01“
    if (this.#isCodeLine(line)) this.#pushCandidate(scored, line, 5);

    // Marken-Boost: saubere kurze Zeilen mit Markenbezug als Ganzes.
    // Zeilen mit OCR-Müll wie „logitech (1“ werden verworfen; eine
    // Zeile, die nur aus der Marke besteht („SONY®“), ist kein Modell.
    if (this.#hasBrand(line) && !this.#hasStrayNoise(line)) {
      const wordCount = line.split(/\s+/).filter(Boolean).length;
      if (wordCount <= 6) {
        const containsModel =
          tokens.some((token) => this.#isModelToken(token)) || /\d/.test(line);
        if (!(wordCount === 1 && !containsModel)) {
          this.#pushCandidate(scored, line, containsModel ? 6 : 3);
        }
      }
    }
  }

  /**
   * Bereinigt und validiert einen Kandidaten und hängt ihn bewertet an.
   * @private
   * @param {Array<{ text: string, score: number }>} scored Sammelbehälter.
   * @param {string} raw Roher Kandidatentext.
   * @param {number} baseScore Basisbewertung der Fundregel.
   * @param {{ labeled?: boolean }} [options] Kennzeichnet R1-Treffer.
   */
  #pushCandidate(scored, raw, baseScore, { labeled = false } = {}) {
    const text = (raw || '')
      .trim()
      .replace(/^[:\-#.\s]+|[.,;:\-\s]+$/g, '')
      .replace(/[®™]+$/g, '')
      .trim();
    if (!text || text.length < 3 || text.length > 40) return;
    if (/^\d{1,2}$/.test(text)) return;
    if (TypePlateClassifier.#STOPWORDS.has(text.toLowerCase())) return;
    if (this.#isUnitLike(text)) return;
    if (this.#hasStrayNoise(text)) return;

    scored.push({ text, score: this.#rankCandidate(text, baseScore, labeled) });
  }

  /**
   * Stuft einen Kandidaten hoch oder ab: Marken- und Mehrwort-Namen
   * werden bevorzugt, alleinstehende Modellcodes zurückgestuft.
   * Explizit gelabelte Treffer (R1) bleiben davon ausgenommen.
   * @private
   * @param {string} text Bereinigter Kandidat.
   * @param {number} baseScore Basisbewertung der Fundregel.
   * @param {boolean} labeled Ob der Kandidat aus Regel R1 stammt.
   * @returns {number} Endgültige Priorisierung.
   */
  #rankCandidate(text, baseScore, labeled = false) {
    const hasBrand = this.#hasBrand(text);
    const multiWord = /\s/.test(text);
    const bareCode = !multiWord && /[A-Za-z]/.test(text) && /\d/.test(text);

    return (
      baseScore +
      (hasBrand ? 4 : 0) +
      (multiWord ? 2 : 0) -
      (bareCode && !labeled ? 3 : 0)
    );
  }

  /** @private */
  #hasBrand(text) {
    const lower = String(text || '').toLowerCase();
    return TypePlateClassifier.#KNOWN_BRANDS.some((brand) =>
      brand.length <= 3 ? new RegExp(`\\b${brand}\\b`).test(lower) : lower.includes(brand)
    );
  }

  /** @private */
  #isUnitLike(token) {
    return (
      TypePlateClassifier.#UNIT_LIKE.test(token) ||
      TypePlateClassifier.#UNIT_SEQUENCE.test(token)
    );
  }

  /** @private */
  #isModelToken(token) {
    return (
      TypePlateClassifier.#MODEL_TOKEN.test(token) &&
      /[A-Za-z]/.test(token) &&
      /\d/.test(token) &&
      !this.#isUnitLike(token)
    );
  }

  /** @private */
  #isCodeLine(line) {
    const text = String(line || '').trim();
    if (text.length < 4 || text.length > 40) return false;
    if (!/\d/.test(text) || !TypePlateClassifier.#CODE_LINE.test(text)) return false;
    if (this.#hasStrayNoise(text)) return false;

    const tokens = text.split(/\s+/);
    if (tokens.every((token) => this.#isUnitLike(token))) return false;

    return (
      tokens.some((token) => this.#isModelToken(token)) ||
      tokens.some((token) => /\d{3,}/.test(token))
    );
  }

  /** @private */
  #hasStrayNoise(text) {
    const value = String(text || '');
    for (const [open, close] of [['(', ')'], ['[', ']'], ['{', '}']]) {
      const opens = value.split(open).length - 1;
      const closes = value.split(close).length - 1;
      if (opens !== closes) return true;
    }
    return /[|=\~^]/.test(value);
  }

  /**
   * Entscheidet, ob eine Zeile wie Prosa (Satz) statt wie Plattendaten liest.
   * @private
   * @param {string} line Eine einzelne OCR-Zeile.
   * @returns {boolean} `true`, wenn die Zeile verworfen werden soll.
   */
  #isProseLine(line) {
    const trimmed = line.trim();
    if (!trimmed) return false;

    // Schriften ohne Leerzeichen (Chinesisch, Japanisch, Koreanisch,
    // Thai): ein Whitespace-Split ergäbe „1 Wort“, daher entscheidet
    // dort das Ziffernverhältnis.
    if (/[\u4E00-\u9FFF\u3040-\u30FF\uAC00-\uD7AF\u0E00-\u0E7F]/.test(trimmed)) {
      const digitRatio = (trimmed.match(/\d/g) || []).length / trimmed.length;
      return trimmed.length > 12 && digitRatio < 0.06;
    }

    const words = trimmed.split(/\s+/).filter(Boolean);
    if (words.length < 5) return false;

    const stopCount = words.filter((word) =>
      TypePlateClassifier.#STOPWORDS.has(word.toLowerCase().replace(/[^a-zäöüß]/gi, ''))
    ).length;
    const stopRatio = stopCount / words.length;
    const endsLikeSentence = /[.!?]\s*$/.test(trimmed);
    const digitRatio = (trimmed.match(/\d/g) || []).length / trimmed.length;

    if (stopRatio >= 0.28) return true;
    if (words.length > 9 && digitRatio < 0.06) return true;
    if (endsLikeSentence && stopRatio >= 0.18) return true;

    return false;
  }

  /**
   * Bewertet, wie stark eine Zeile nach Typenschild aussieht (0 = nein).
   * @private
   * @param {string} line Eine einzelne OCR-Zeile.
   * @returns {number} Punktewert; Zeilen unter 2 werden verworfen.
   */
  #typePlateScore(line) {
    if (!line || !line.trim()) return 0;

    const trimmed = line.trim();
    let score = 0;

    if (TypePlateClassifier.#PLATE_LABELS.test(trimmed)) score += 4;
    if (this.#hasBrand(trimmed)) score += 3;
    if (TypePlateClassifier.#PLATE_SPECS.test(trimmed)) score += 2;
    if (TypePlateClassifier.#WORD_NUMBER.test(trimmed)) score += 2;
    if (/\b[A-Z0-9][A-Z0-9\-\/]{3,}\b/.test(trimmed)) score += 2;
    if (/^[A-Z0-9\s\-\/.:]+$/.test(trimmed) && trimmed.length <= 30) score += 1;

    const digitRatio = (trimmed.match(/\d/g) || []).length / trimmed.length;
    if (digitRatio > 0.15) score += 1;

    const wordCount = trimmed.split(/\s+/).filter(Boolean).length;
    if (wordCount <= 5) score += 1;

    return score;
  }
}
