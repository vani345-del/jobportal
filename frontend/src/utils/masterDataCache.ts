/**
 * Master Data Cache Utility
 * 
 * In-memory cache for filtered master data (job roles, companies)
 * with TTL (Time To Live) support.
 */

interface CacheEntry<T> {
    data: T;
    timestamp: number;
}

class MasterDataCache {
    private cache: Map<string, CacheEntry<any>>;
    private readonly TTL: number = 5 * 60 * 1000; // 5 minutes in milliseconds

    constructor() {
        this.cache = new Map();
    }

    /**
     * Generate cache key from industry IDs
     */
    generateKey(industryIds: number[]): string {
        if (industryIds.length === 0) {
            return 'all';
        }
        // Create a copy before sorting to avoid mutating the original array
        return [...industryIds].sort((a, b) => a - b).join(',');
    }

    /**
     * Get cached data if available and not expired
     */
    get<T>(key: string): T | null {
        const entry = this.cache.get(key);

        if (!entry) {
            return null;
        }

        // Check if entry has expired
        if (Date.now() - entry.timestamp > this.TTL) {
            this.cache.delete(key);
            return null;
        }

        return entry.data as T;
    }

    /**
     * Store data in cache with current timestamp
     */
    set<T>(key: string, data: T): void {
        this.cache.set(key, {
            data,
            timestamp: Date.now()
        });
    }

    /**
     * Delete specific cache entry
     */
    delete(key: string): void {
        this.cache.delete(key);
    }

    /**
     * Clear all cache entries
     */
    clear(): void {
        this.cache.clear();
    }

    /**
     * Get cache size
     */
    size(): number {
        return this.cache.size;
    }
}

// Export singleton instance
export const masterDataCache = new MasterDataCache();
