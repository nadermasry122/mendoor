import { TypePlateClassifier } from './TypePlateClassifier.js';

/* ══════════════════════════════════════════════════════════════
   ScannerController — Ablaufsteuerung eines Typenschild-Scans
   ──────────────────────────────────────────────────────────────
   Reine JavaScript-Klasse ohne React. Sie führt den Scan aus
   (Bild aufnehmen → OCR → klassifizieren), hält den Anzeigezustand
   und meldet Änderungen über einen einfachen Callback. Hinweise und
   der Abschluss laufen über injizierte Funktionen (Dependency
   Injection), damit die Klasse nicht weiß, wer sie aufruft.
   ══════════════════════════════════════════════════════════════ */

/**
 * Steuert den Scan-Ablauf und verwaltet dessen Zustand.
 */
export class ScannerController {
  #vision;
  #classifier;
  #getVideo;
  #debugMode;
  #showToast;
  #onCommit;
  #onStateChange;
  #state;

  /**
   * @param {object} deps Abhängigkeiten.
   * @param {{ recognize: Function }} deps.vision OCR-Dienst.
   * @param {() => HTMLVideoElement | null} deps.getVideo Liefert das Video-Element.
   * @param {(message: string) => void} deps.showToast Zeigt einen Hinweis.
   * @param {(device: string, meta: object) => void} deps.onCommit Schließt den Scan ab.
   * @param {(state: object) => void} deps.onStateChange Meldet Zustandsänderungen.
   * @param {boolean} [deps.debugMode=false] Debug-Ausgabe statt Normalfluss.
   */
  constructor({ vision, getVideo, showToast, onCommit, onStateChange, debugMode = false }) {
    this.#vision = vision;
    this.#getVideo = getVideo;
    this.#showToast = showToast;
    this.#onCommit = onCommit;
    this.#onStateChange = onStateChange;
    this.#debugMode = debugMode;
    this.#classifier = new TypePlateClassifier();
    this.#state = { busy: false, status: '', sheet: null, debug: null };
  }

  /**
   * Aktueller Anzeigezustand (Startwert für die React-Komponente).
   * @returns {object} Zustand mit `busy`, `status`, `sheet` und `debug`.
   */
  getState() {
    return this.#state;
  }

