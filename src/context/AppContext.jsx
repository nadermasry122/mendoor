import { createContext, useContext, useEffect, useMemo, useSyncExternalStore } from 'react';
import { AppContainer } from '../core/AppContainer.js';
import { ServicesContext } from './ServicesContext.jsx';

/*
 * AppContext — React-Adapter über der Kernschicht.
 *
 * Die eigentliche Logik liegt in src/core (objektorientiert, ohne React):
 * NavigationService, DeviceSession, FeatureStatusStore, FeatureMonitor,
 * ToastService und die Dienste. Dieser Provider instanziiert die
 * Kompositionswurzel genau einmal, abonniert die Snapshots und stellt
 * den Komponenten die gewohnte API zur Verfügung.
 */
const AppContext = createContext(null);

/*
 * Die Kompositionswurzel lebt genau einmal pro Seite. Als Modul-Singleton,
 * damit auch ein React-StrictMode-Doppel-Mount oder ein HMR-Update keine
 * zweite Navigation (doppelte popstate-Listener) erzeugt.
 */
let containerSingleton = null;
function getContainer() {
  if (containerSingleton === null) {
    containerSingleton = new AppContainer({
      window: typeof window !== 'undefined' ? window : null,
    });
  }
  return containerSingleton;
}

export function AppProvider({ children }) {
  const container = getContainer();

  const route = useSyncExternalStore(container.navigation.subscribe, container.navigation.getSnapshot);
  const session = useSyncExternalStore(container.devices.subscribe, container.devices.getSnapshot);
  const toast = useSyncExternalStore(container.toast.subscribe, container.toast.getSnapshot);

  useEffect(() => {
    container.probeCurrentRoute();
  }, [container]);

  const value = useMemo(
    () => ({
      screen: route.screen,
      params: route.params,
      navigate: container.navigation.navigate,
      goBack: container.navigation.goBack,
      canonicalizeGuide: container.navigation.canonicalizeGuide,
      currentDevice: session.name,
      deviceClass: session.deviceClass,
      deviceContext: {
        name: session.name,
        rawText: session.rawText,
        candidates: session.candidates,
      },
      recentScans: session.recentScans,
      openDevice: container.openDevice,
      updateDevice: container.updateDevice,
      selectRecent: container.selectRecent,
      probeServices: container.probeServices,
      status: container.status,
      registry: container.registry,
      services: container.services,
      toast,
      showToast: container.toast.show,
    }),
    [route, session, toast, container]
  );

  return (
    <ServicesContext.Provider value={container}>
      <AppContext.Provider value={value}>{children}</AppContext.Provider>
    </ServicesContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within <AppProvider>');
  return ctx;
}
