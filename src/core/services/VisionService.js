import { RemoteService } from './BaseService.js';

const VISION_ENDPOINT = '/api/vision';

/*
 * VisionService — Texterkennung des Typenschilds (Cloud Vision über Worker).
 * Der Scanner bleibt auch bei Ausfall bedienbar: Die manuelle Eingabe ist
 * davon unabhängig, der Fehler wird nur als Toast gemeldet.
 */
export class VisionService extends RemoteService {
  constructor(deps) {
    super({ id: 'vision', label: 'OCR (Cloud Vision)', ...deps });
  }

  recognize(base64, { debug = false } = {}) {
    return this.run('Texterkennung', () =>
      this.http.postJson(debug ? `${VISION_ENDPOINT}?debug=1` : VISION_ENDPOINT, { image: base64 })
    );
  }
}
