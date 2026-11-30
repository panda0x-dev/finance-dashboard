interface CacheEntry<T> {
  value: T;
  expiresAt: number;
  staleUntil: number;
}

/**
 * Zero-dependency In-Memory LRU + Stale-While-Revalidate (SWR) Cache
 * with automatic in-flight Promise deduplication to shield upstream
 * Binance & Yahoo Finance endpoints from rate limits.
 */
export class SwrMemoryCache {
  private readonly store = new Map<string, CacheEntry<unknown>>();
  private readonly inflight = new Map<string, Promise<unknown>>();
  private readonly maxEntries: number;

  constructor(maxEntries = 512) {
    this.maxEntries = maxEntries;
  }

  public async getOrFetch<T>(
    key: string,
    ttlMs: number,
    staleGraceMs: number,
    fetcher: () => Promise<T>
  ): Promise<T> {
    const now = Date.now();
    const existing = this.store.get(key) as CacheEntry<T> | undefined;

    if (existing) {
      // Touch key for LRU ordering
      this.store.delete(key);
      this.store.set(key, existing);

      if (now < existing.expiresAt) {
        return existing.value;
      }

      if (now < existing.staleUntil) {
        // Serve stale immediately and revalidate asynchronously in background
        this.triggerRevalidate(key, ttlMs, staleGraceMs, fetcher);
        return existing.value;
      }
    }

    return this.fetchDeduped(key, ttlMs, staleGraceMs, fetcher, existing?.value);
  }

  public peek<T>(key: string): T | undefined {
    const entry = this.store.get(key) as CacheEntry<T> | undefined;
    return entry?.value;
  }

  public set<T>(key: string, value: T, ttlMs: number, staleGraceMs = ttlMs * 4): void {
    const now = Date.now();
    if (this.store.has(key)) {
      this.store.delete(key);
    } else if (this.store.size >= this.maxEntries) {
      const oldestKey = this.store.keys().next().value;
      if (oldestKey !== undefined) {
        this.store.delete(oldestKey);
      }
    }
    this.store.set(key, {
      value,
      expiresAt: now + ttlMs,
      staleUntil: now + ttlMs + staleGraceMs,
    });
  }

  private triggerRevalidate<T>(
    key: string,
    ttlMs: number,
    staleGraceMs: number,
    fetcher: () => Promise<T>
  ): void {
    if (this.inflight.has(key)) return;
    void this.fetchDeduped(key, ttlMs, staleGraceMs, fetcher).catch(() => {
      // Background revalidation errors safely retain existing stale entry
    });
  }

  private async fetchDeduped<T>(
    key: string,
    ttlMs: number,
    staleGraceMs: number,
    fetcher: () => Promise<T>,
    fallbackOnError?: T
  ): Promise<T> {
    const active = this.inflight.get(key) as Promise<T> | undefined;
    if (active) return active;

    const promise = (async () => {
      try {
        const fresh = await fetcher();
        this.set(key, fresh, ttlMs, staleGraceMs);
        return fresh;
      } catch (err) {
        if (fallbackOnError !== undefined) {
          return fallbackOnError;
        }
        throw err;
      } finally {
        this.inflight.delete(key);
      }
    })();

    this.inflight.set(key, promise);
    return promise;
  }
}

export const globalMarketCache = new SwrMemoryCache(1024);
