import { get, set, del } from 'idb-keyval';
import type { StateStorage } from 'zustand/middleware';

// ─── IndexedDB Storage Adapter for Zustand ──────────────────────────────────
// Uses idb-keyval to store state in IndexedDB instead of localStorage.
// This gives us hundreds of MBs to GBs of storage vs 5-10 MB with localStorage.
// ─────────────────────────────────────────────────────────────────────────────

export const idbStorage: StateStorage = {
    getItem: async (name: string): Promise<string | null> => {
        const value = await get<string>(name);
        return value ?? null;
    },
    setItem: async (name: string, value: string): Promise<void> => {
        await set(name, value);
    },
    removeItem: async (name: string): Promise<void> => {
        await del(name);
    },
};

// ─── One-Time Migration: localStorage → IndexedDB ───────────────────────────
// Call this once on app boot to migrate any existing localStorage data.
// After migration, the localStorage copy is removed to free space.
// ─────────────────────────────────────────────────────────────────────────────

export async function migrateLocalStorageToIDB(key: string): Promise<void> {
    if (typeof window === 'undefined') return;

    try {
        const localData = localStorage.getItem(key);
        if (localData) {
            // Check if IndexedDB already has this key
            const idbData = await get<string>(key);
            if (!idbData) {
                // Migrate: copy localStorage data to IndexedDB
                await set(key, localData);
                console.log(`[Migration] Migrated "${key}" from localStorage to IndexedDB`);
            }
            // Remove localStorage copy to free space
            localStorage.removeItem(key);
            console.log(`[Migration] Cleaned up localStorage key "${key}"`);
        }
    } catch (err) {
        console.error('[Migration] Failed to migrate localStorage to IndexedDB:', err);
        // Non-fatal: the app will continue working with whatever storage has data
    }
}
