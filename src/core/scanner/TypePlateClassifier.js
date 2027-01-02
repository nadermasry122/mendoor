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
  ];

  /** Einheitenähnliche Token, die keine Modellbezeichnung sind. @private */
  static #UNIT_LIKE = /^\d+([.,]\d+)?[-\/]?\d*(v|va|w|kw|a|ma|mah|wh|hz|khz|ghz|db|kg|g|ml|l)$/i;

  /** Regel R1: explizites Label gefolgt von einem Identifier. @private */
  static #LABELED = /\b(?:model|modell|typ|type|p\/?n|part\s*(?:no|number)|mtm)\b\.?\s*[:#]?\s*([A-Za-z0-9][A-Za-z0-9\-\/]{2,24})/i;

  /** Regel R3: menschenlesbares Muster „Wort + Zahl“. @private */
  static #WORD_NUMBER = /\b([A-Z][a-zA-Z]{2,15}(?:\s+[A-Z][a-zA-Z]{2,15})?\s+[A-Z]?\d{1,5}[A-Z]{0,3})\b/;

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
    const lower = line.toLowerCase();

    // RULE 1: explizites Label
    const labelMatch = line.match(TypePlateClassifier.#LABELED);
    if (labelMatch?.[1]) this.#pushCandidate(scored, labelMatch[1], 6);

    // RULE 2: identifier-förmige Token (Buchstabe + Ziffer, keine Einheit)
    const tokens = line.match(/[A-Za-z0-9][A-Za-z0-9\-\/]{2,19}/g) || [];
    for (const token of tokens) {
      const hasLetter = /[A-Za-z]/.test(token);
      const hasDigit = /\d/.test(token);
      if (hasLetter && hasDigit && !TypePlateClassifier.#UNIT_LIKE.test(token)) {
        this.#pushCandidate(scored, token, 4);
      }
    }

    // RULE 3: „Wort + Zahl“
    const wordNumberMatch = line.match(TypePlateClassifier.#WORD_NUMBER);
    if (wordNumberMatch?.[1]) this.#pushCandidate(scored, wordNumberMatch[1], 5);

    // Marken-Boost: kurze Zeilen mit Markenbezug als Ganzes übernehmen.
    const brandHit = TypePlateClassifier.#KNOWN_BRANDS.find((brand) => lower.includes(brand));
    if (brandHit) {
      const wordCount = line.split(/\s+/).filter(Boolean).length;
      if (wordCount <= 6) this.#pushCandidate(scored, line, 3);
    }
  }

  /**
   * Bereinigt und validiert einen Kandidaten und hängt ihn bewertet an.
   * @private
   * @param {Array<{ text: string, score: number }>} scored Sammelbehälter.
   * @param {string} raw Roher Kandidatentext.
   * @param {number} baseScore Basisbewertung der Fundregel.
   */
  #pushCandidate(scored, raw, baseScore) {
    const text = (raw || '').trim().replace(/^[:\-#.\s]+|[.,;:\-\s]+$/g, '');
    if (!text || text.length < 3 || text.length > 40) return;
    if (/^\d{1,2}$/.test(text)) return;
    if (TypePlateClassifier.#STOPWORDS.has(text.toLowerCase())) return;

    scored.push({ text, score: this.#rankCandidate(text, baseScore) });
  }

  /**
   * Stuft einen Kandidaten hoch oder ab: Marken- und Mehrwort-Namen
   * werden bevorzugt, alleinstehende Modellcodes zurückgestuft.
   * @private
   * @param {string} text Bereinigter Kandidat.
   * @param {number} baseScore Basisbewertung der Fundregel.
   * @returns {number} Endgültige Priorisierung.
   */
  #rankCandidate(text, baseScore) {
    const lower = text.toLowerCase();
    const hasBrand = TypePlateClassifier.#KNOWN_BRANDS.some((brand) =>
      brand.length <= 3 ? new RegExp(`\\b${brand}\\b`).test(lower) : lower.includes(brand)
    );
    const multiWord = /\s/.test(text);
    const bareCode = !multiWord && /[A-Za-z]/.test(text) && /\d/.test(text);

    return baseScore + (hasBrand ? 4 : 0) + (multiWord ? 2 : 0) - (bareCode ? 3 : 0);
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
    const lower = trimmed.toLowerCase();
    let score = 0;

    if (TypePlateClassifier.#PLATE_LABELS.test(trimmed)) score += 4;
    if (TypePlateClassifier.#KNOWN_BRANDS.some((brand) => lower.includes(brand))) score += 3;
    if (TypePlateClassifier.#PLATE_SPECS.test(trimmed)) score += 2;
    if (/\b[A-Z0-9][A-Z0-9\-\/]{3,}\b/.test(trimmed)) score += 2;
    if (/^[A-Z0-9\s\-\/.:]+$/.test(trimmed) && trimmed.length <= 30) score += 1;

    const digitRatio = (trimmed.match(/\d/g) || []).length / trimmed.length;
    if (digitRatio > 0.15) score += 1;

    const wordCount = trimmed.split(/\s+/).filter(Boolean).length;
    if (wordCount <= 5) score += 1;

    return score;
  }
}
