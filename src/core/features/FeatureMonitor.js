import { FeatureError } from '../FeatureError.js';

/* Remote-Features, deren Ausfall am Worker hängt. */
const WORKER_FEATURES = ['specs', 'archive', 'websearch', 'ai', 'vision'];

/* ══════════════════════════════════════════════════════════════
   FeatureMonitor — orchestriert die Ampel nach Scan/Eingabe
   ──────────────────────────────────────────────────────────────
   Nach jedem neuen Gerät wird EINE Gesundheitsabfrage gestartet:
   alle Remote-Features gehen auf „wird geprüft“, dann übernimmt der
   Store das Ergebnis. Fällt die Abfrage selbst aus, wird differenziert:

     · iFixit läuft über den Worker-Proxy (mit direktem API-Fallback) → separat prüfen
     · Worker nicht erreichbar (Netz/5xx) → Worker-Features rot
     · Statusroute fehlt (4xx, z. B. älterer Deploy) → grau, nicht rot

   So ist „rot“ immer eine echte Aussage und kein falscher Alarm.
   ══════════════════════════════════════════════════════════════ */
export class FeatureMonitor {
  #registry;
  #status;
  #services;
  #ticket = 0;

  constructor({ registry, status, services }) {
    this.#registry = registry;
    this.#status = status;
    this.#services = services;
  }

  get lastTicket() {
    return this.#ticket;
  }

  async probe(device = '', { force = false } = {}) {
    /* `device` wird mitgeführt, damit die Prüfung später gerätespezifisch
       werden kann; /api/health prüft derzeit nur die Erreichbarkeit. */
    void device;
    const ticket = ++this.#ticket;
    this.#status.markChecking(this.#registry.remoteIds());

    try {
      const report = await this.#services.health.check({ force });
      if (ticket !== this.#ticket) return null; // neuere Prüfung gewinnt
      this.#status.applyReport(report);
      return report;
    } catch (error) {
      if (ticket !== this.#ticket) return null;
      await this.#probeFallback(FeatureError.from(error, { featureId: 'health', operation: 'Statusprüfung' }));
      return null;
    }
  }

  async #probeFallback(workerError) {
    /* iFixit separat prüfen (Proxy bzw. direkter Fallback im Dienst). */
    try {
      const { latencyMs } = await this.#services.guides.ping();
      this.#status.up('guides', { latencyMs });
    } catch (error) {
      const featureError = FeatureError.from(error, { featureId: 'guides', operation: 'Statusprüfung' });
      this.#status.down('guides', { reason: featureError.reason });
    }

    /* Netzfehler/5xx: der Worker ist nicht erreichbar → echte Ausfälle. */
    const workerUnreachable = !workerError.httpStatus || workerError.httpStatus >= 500;
    for (const id of WORKER_FEATURES) {
      if (!this.#status.has(id)) continue;
      if (workerUnreachable) {
        this.#status.down(id, { reason: 'Worker nicht erreichbar' });
      } else {
        this.#status.unknown(id, 'Statusabfrage nicht verfügbar');
      }
    }
  }
}
