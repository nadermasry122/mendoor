/*
 * HealthService — eine Abfrage für den Zustand aller Remote-Dienste.
 *
 * Der Worker prüft die Erreichbarkeit seiner Quellen serverseitig
 * (functions/health.js, 60 s Cache) und antwortet mit einer Ampel je
 * Feature. So kostet die Statusanzeige weder Tavily-Kontingent noch
 * KI-Tokens. Ist der Endpunkt selbst nicht verfügbar, entscheidet der
 * FeatureMonitor über den Fallback (separate iFixit-Prüfung über Proxy
 * bzw. direkte API, sonst „unbekannt“ statt falschem Rot).
 */
export class HealthService {
  #http;
  #timeoutMs;

  constructor({ http, timeoutMs = 8000 } = {}) {
    this.#http = http;
    this.#timeoutMs = timeoutMs;
  }

  check({ force = false } = {}) {
    const query = force ? '?refresh=1' : '';
    return this.#http.getJson(`/api/health${query}`, { timeoutMs: this.#timeoutMs });
  }
}
