import { FeatureError } from '../FeatureError.js';

/* ══════════════════════════════════════════════════════════════
   BaseService / RemoteService — Basis aller Funktionsdienste
   ──────────────────────────────────────────────────────────────
   Ein Dienst kapselt genau EINE Funktionalität (OCR, iFixit,
   Wikidata, Archiv, Websuche, KI, Community-Linkouts). Er kennt
   seinen Feature-Status und meldet jeden Lauf dorthin:

     start → checking
     Erfolg → up
     Fehler → down (mit Grund)

   Dadurch ist der Status keine separate Abfrage, sondern fällt als
   Nebenprodukt der echten Nutzung an — und die Oberfläche bleibt
   bedienbar, weil ein Fehler nur diesen einen Dienst betrifft.
   ══════════════════════════════════════════════════════════════ */
export class BaseService {
  #id;
  #label;
  #kind;
  #status;

  constructor({ id, label = id, kind = 'local', status = null }) {
    this.#id = id;
    this.#label = label;
    this.#kind = kind;
    this.#status = status;
  }

  get id() {
    return this.#id;
  }

  get label() {
    return this.#label;
  }

  get kind() {
    return this.#kind;
  }

  get isRemote() {
    return this.#kind === 'remote';
  }

  markChecking(operation = null) {
    this.#status?.checking(this.#id);
    this.lastOperation = operation;
  }

  markUp(meta = {}) {
    this.#status?.up(this.#id, meta);
  }

  markDown(error) {
    this.#status?.down(this.#id, { reason: error?.reason || error?.message || null });
  }
}

export class RemoteService extends BaseService {
  #http;

  constructor({ http, ...config }) {
    super({ kind: 'remote', ...config });
    this.#http = http;
  }

  get http() {
    return this.#http;
  }

  /*
   * Einheitlicher Ausführungsrahmen: Status pflegen, Fehler typisieren,
   * unverändert weiterreichen. Die Aufrufer entscheiden über Fallbacks.
   */
  async run(operation, task) {
    this.markChecking(operation);
    try {
      const result = await task();
      this.markUp({ operation });
      return result;
    } catch (error) {
      const featureError = FeatureError.from(error, { featureId: this.id, operation });
      this.markDown(featureError);
      throw featureError;
    }
  }
}
