import { RemoteService } from './BaseService.js';
import { browserLanguage } from '../../lib/language.js';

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

  /* `facts` = Werte, die die App für dieses Gerät anzeigt (Materialbilanz,
     Rohstoffmengen). Ohne sie könnte der Assistent Fragen nicht
     beantworten, deren Antwort bereits auf dem Screen steht.
     `language` = Browsersprache; die Antwort wird immer darin formuliert. */
  ask({
    device,
    question = '',
    rawText = '',
    history = [],
    facts = null,
    language = browserLanguage(),
    signal = null,
  } = {}) {
    return this.run('Anfrage', () =>
      this.http.postJson(
        AI_ENDPOINT,
        { device, question, rawText, history, language, ...(facts ? { facts } : {}) },
        { signal, timeoutMs: 65000 }
      )
    );
  }
}
