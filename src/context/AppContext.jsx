import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { DEMO_DEVICE } from '../constants/content.js';

const AppContext = createContext(null);

/* ── URL-/History-Abbildung ─────────────────────────────────────────────
 * Die App bleibt eine Single-Page-Application, bekommt aber für jeden
 * internen Screen einen echten History-Eintrag. Dadurch führen Browser-
 * Zurück, Android-Back und iOS-Swipe innerhalb der App zurück, statt den
 * Tab zu schließen. Die Hash-Route ist serverseitig unkritisch: Der Worker
 * liefert immer dieselbe index.html aus.
 * ─────────────────────────────────────────────────────────────────────── */
const HASH_PREFIX = '#/';

function baseUrl() {
  return `${window.location.pathname}${window.location.search}`;
}

function urlFor(screen, params = {}) {
  const base = baseUrl();
  switch (screen) {
    case 'scanner':
      return `${base}${HASH_PREFIX}scanner`;
    case 'result':
      return `${base}${HASH_PREFIX}result`;
    case 'guides':
      return `${base}${HASH_PREFIX}guides`;
    case 'guideDetail':
      return `${base}${HASH_PREFIX}guide/${encodeURIComponent(params.guideId || '')}`;
    case 'inspirationDetail':
      return `${base}${HASH_PREFIX}inspiration/${encodeURIComponent(params.inspirationId || '')}`;
    case 'disposal':
      return `${base}${HASH_PREFIX}disposal`;
    case 'home':
    default:
      return base;
  }
}

function readRouteFromLocation() {
  if (typeof window === 'undefined') return { screen: 'home', params: {} };

  const raw = window.location.hash.replace(/^#\/?/, '');
  if (!raw) return { screen: 'home', params: {} };

  const [route, id] = raw.split('/');
  switch (route) {
    case 'scanner':
      return { screen: 'scanner', params: {} };
    case 'result':
      return { screen: 'result', params: {} };
    case 'guides':
      return { screen: 'guides', params: {} };
    case 'guide':
      return id ? { screen: 'guideDetail', params: { guideId: decodeURIComponent(id) } } : { screen: 'guides', params: {} };
    case 'inspiration':
      return id
        ? { screen: 'inspirationDetail', params: { inspirationId: decodeURIComponent(id) } }
        : { screen: 'home', params: {} };
    case 'disposal':
      return { screen: 'disposal', params: {} };
    default:
      return { screen: 'home', params: {} };
  }
}

function sameParams(a, b) {
  return JSON.stringify(a || {}) === JSON.stringify(b || {});
}

/*
 * Zentraler App-Zustand: Navigation (screenzustandsbasiert, aber mit
 * History-Einträgen), das aktuell gewählte Gerät, die letzten Scans und
 * der Toast.
 */
export function AppProvider({ children }) {
  const initialRouteRef = useRef(null);
  if (initialRouteRef.current === null) {
    const route = readRouteFromLocation();
    const existing = typeof window !== 'undefined' ? window.history.state : null;
    const depth = existing && existing.__mendooR ? Number(existing.depth) || 0 : 0;
    initialRouteRef.current = { ...route, depth };
    if (typeof window !== 'undefined') {
      window.history.replaceState(
        { __mendooR: true, screen: route.screen, params: route.params, depth },
        '',
        urlFor(route.screen, route.params)
      );
    }
  }

  const [screen, setScreen] = useState(initialRouteRef.current.screen);
  const [params, setParams] = useState(initialRouteRef.current.params);
  /* Gerätekontext (ADR D9): Name ist maßgeblich, dazu kommt der bereinigte
     Typenschild-Text aus dem Scan — nur im Speicher, nicht persistiert. */
  const [deviceContext, setDeviceContext] = useState({
    name: DEMO_DEVICE,
    rawText: '',
    candidates: [],
  });
  const currentDevice = deviceContext.name;
  const [recentScans, setRecentScans] = useState([]);
  const [toast, setToast] = useState(null);
  const toastTimer = useRef(null);

  const navigate = useCallback((next, nextParams = {}, options = {}) => {
    const replace = options.replace === true;
    const current = typeof window !== 'undefined' ? window.history.state : null;
    const currentDepth = current && current.__mendooR ? Number(current.depth) || 0 : 0;

    /* Doppelte Einträge durch wiederholtes Tippen auf dasselbe Ziel vermeiden. */
    if (!replace && current && current.__mendooR && current.screen === next && sameParams(current.params, nextParams)) {
      return;
    }

    const depth = replace ? currentDepth : currentDepth + 1;
    setParams(nextParams);
    setScreen(next);

    if (typeof window !== 'undefined') {
      const state = { __mendooR: true, screen: next, params: nextParams, depth };
      const method = replace ? 'replaceState' : 'pushState';
      window.history[method](state, '', urlFor(next, nextParams));
    }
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

  useEffect(() => {
    const applyRoute = (route) => {
      setScreen(route.screen);
      setParams(route.params || {});
    };

    const onPopState = (event) => {
      if (event.state && event.state.__mendooR && event.state.screen) {
        applyRoute({ screen: event.state.screen, params: event.state.params || {} });
      } else {
        applyRoute(readRouteFromLocation());
      }
    };

    const onHashChange = () => applyRoute(readRouteFromLocation());

    window.addEventListener('popstate', onPopState);
    window.addEventListener('hashchange', onHashChange);
    return () => {
      window.removeEventListener('popstate', onPopState);
      window.removeEventListener('hashchange', onHashChange);
    };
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
      currentDevice,
      deviceContext,
      openDevice,
      updateDevice,
      recentScans,
      toast,
      showToast,
    }),
    [screen, params, navigate, goBack, currentDevice, deviceContext, openDevice, updateDevice, recentScans, toast, showToast]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within <AppProvider>');
  return ctx;
}
