/* ══════════════════════════════════════════════════════════════
   FeatureError — typisierter Fehler eines Funktionsbereichs
   ──────────────────────────────────────────────────────────────
   Jeder Dienstfehler trägt das betroffene Feature, eine Maschinen-
   lesbare Ursache und ob ein erneuter Versuch sinnvoll ist. Die UI
   muss dadurch nie rohe Fehlermeldungen oder fremde Fehlerformen
   interpretieren — und ein Ausfall bleibt auf seinen Bereich begrenzt.
   ══════════════════════════════════════════════════════════════ */

export const ErrorCode = Object.freeze({
  NETWORK: 'NETWORK',
  TIMEOUT: 'TIMEOUT',
  HTTP_ERROR: 'HTTP_ERROR',
  INVALID_RESPONSE: 'INVALID_RESPONSE',
  NOT_CONFIGURED: 'NOT_CONFIGURED',
  UNKNOWN: 'UNKNOWN',
});

const REASON_TEXT = Object.freeze({
  [ErrorCode.NETWORK]: 'Netzwerk nicht erreichbar',
  [ErrorCode.TIMEOUT]: 'Zeitüberschreitung',
  [ErrorCode.HTTP_ERROR]: 'Dienst antwortet mit Fehler',
  [ErrorCode.INVALID_RESPONSE]: 'Ungültige Antwort',
  [ErrorCode.NOT_CONFIGURED]: 'nicht konfiguriert',
  [ErrorCode.UNKNOWN]: 'unbekannter Fehler',
});

export class FeatureError extends Error {
  constructor(
    message,
    {
      featureId = null,
      operation = null,
      code = ErrorCode.UNKNOWN,
      httpStatus = null,
      retryable = true,
      detail = null,
      cause = null,
    } = {}
  ) {
    super(message || REASON_TEXT[code] || REASON_TEXT[ErrorCode.UNKNOWN], cause ? { cause } : undefined);
    this.name = 'FeatureError';
    this.featureId = featureId;
    this.operation = operation;
    this.code = code;
    this.httpStatus = httpStatus;
    this.retryable = retryable;
    this.detail = detail;
  }

  /* Kurze, deutschsprachige Begründung für Tooltip und Statuszeile. */
  get reason() {
    if (this.httpStatus === 429) return 'Anfrage-Limit erreicht';
    if (this.httpStatus) return `HTTP ${this.httpStatus}`;
    return REASON_TEXT[this.code] || REASON_TEXT[ErrorCode.UNKNOWN];
  }

  /* Beliebigen Fehler in die Domäne überführen (nie doppelt verpacken). */
  static from(error, context = {}) {
    if (error instanceof FeatureError) {
      if (!error.featureId) error.featureId = context.featureId || null;
      if (!error.operation) error.operation = context.operation || null;
      return error;
    }

    const name = error && error.name;
    const code =
      name === 'AbortError'
        ? ErrorCode.TIMEOUT
        : error && error.code && Object.values(ErrorCode).includes(error.code)
          ? error.code
          : ErrorCode.NETWORK;

    return new FeatureError(error && error.message, {
      ...context,
      code,
      httpStatus: (error && error.httpStatus) || null,
      detail: (error && error.detail) || null,
      cause: error || null,
    });
  }
}
