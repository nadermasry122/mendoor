import { useMemo } from 'react';
import { buildDeviceSpecs } from '../lib/specs.js';
import { useAsyncData } from './useAsyncData.js';
import { useServices } from '../context/ServicesContext.jsx';

/*
 * Gerätedaten eines gescannten Geräts.
 *
 * Datenblattwerte (Displaydiagonale, Akkukapazität) liegen lokal vor und
 * stehen sofort zur Verfügung. Wikidata wird parallel geladen und ergänzt
 * Masse, Maße, Erscheinungsjahr und Hersteller. Fällt die Anfrage aus
 * (offline, Rate-Limit), bleibt die Seite vollständig nutzbar — dann
 * fehlen nur die Wikidata-Zeilen.
 */
export function useDeviceSpecs(device, classWeightG = 0) {
  const { specs } = useServices();
  const { status, data } = useAsyncData(() => specs.get(device), [device]);
  const remote = status === 'ready' ? data : null;

  return useMemo(
    () => buildDeviceSpecs(device, remote, classWeightG),
    [device, remote, classWeightG]
  );
}
