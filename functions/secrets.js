/*
 * Secrets-Helfer des Workers.
 *
 * Liest ein Secret sowohl aus einem Secrets-Store-Binding (`{ get() }`)
 * als auch aus einem klassischen Worker-Secret (String). Dadurch bleibt
 * der Code unabhängig davon, ob der Wert im Secrets Store oder lokal
 * über `.dev.vars`/`wrangler secret put` gebunden ist.
 */
export async function readSecret(binding) {
  if (!binding) return '';
  if (typeof binding === 'string') return binding.trim();
  if (typeof binding === 'object' && typeof binding.get === 'function') {
    const value = await binding.get();
    return typeof value === 'string' ? value.trim() : '';
  }
  if (typeof binding === 'object' && typeof binding.value === 'string') {
    return binding.value.trim();
  }
  return '';
}

/* Request-Header für iFixit: Authorization nur setzen, wenn ein Schlüssel
   gebunden ist (Übergang bis zur Schlüsselpflicht bleibt so nutzbar). */
export async function ifixitHeaders(env) {
  const headers = { Accept: 'application/json' };
  const key = await readSecret(env && env.IFIXIT_API_KEY);
  if (key) headers.Authorization = `Bearer ${key}`;
  return headers;
}
