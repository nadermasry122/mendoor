import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { DEMO_DEVICE } from '../constants/content.js';
import {
  guideSlugFromTitle,
  parseLegacyHash,
  parsePath,
  pathFor,
  prettyDeviceName,
  slugify,
} from '../lib/routing.js';

const AppContext = createContext(null);

/* ── URL-/History-Abbildung ─────────────────────────────────────────────
 * Jeder Screen hat einen echten, hierarchischen Pfad (siehe lib/routing.js)
 * und einen eigenen History-Eintrag. Dadurch funktionieren Browser-Zurück,
 * Android-Back und iOS-Swipe innerhalb der App — und Links lassen sich
 * merken, kopieren und teilen.
 *
 * Der exakte Gerätename wird zusätzlich im history.state geführt, weil der
 * Slug verlustbehaftet ist (Umlaute, Groß-/Kleinschreibung). Beim Öffnen
 * eines geteilten Links wird der Name aus dem Slug rekonstruiert.
 * ─────────────────────────────────────────────────────────────────────── */

/* Screens, die ein Gerät im Pfad tragen. */
const DEVICE_SCREENS = new Set(['result', 'guides', 'guideDetail', 'disposal', 'details', 'materials']);

function usesDevice(screen) {
  return DEVICE_SCREENS.has(screen);
}

/* Query-Parameter (z. B. `?debug=1`) über Navigationen hinweg behalten. */
function withSearch(path) {
  return `${path}${typeof window !== 'undefined' ? window.location.search : ''}`;
}

function sameParams(a, b) {
  return JSON.stringify(a || {}) === JSON.stringify(b || {});
}

/*
 * Zentraler App-Zustand: Navigation (Pfad + History), das aktuell gewählte
 * Gerät, die letzten Scans und der Toast.
 */
