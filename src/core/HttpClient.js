import { ErrorCode, FeatureError } from './FeatureError.js';

/* ══════════════════════════════════════════════════════════════
   HttpClient — einzige Stelle mit direktem Netzzugriff
   ──────────────────────────────────────────────────────────────
   Kapselt fetch, Timeout, JSON-Auswertung und Fehlerübersetzung.
   Dienste kennen weder fetch noch AbortController; sie formulieren
   nur ihre Anfrage. Dadurch ist die Kernschicht ohne Netz testbar
   (fetchImpl injizierbar) und jeder Ausfall kommt als FeatureError
   mit Ursache und HTTP-Status an.
   ══════════════════════════════════════════════════════════════ */
export class HttpClient {
  #fetchImpl;
  #timeoutMs;

  constructor({ fetchImpl = (input, init) => fetch(input, init), timeoutMs = 12000 } = {}) {
    this.#fetchImpl = fetchImpl;
    this.#timeoutMs = timeoutMs;
  }

  get(url, options = {}) {
    return this.request(url, { ...options, method: 'GET' });
  }

  getJson(url, options = {}) {
    return this.request(url, { ...options, method: 'GET', expect: 'json' });
  }

  postJson(url, body, options = {}) {
    return this.request(url, { ...options, method: 'POST', body, expect: 'json' });
  }

  async request(url, { method = 'GET', headers = {}, body = null, signal = null, timeoutMs, expect = 'json' } = {}) {
    const controller = new AbortController();
    const timeout = Number.isFinite(timeoutMs) ? timeoutMs : this.#timeoutMs;
    const timer = setTimeout(() => controller.abort(), timeout);

    /* Externen Abbruch (z. B. „neue Frage“ im Assistenten) durchreichen. */
    const forwardAbort = () => controller.abort();
    if (signal) {
      if (signal.aborted) controller.abort();
      else signal.addEventListener('abort', forwardAbort, { once: true });
    }

    const init = {
      method,
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
        ...(body != null ? { 'Content-Type': 'application/json' } : {}),
        ...headers,
      },
    };
    if (body != null) init.body = typeof body === 'string' ? body : JSON.stringify(body);

    try {
      const response = await this.#fetchImpl(url, init);

      if (!response.ok) {
        const payload = await response.json().catch(() => ({}));
        throw new FeatureError(payload && payload.error ? payload.error : `HTTP ${response.status}`, {
          code: (payload && payload.code) || ErrorCode.HTTP_ERROR,
          httpStatus: response.status,
          retryable: response.status >= 500 || response.status === 429,
          detail: payload && Object.keys(payload).length > 0 ? payload : null,
        });
      }

      if (expect !== 'json') return response;

      const data = await response.json().catch(() => null);
      if (data === null) {
        throw new FeatureError('Antwort ist kein gültiges JSON', {
          code: ErrorCode.INVALID_RESPONSE,
          httpStatus: response.status,
        });
      }
      return data;
    } catch (error) {
      if (error instanceof FeatureError) throw error;

      /* Externer Abbruch: nicht als Dienstausfall werten. */
      if (signal && signal.aborted) {
        throw new FeatureError('Abgebrochen', { code: ErrorCode.TIMEOUT, retryable: false, cause: error });
      }
      if (error && error.name === 'AbortError') {
        throw new FeatureError('Zeitüberschreitung', { code: ErrorCode.TIMEOUT, cause: error });
      }
      throw new FeatureError('Netzwerk nicht erreichbar', { code: ErrorCode.NETWORK, cause: error });
    } finally {
      clearTimeout(timer);
      if (signal) signal.removeEventListener('abort', forwardAbort);
    }
  }
}
