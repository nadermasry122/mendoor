import { createContext, useContext, useSyncExternalStore } from 'react';

/*
 * ServicesContext — Zugriff auf die Kompositionswurzel (AppContainer).
 *
 * Komponenten kennen keine konkreten Service-Klassen, sondern holen sich
 * den Container und damit genau die Dienste und Zustände, die sie
 * brauchen. Das ist die React-seitige Form der Dependency Injection.
 */
export const ServicesContext = createContext(null);

export function useServiceContainer() {
  const container = useContext(ServicesContext);
  if (!container) throw new Error('useServiceContainer must be used within <AppProvider>');
  return container;
}

export function useServices() {
  return useServiceContainer().services;
}

/* Ampel genau eines Features — stabiler Snapshot pro Zustand. */
export function useFeatureStatus(featureId) {
  const { status } = useServiceContainer();
  return useSyncExternalStore(status.subscribe, () => status.get(featureId));
}

/* Gesamtbild aller Features (für die Statusübersicht). */
export function useFeatureStatuses() {
  const { status } = useServiceContainer();
  return useSyncExternalStore(status.subscribe, status.getSnapshot);
}
