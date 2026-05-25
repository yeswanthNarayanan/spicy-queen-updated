'use client';

import { useEffect, useRef, useCallback } from 'react';
import { supabase } from '@/lib/supabase';
import { usePOSStore } from '@/store/pos-store';
import type { RealtimeChannel } from '@supabase/supabase-js';

/**
 * Subscribes to Supabase Realtime for menu_items, orders, and kitchen_tickets.
 * Also sets up a 30-second polling fallback to catch any missed events.
 * Realtime callbacks are debounced to avoid fetch storms during rapid billing.
 * Mount this hook ONCE (in SyncStatus).
 */
export function useRealtimeSync() {
    const channelRef = useRef<RealtimeChannel | null>(null);
    const pollingRef = useRef<ReturnType<typeof setInterval> | null>(null);

    // Debounced fetch helpers — if multiple realtime events fire within 500ms,
    // only one fetch is triggered (prevents fetch storms during fast billing)
    const menuTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const ordersTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const kitchenTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    const debouncedFetchMenu = useCallback(() => {
        if (menuTimerRef.current) clearTimeout(menuTimerRef.current);
        menuTimerRef.current = setTimeout(() => {
            usePOSStore.getState().fetchMenuFromSupabase();
        }, 500);
    }, []);

    const debouncedFetchOrders = useCallback(() => {
        if (ordersTimerRef.current) clearTimeout(ordersTimerRef.current);
        ordersTimerRef.current = setTimeout(() => {
            usePOSStore.getState().fetchOrdersFromSupabase();
        }, 500);
    }, []);

    const debouncedFetchKitchen = useCallback(() => {
        if (kitchenTimerRef.current) clearTimeout(kitchenTimerRef.current);
        kitchenTimerRef.current = setTimeout(() => {
            usePOSStore.getState().fetchKitchenTicketsFromSupabase();
        }, 500);
    }, []);

    useEffect(() => {
        const channel = supabase
            .channel('pos-realtime')
            .on(
                'postgres_changes',
                { event: '*', schema: 'public', table: 'menu_items' },
                () => { debouncedFetchMenu(); }
            )
            .on(
                'postgres_changes',
                { event: '*', schema: 'public', table: 'orders' },
                () => { debouncedFetchOrders(); }
            )
            .on(
                'postgres_changes',
                { event: '*', schema: 'public', table: 'kitchen_tickets' },
                () => { debouncedFetchKitchen(); }
            )
            .subscribe((status) => {
                console.log('[Realtime] Channel status:', status);
            });

        channelRef.current = channel;

        // Polling fallback every 30s — flush queue first, then fetch
        // menu + kitchen tickets only (orders are write-only from POS)
        pollingRef.current = setInterval(() => {
            if (navigator.onLine) {
                usePOSStore.getState().flushOfflineQueue().finally(() => {
                    usePOSStore.getState().fetchMenuFromSupabase();
                    usePOSStore.getState().fetchKitchenTicketsFromSupabase();
                });
            }
        }, 30_000);

        return () => {
            if (channelRef.current) {
                supabase.removeChannel(channelRef.current);
                channelRef.current = null;
            }
            if (pollingRef.current) {
                clearInterval(pollingRef.current);
                pollingRef.current = null;
            }
            // Clean up debounce timers
            if (menuTimerRef.current) clearTimeout(menuTimerRef.current);
            if (ordersTimerRef.current) clearTimeout(ordersTimerRef.current);
            if (kitchenTimerRef.current) clearTimeout(kitchenTimerRef.current);
        };
    }, [debouncedFetchMenu, debouncedFetchOrders, debouncedFetchKitchen]);
}