  /**
   * Ersetzt einen Teil des Zustands und meldet die Änderung.
   * @private
   * @param {object} patch Zu überschreibende Felder.
   */
  #setState(patch) {
    this.#state = { ...this.#state, ...patch };
    this.#onStateChange(this.#state);
  }

  /**
   * Führt einen vollständigen Scan aus: Aufnahme → OCR → Klassifikation.
   */
  async scan() {
    const video = this.#getVideo();
    if (!video || !video.videoWidth) {
      this.#showToast('Kamera noch nicht bereit');
      return;
    }

    this.#setState({ busy: true, status: 'Aufnahme …' });
    const canvas = document.createElement('canvas');

    try {
      await this.#captureSharpestFrame(video, canvas);
      this.#setState({ status: 'Bild wird gesendet …' });

      const base64 = await this.#toBase64Jpeg(canvas, 0.85);
      this.#setState({ status: 'Text wird erkannt …' });

      const data = await this.#vision.recognize(base64, { debug: this.#debugMode });
      this.#setState({ busy: false });

      if (this.#debugMode) {
        this.#setState({ debug: { data, image: canvas.toDataURL('image/jpeg', 0.6) } });
        return;
      }

      this.#setState({ sheet: this.#classifier.interpret(data) });
    } catch (error) {
      this.#setState({ busy: false });

      if (this.#debugMode) {
        this.#setState({
          debug: {
            data: { jsError: error.message, detail: error.detail || null },
            image: canvas.toDataURL('image/jpeg', 0.6),
          },
        });
        return;
      }

      this.#showToast('Erkennung fehlgeschlagen – bitte manuell eingeben');
      this.#setState({ sheet: { raw: '', candidates: [] } });
    }
  }

  /**
   * Bestätigt das erkannte bzw. eingegebene Gerät und stößt den
   * Abschluss-Callback mit Typenschild-Metadaten an.
   *
   * @param {string} device Vom Nutzer bestätigter Gerätename.
   */
  confirm(device) {
    if (!device || !device.trim()) {
      this.#showToast('Bitte ein Modell eingeben');
      return;
    }

    const sheet = this.#state.sheet || {};
    const meta = {
      rawText: sheet.raw || '',
      candidates: sheet.candidates || [],
    };

    this.#setState({ sheet: null });
    this.#onCommit(device, meta);
  }

  /**
   * Öffnet das Bestätigungs-Sheet im manuellen Modus.
   */
  openManual() {
    this.#setState({ sheet: { manual: true, raw: '', candidates: [] } });
  }

  /**
   * Schließt das Bestätigungs-Sheet.
   */
  cancel() {
    this.#setState({ sheet: null });
  }

  /**
   * Schließt das Debug-Panel.
   */
  closeDebug() {
    this.#setState({ debug: null });
  }

  /**
   * Nimmt mehrere Einzelbilder auf und zeichnet das schärfste auf den
   * Canvas (mittiges Quadrat, ≈ 72 % der kürzeren Seite).
   * @private
   * @param {HTMLVideoElement} video Aktives Kamera-Video.
   * @param {HTMLCanvasElement} canvas Ziel-Canvas.
   * @param {{ frames?: number, interval?: number }} [options] Anzahl und Abstand.
   * @returns {Promise<{ image: ImageData, sharpness: number }>} Schärfstes Bild.
   */
  async #captureSharpestFrame(video, canvas, { frames = 2, interval = 120 } = {}) {
    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('2D-Canvas-Kontext konnte nicht erzeugt werden.');
    }

    const width = video.videoWidth;
    const height = video.videoHeight;
    const side = Math.min(width, height) * 0.72;
    const sourceX = (width - side) / 2;
    const sourceY = (height - side) / 2;

    canvas.width = side;
    canvas.height = side;

    const captured = [];
    for (let i = 0; i < frames; i++) {
      context.drawImage(video, sourceX, sourceY, side, side, 0, 0, side, side);
      const image = context.getImageData(0, 0, side, side);
      captured.push({ image, sharpness: this.#laplacianVariance(image, side) });
      if (i < frames - 1) await this.#delay(interval);
    }

    const best = captured.reduce((current, next) =>
      next.sharpness > current.sharpness ? next : current
    );
    context.putImageData(best.image, 0, 0);
    return best;
  }

  /**
   * Wandelt ein Canvas in ein Base64-JPEG ohne `data:`-Präfix um.
   * @private
   * @param {HTMLCanvasElement} canvas Quell-Canvas.
   * @param {number} [quality=0.85] JPEG-Qualität (0..1).
   * @returns {Promise<string>} Base64-kodiertes JPEG.
   */
  #toBase64Jpeg(canvas, quality = 0.85) {
    return new Promise((resolve, reject) => {
      canvas.toBlob(
        (blob) => {
          if (!blob) {
            reject(new Error('JPEG-Kodierung fehlgeschlagen (kein Blob).'));
            return;
          }
          const reader = new FileReader();
          reader.onload = () => {
            const dataUrl = reader.result;
            const separator = dataUrl.indexOf(',');
            resolve(separator > -1 ? dataUrl.slice(separator + 1) : dataUrl);
          };
          reader.onerror = () => reject(reader.error);
          reader.readAsDataURL(blob);
        },
        'image/jpeg',
        quality
      );
    });
  }

  /**
   * Laplace-Varianz ≈ Schärfe eines Bildes. Stichprobe mit Schrittweite 2
   * spart ~75 % Rechenzeit ohne messbaren Verlust.
   * @private
   * @param {ImageData} imageData Bilddaten einer Aufnahme.
   * @param {number} width Breite des Bildes in Pixeln.
   * @returns {number} Schärfewert; höher = schärfer.
   */
  #laplacianVariance(imageData, width) {
    const data = imageData.data;
    const height = imageData.height;
    const STEP = 2;
    let sum = 0;
    let sumSquared = 0;
    let count = 0;

    for (let y = 1; y < height - 1; y += STEP) {
      for (let x = 1; x < width - 1; x += STEP) {
        const idx = (y * width + x) * 4;
        const gray = 0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2];
        const lap =
          4 * gray -
          (0.299 * data[idx - 4] + 0.587 * data[idx - 3] + 0.114 * data[idx - 2]) -
          (0.299 * data[idx + 4] + 0.587 * data[idx + 5] + 0.114 * data[idx + 6]) -
          (0.299 * data[idx - width * 4] + 0.587 * data[idx - width * 4 + 1] + 0.114 * data[idx - width * 4 + 2]) -
          (0.299 * data[idx + width * 4] + 0.587 * data[idx + width * 4 + 1] + 0.114 * data[idx + width * 4 + 2]);
        sum += lap;
        sumSquared += lap * lap;
        count++;
      }
    }

    const mean = sum / count;
    return sumSquared / count - mean * mean;
  }

  /**
   * Wartet eine feste Zeitspanne (zwischen zwei Aufnahmen).
   * @private
   * @param {number} ms Wartezeit in Millisekunden.
   * @returns {Promise<void>} Auflösung nach Ablauf der Wartezeit.
   */
  #delay(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}
