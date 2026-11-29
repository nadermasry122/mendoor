import { Observable } from '../Observable.js';
import { DEMO_DEVICE } from '../../constants/content.js';
import {
  guideSlugFromTitle,
  parseLegacyHash,
  parsePath,
  pathFor,
  prettyDeviceName,
  slugify,
} from '../../lib/routing.js';

/* Screens, die ein Gerät im Pfad tragen. */
const DEVICE_SCREENS = new Set(['result', 'guides', 'guideDetail', 'disposal', 'details', 'materials']);

export function usesDeviceScreen(screen) {
  return DEVICE_SCREENS.has(screen);
}

/* Query-Parameter (z. B. `?debug=1`) über Navigationen hinweg behalten. */
function withSearch(win, path) {
  return `${path}${win && win.location ? win.location.search : ''}`;
}

function sameParams(a, b) {
  return JSON.stringify(a || {}) === JSON.stringify(b || {});
}

/* ══════════════════════════════════════════════════════════════
   NavigationService — URL, History und Gerätekontext
   ──────────────────────────────────────────────────────────────
   Reine Kernlogik ohne React: Jeder Screen hat einen echten Pfad und
   einen History-Eintrag (ADR C11). Der exakte Gerätename reist im
   history.state mit, weil der Slug verlustbehaftet ist.

   Die React-Schicht abonniert `subscribe` und liest `getSnapshot`;
   dadurch ist die Navigation außerhalb von React testbar.
   ══════════════════════════════════════════════════════════════ */
export class NavigationService extends Observable {
  #win;
  #defaultDevice;
  #currentDevice;
  #snapshot;

