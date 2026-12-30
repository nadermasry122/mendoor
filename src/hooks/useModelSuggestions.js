import { useEffect, useRef, useState } from 'react';
import { classifyModelSuggestions } from '../lib/search.js';

/*
 * Live-Modellprüfung für die manuelle Eingabe.
 *
 * Die Suche wird entprellt und bei jeder neuen Eingabe abgebrochen, damit
 * langsame Antworten keine veralteten Vorschläge einblenden. Die Einordnung
 * (exakt / ähnlich / keine) liegt in der Core-nahen Suchlogik; dieser Hook
 * kapselt nur Debounce, Abbruch und den Ladezustand.
 */
export function useModelSuggestions(
  query,
  suggest,
  { delayMs = 300, minLength = 2 } = {}
) {
  const suggestRef = useRef(suggest);
  suggestRef.current = suggest;

  const [state, setState] = useState({
    status: 'idle',
    query: '',
    match: 'none',
    suggestions: [],
  });

  useEffect(() => {
    const clean = typeof query === 'string' ? query.trim().replace(/\s+/g, ' ') : '';
    if (clean.length < minLength || typeof suggestRef.current !== 'function') {
      setState({ status: 'idle', query: clean, match: 'none', suggestions: [] });
      return undefined;
    }

    let cancelled = false;
    const controller = new AbortController();
    setState({ status: 'loading', query: clean, match: 'none', suggestions: [] });

    const timer = setTimeout(async () => {
      try {
        const results = await suggestRef.current(clean, { signal: controller.signal });
        if (cancelled) return;
        setState({
          status: 'ready',
          query: clean,
          ...classifyModelSuggestions(clean, results),
        });
      } catch {
        if (cancelled) return;
        setState({ status: 'error', query: clean, match: 'none', suggestions: [] });
      }
    }, delayMs);

    return () => {
      cancelled = true;
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, delayMs, minLength]);

  return state;
}
