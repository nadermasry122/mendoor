import { RemoteService } from './BaseService.js';

const AI_ENDPOINT = '/api/ai';

/*
 * AiService — fragebezogener Reparaturassistent (ADR D9).
 * Die Antwort ist strukturiert und belegt; Fehler tragen den Code des
 * Workers (RATE_LIMITED, AI_BINDING_MISSING, AI_TIMEOUT), damit die UI
 * eine passende Erklärung und einen erneuten Versuch anbieten kann.
 */
export class AiService extends RemoteService {
  constructor(deps) {
    super({ id: 'ai', label: 'Reparaturassistent', ...deps });
  }

  ask({ device, question = '', rawText = '', history = [], signal = null } = {}) {
    return this.run('Anfrage', () =>
      this.http.postJson(
        AI_ENDPOINT,
        { device, question, rawText, history },
        { signal, timeoutMs: 65000 }
      )
    );
  }
}
