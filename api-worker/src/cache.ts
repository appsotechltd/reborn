// Small JSON cache on the Workers Cache API (the Go API used Redis for these).

const keyURL = (key: string) => `https://cache.reborn.internal/${encodeURIComponent(key)}`;

export async function getJSON<T>(key: string): Promise<T | undefined> {
  try {
    const r = await caches.default.match(keyURL(key));
    return r ? ((await r.json()) as T) : undefined;
  } catch {
    return undefined;
  }
}

export async function setJSON(key: string, v: unknown, ttlS: number): Promise<void> {
  try {
    await caches.default.put(
      keyURL(key),
      new Response(JSON.stringify(v), { headers: { "content-type": "application/json", "cache-control": `max-age=${ttlS}` } }),
    );
  } catch {
    /* caching is best effort */
  }
}

export async function del(key: string): Promise<void> {
  try {
    await caches.default.delete(keyURL(key));
  } catch {
    /* best effort */
  }
}

/** Returns the cached value for key, or computes, caches and returns it. */
export async function cached<T>(key: string, ttlS: number, fn: () => Promise<T>): Promise<T> {
  const hit = await getJSON<T>(key);
  if (hit !== undefined) return hit;
  const v = await fn();
  await setJSON(key, v, ttlS);
  return v;
}