export function AppProvider({ children }) {
  const initialRouteRef = useRef(null);
  if (initialRouteRef.current === null) {
    /* Alte Hash-Links (`#/guide/111`) werden auf den neuen Pfad umgeschrieben. */
    const legacy = typeof window !== 'undefined' ? parseLegacyHash(window.location.hash) : null;
    const parsed = legacy || parsePath(typeof window !== 'undefined' ? window.location.pathname : '/');

    const existing = typeof window !== 'undefined' ? window.history.state : null;
    const depth = existing && existing.__mendooR ? Number(existing.depth) || 0 : 0;

    const deviceName = usesDevice(parsed.screen)
      ? parsed.params.deviceSlug
        ? prettyDeviceName(parsed.params.deviceSlug)
        : DEMO_DEVICE
      : DEMO_DEVICE;

    const params = { ...parsed.params };
    if (usesDevice(parsed.screen) && !params.deviceSlug) params.deviceSlug = slugify(deviceName);

    initialRouteRef.current = { screen: parsed.screen, params, depth, deviceName };

    if (typeof window !== 'undefined') {
      window.history.replaceState(
        { __mendooR: true, screen: parsed.screen, params, depth, deviceName },
        '',
        withSearch(pathFor(parsed.screen, params))
      );
    }
  }

  const [screen, setScreen] = useState(initialRouteRef.current.screen);
  const [params, setParams] = useState(initialRouteRef.current.params);
  /* Gerätekontext (ADR D9): Name ist maßgeblich, dazu kommt der bereinigte
     Typenschild-Text aus dem Scan — nur im Speicher, nicht persistiert. */
  const [deviceContext, setDeviceContext] = useState({
    name: initialRouteRef.current.deviceName,
    rawText: '',
    candidates: [],
  });
  const currentDevice = deviceContext.name;
  const [recentScans, setRecentScans] = useState([]);
  const [toast, setToast] = useState(null);
  const toastTimer = useRef(null);

  /* Refs für stabile Callbacks und für Werte, die im selben Tick
     weitergereicht werden müssen (Scan → Ergebnis). */
  const deviceNameRef = useRef(initialRouteRef.current.deviceName);
  const routeRef = useRef({ screen, params });
  routeRef.current = { screen, params };

  const navigate = useCallback((next, nextParams = {}, options = {}) => {
    if (typeof window === 'undefined') return;

    const replace = options.replace === true;

    /* Gerätename: explizit übergeben (z. B. direkt nach einem Scan) oder
       der aktuelle Kontext. Der Ref ist wichtig, weil `openDevice` und
       `navigate('result')` im selben Tick laufen. */
    const deviceName = String(nextParams.device || deviceNameRef.current || DEMO_DEVICE).trim();

    const resolved = { ...nextParams };
    delete resolved.device;
    if (usesDevice(next) && !resolved.deviceSlug) resolved.deviceSlug = slugify(deviceName);

    const current = window.history.state;
    const currentDepth = current && current.__mendooR ? Number(current.depth) || 0 : 0;

    /* Doppelte Einträge durch wiederholtes Tippen auf dasselbe Ziel vermeiden. */
    if (
      !replace &&
      current &&
      current.__mendooR &&
      current.screen === next &&
      sameParams(current.params, resolved) &&
      (current.deviceName || '') === (usesDevice(next) ? deviceName : current.deviceName || '')
    ) {
      return;
    }

    const depth = replace ? currentDepth : currentDepth + 1;
    setScreen(next);
    setParams(resolved);

    const state = { __mendooR: true, screen: next, params: resolved, depth, deviceName };
    const method = replace ? 'replaceState' : 'pushState';
    window.history[method](state, '', withSearch(pathFor(next, resolved)));
  }, []);

  /*
   * In-App-Zurück: Wenn ein eigener History-Eintrag davor liegt, nutzt die
   * App den echten Browser-Verlauf (inklusive iOS-Swipe). Bei einem direkten
   * Deep-Link ohne eigene Vorgeschichte wird auf den Fallback-Screen
   * ersetzt, statt den Tab zu verlassen.
   */
  const goBack = useCallback((fallback = 'home', fallbackParams = {}) => {
    const current = typeof window !== 'undefined' ? window.history.state : null;
    if (current && current.__mendooR && Number(current.depth) > 0) {
      window.history.back();
      return;
    }
    navigate(fallback, fallbackParams, { replace: true });
  }, [navigate]);

  /*
   * Kanonische Guide-URL setzen: Sobald der Titel geladen ist, wird der
   * Text-Slug im Pfad an den echten Titel angeglichen (`.../111/akku-tausch`).
   * Die ID bleibt unverändert — der Slug ist reine Kosmetik.
   */
  const canonicalizeGuide = useCallback((title) => {
    if (typeof window === 'undefined' || !title) return;
    const { screen: activeScreen, params: activeParams } = routeRef.current;
    if (activeScreen !== 'guideDetail' || !activeParams.guideId) return;

    const guideSlug = guideSlugFromTitle(title, deviceNameRef.current);
    if (!guideSlug || guideSlug === activeParams.guideSlug) return;

    const nextParams = { ...activeParams, guideSlug };
    const state = window.history.state || {};
    window.history.replaceState(
      { ...state, params: nextParams },
      '',
      withSearch(pathFor('guideDetail', nextParams))
    );
    setParams(nextParams);
  }, []);

  useEffect(() => {
    const applyRoute = (route) => {
      const nextParams = route.params || {};
      setScreen(route.screen);
      setParams(nextParams);

      if (!usesDevice(route.screen)) return;

      const nextName =
        nextParams.device ||
        route.deviceName ||
        (nextParams.deviceSlug ? prettyDeviceName(nextParams.deviceSlug) : deviceNameRef.current);

      if (!nextName) return;
      deviceNameRef.current = nextName;
      setDeviceContext((prev) => (prev.name === nextName ? prev : { ...prev, name: nextName }));
    };

    const onPopState = (event) => {
      const state = event.state;
      if (state && state.__mendooR && state.screen) {
        applyRoute({ screen: state.screen, params: state.params || {}, deviceName: state.deviceName });
      } else {
        applyRoute(parsePath(window.location.pathname));
      }
    };

    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const showToast = useCallback((message) => {
    setToast(message);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 2400);
  }, []);

  /*
   * Bestätigtes Gerät übernehmen (aus OCR oder manueller Eingabe).
   * Das Gerät wird als letzter Scan gemerkt; Duplikate werden nach oben
   * gezogen statt mehrfach gelistet.
   *
   * `meta.rawText` ist der bereinigte Typenschild-Text (ADR D9); er bleibt
   * bewusst nur im Speicher, damit keine Seriennummern persistiert werden.
   */
  const openDevice = useCallback((name, meta = {}) => {
    const trimmed = String(name || '').trim();
    if (!trimmed) return;

    /* Sofort im Ref, damit ein direkt folgendes navigate('result') den
       neuen Namen in die URL schreibt. */
    deviceNameRef.current = trimmed;

    setDeviceContext({
      name: trimmed,
      rawText: String(meta.rawText || '').slice(0, 2000),
      candidates: Array.isArray(meta.candidates) ? meta.candidates.slice(0, 8) : [],
    });
    setRecentScans((prev) => {
      const entry = { id: `${trimmed}-${Date.now()}`, name: trimmed, icon: 'smartphone', meta: 'Erkannt via Scan' };
      const withoutDupe = prev.filter((r) => r.name !== trimmed);
      return [entry, ...withoutDupe].slice(0, 5);
    });
  }, []);

  /* Nachträgliche Korrektur (ADR D9, Geräte-Gegenprobe): übernimmt den
     vom Assistenten vorgeschlagenen Namen und behält den Typenschild-Text. */
  const updateDevice = useCallback((name) => {
    const trimmed = String(name || '').trim();
    if (!trimmed) return;
    deviceNameRef.current = trimmed;
    setDeviceContext((prev) => ({ ...prev, name: trimmed }));
    setRecentScans((prev) => {
      const entry = { id: `${trimmed}-${Date.now()}`, name: trimmed, icon: 'smartphone', meta: 'Korrigiert' };
      const withoutDupe = prev.filter((r) => r.name !== trimmed);
      return [entry, ...withoutDupe].slice(0, 5);
    });
  }, []);

  const value = useMemo(
    () => ({
      screen,
      params,
      navigate,
      goBack,
      canonicalizeGuide,
      currentDevice,
      deviceContext,
      openDevice,
      updateDevice,
      recentScans,
      toast,
      showToast,
    }),
    [screen, params, navigate, goBack, canonicalizeGuide, currentDevice, deviceContext, openDevice, updateDevice, recentScans, toast, showToast]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within <AppProvider>');
  return ctx;
}