  constructor({ window: win, defaultDevice = DEMO_DEVICE } = {}) {
    super();
    if (!win) throw new Error('NavigationService benötigt ein window-Objekt');
    this.#win = win;
    this.#defaultDevice = defaultDevice;
    this.#snapshot = this.#readInitialRoute();
    this.#currentDevice = this.#snapshot.deviceName;

    win.history.replaceState(
      {
        __mendooR: true,
        screen: this.#snapshot.screen,
        params: this.#snapshot.params,
        depth: this.#snapshot.depth,
        deviceName: this.#snapshot.deviceName,
      },
      '',
      withSearch(win, pathFor(this.#snapshot.screen, this.#snapshot.params))
    );

    win.addEventListener('popstate', this.#onPopState);
  }

  getSnapshot = () => this.#snapshot;

  get screen() {
    return this.#snapshot.screen;
  }

  get params() {
    return this.#snapshot.params;
  }

  get deviceName() {
    return this.#currentDevice;
  }

  /*
   * Gerätename für folgende URLs setzen. Wird von der Gerätesitzung
   * aufgerufen (Scan, manuelle Eingabe, Korrektur), damit ein direkt
   * folgendes `navigate('result')` den richtigen Slug schreibt.
   */
  setDeviceName(name) {
    const trimmed = String(name || '').trim();
    if (trimmed) this.#currentDevice = trimmed;
  }

  /* Ziel ansteuern. `device` wird aus den Parametern entfernt und zum Slug. */
  navigate = (next, nextParams = {}, options = {}) => {
    const win = this.#win;
    if (!win) return;

    const replace = options.replace === true;

    /* Gerätename: explizit übergeben oder aktueller Kontext. */
    const deviceName = String(
      nextParams.device || this.#currentDevice || this.#defaultDevice
    ).trim();
    if (usesDeviceScreen(next)) this.#currentDevice = deviceName;

    const resolved = { ...nextParams };
    delete resolved.device;
    if (usesDeviceScreen(next) && !resolved.deviceSlug) resolved.deviceSlug = slugify(deviceName);

    const current = win.history.state;
    const currentDepth = current && current.__mendooR ? Number(current.depth) || 0 : 0;

    /* Doppelte Einträge durch wiederholtes Tippen auf dasselbe Ziel vermeiden. */
    if (
      !replace &&
      current &&
      current.__mendooR &&
      current.screen === next &&
      sameParams(current.params, resolved) &&
      (current.deviceName || '') === (usesDeviceScreen(next) ? deviceName : current.deviceName || '')
    ) {
      return;
    }

    const depth = replace ? currentDepth : currentDepth + 1;
    const snapshot = {
      screen: next,
      params: resolved,
      depth,
      deviceName,
    };

    win.history[replace ? 'replaceState' : 'pushState'](
      { __mendooR: true, screen: next, params: resolved, depth, deviceName },
      '',
      withSearch(win, pathFor(next, resolved))
    );

    this.#publish(snapshot);
  };

  /*
   * In-App-Zurück: echte Browser-History nutzen (inkl. iOS-Swipe).
   * Bei einem direkten Deep-Link ohne eigene Vorgeschichte wird auf den
   * Fallback-Screen ersetzt, statt den Tab zu verlassen.
   */
  goBack = (fallback = 'home', fallbackParams = {}) => {
    const current = this.#win.history.state;
    if (current && current.__mendooR && Number(current.depth) > 0) {
      this.#win.history.back();
      return;
    }
    this.navigate(fallback, fallbackParams, { replace: true });
  };

  /*
   * Kanonische Guide-URL setzen, sobald der Titel geladen ist. Die ID
   * bleibt maßgeblich, der Text-Slug ist Kosmetik.
   */
  canonicalizeGuide = (title) => {
    if (!title) return;
    const { screen, params } = this.#snapshot;
    if (screen !== 'guideDetail' || !params.guideId) return;

    const guideSlug = guideSlugFromTitle(title, this.#currentDevice);
    if (!guideSlug || guideSlug === params.guideSlug) return;

    const nextParams = { ...params, guideSlug };
    const state = this.#win.history.state || {};
    this.#win.history.replaceState(
      { ...state, params: nextParams },
      '',
      withSearch(this.#win, pathFor('guideDetail', nextParams))
    );
    this.#publish({ ...this.#snapshot, params: nextParams });
  };

  destroy() {
    this.#win.removeEventListener('popstate', this.#onPopState);
    super.destroy();
  }

  #publish(snapshot) {
    this.#snapshot = Object.freeze(snapshot);
    this.emit(this.#snapshot);
  }

  #readInitialRoute() {
    const win = this.#win;
    const legacy = parseLegacyHash(win.location.hash);
    const parsed = legacy || parsePath(win.location.pathname);

    const existing = win.history.state;
    const depth = existing && existing.__mendooR ? Number(existing.depth) || 0 : 0;

    const deviceName = usesDeviceScreen(parsed.screen)
      ? parsed.params.deviceSlug
        ? prettyDeviceName(parsed.params.deviceSlug)
        : this.#defaultDevice
      : this.#defaultDevice;

    const params = { ...parsed.params };
    if (usesDeviceScreen(parsed.screen) && !params.deviceSlug) params.deviceSlug = slugify(deviceName);

    return Object.freeze({ screen: parsed.screen, params, depth, deviceName });
  }

  #onPopState = (event) => {
    const state = event.state;
    const route =
      state && state.__mendooR && state.screen
        ? {
            screen: state.screen,
            params: state.params || {},
            depth: Number(state.depth) || 0,
            deviceName: state.deviceName || null,
          }
        : {
            ...parsePath(this.#win.location.pathname),
            depth: 0,
            deviceName: null,
          };

    let deviceName = this.#currentDevice;
    if (usesDeviceScreen(route.screen)) {
      const nextName =
        route.params.device ||
        route.deviceName ||
        (route.params.deviceSlug ? prettyDeviceName(route.params.deviceSlug) : this.#currentDevice);
      if (nextName) {
        deviceName = nextName;
        this.#currentDevice = nextName;
      }
    }

    this.#publish({ screen: route.screen, params: route.params, depth: route.depth, deviceName });
  };
}
