'use client';

import { useEffect, useState, useCallback, useRef } from 'react';
import { supabase } from '@/lib/supabase';
import { usePOSStore } from '@/store/pos-store';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { AlertTriangle, Download, Trash2, CheckCircle2, ShieldAlert, Wifi } from 'lucide-react';

// 500MB Limit -> 90% is 450MB
const MAX_BYTES = 500 * 1024 * 1024;
const WARNING_THRESHOLD_BYTES = 450 * 1024 * 1024;

type WarningType = 'storage' | 'restricted' | null;

export default function DatabaseMonitor() {
    const isOnline = usePOSStore(state => state.isOnline);
    const clearCompletedOrders = usePOSStore(state => state.clearCompletedOrders);

    const [dbSize, setDbSize] = useState<number | null>(null);
    const [isOpen, setIsOpen] = useState(false);
    const [isExporting, setIsExporting] = useState(false);
    const [isWiping, setIsWiping] = useState(false);
    const [confirmText, setConfirmText] = useState('');
    const [wipeSuccess, setWipeSuccess] = useState(false);
    const [warningType, setWarningType] = useState<WarningType>(null);
    const hasShownRestricted = useRef(false);

    // ─── Health Check: Detect 402 (service restricted / egress exceeded) ─────
    const checkServiceHealth = useCallback(async (): Promise<boolean> => {
        try {
            // Make a minimal query to detect if Supabase is returning 402
            const { error } = await supabase.from('menu_items').select('id', { count: 'exact', head: true });

            if (error) {
                const errorMsg = (error.message || '').toLowerCase();
                const errorCode = (error as any)?.code || '';
                const errorStatus = (error as any)?.status || (error as any)?.statusCode || 0;

                // Supabase returns 402 or specific messages when service is restricted
                if (
                    errorStatus === 402 ||
                    errorCode === '402' ||
                    errorMsg.includes('service is restricted') ||
                    errorMsg.includes('quota') ||
                    errorMsg.includes('exceeded') ||
                    errorMsg.includes('fair use') ||
                    errorMsg.includes('egress')
                ) {
                    return false; // Service restricted
                }
            }
            return true; // Service healthy
        } catch {
            return true; // Network error, not a restriction issue
        }
    }, []);

    // ─── Combined Check: Service health + DB size ────────────────────────────
    useEffect(() => {
        if (!isOnline) return;

        const runChecks = async () => {
            // 1. Check if service is restricted (402 / egress exceeded)
            const isHealthy = await checkServiceHealth();

            if (!isHealthy) {
                setWarningType('restricted');
                if (!hasShownRestricted.current) {
                    setIsOpen(true);
                    hasShownRestricted.current = true;
                }
                return; // No point checking DB size if service is down
            }

            // 2. Check database storage size
            try {
                const { data, error } = await supabase.rpc('get_db_size_bytes');
                if (error) return; // RPC missing — silently skip

                if (data !== null) {
                    const size = Number(data);
                    setDbSize(size);

                    if (size >= WARNING_THRESHOLD_BYTES) {
                        setWarningType('storage');
                        const hasSeenWarning = sessionStorage.getItem('db_warning_seen');
                        if (!hasSeenWarning) {
                            setIsOpen(true);
                            sessionStorage.setItem('db_warning_seen', 'true');
                        }
                    }
                }
            } catch {
                // Silently skip
            }
        };

        runChecks();
        // Check every 5 minutes instead of 30 so we catch issues faster
        const interval = setInterval(runChecks, 5 * 60 * 1000);
        return () => clearInterval(interval);
    }, [isOnline, checkServiceHealth]);

    // ─── Also detect 402 on every Supabase request via response intercepting ─
    useEffect(() => {
        if (!isOnline) return;

        // Listen for fetch responses that return 402
        const originalFetch = window.fetch;
        window.fetch = async (...args) => {
            const response = await originalFetch(...args);

            // Check if this is a Supabase request that returned 402
            const url = typeof args[0] === 'string' ? args[0] : (args[0] as Request)?.url || '';
            if (url.includes('supabase') && response.status === 402) {
                setWarningType('restricted');
                if (!hasShownRestricted.current) {
                    setIsOpen(true);
                    hasShownRestricted.current = true;
                }
            }

            return response;
        };

        return () => {
            window.fetch = originalFetch;
        };
    }, [isOnline]);

    const handleExportAll = async () => {
        setIsExporting(true);
        try {
            let allOrders: any[] = [];
            let from = 0;
            const limit = 1000;
            let hasMore = true;

            while (hasMore) {
                const { data, error } = await supabase
                    .from('orders')
                    .select('id, total, created_at, order_type, payment_method')
                    .range(from, from + limit - 1)
                    .order('created_at', { ascending: false });

                if (error || !data || data.length === 0) {
                    hasMore = false;
                } else {
                    allOrders.push(...data);
                    from += limit;
                    if (data.length < limit) hasMore = false;
                }
            }

            if (allOrders.length === 0) {
                alert('No orders found to export.');
                setIsExporting(false);
                return;
            }

            let csvContent = "Order ID,Date,Time,Order Type,Payment Method,Total Amount (INR)\n";
            
            allOrders.forEach(order => {
                const dateObj = new Date(order.created_at || order.timestamp);
                const dateStr = dateObj.toLocaleDateString();
                const timeStr = dateObj.toLocaleTimeString();
                const type = (order.order_type || 'Takeaway').replace('_', ' ').toUpperCase();
                const method = (order.payment_method || 'Cash').toUpperCase();
                const total = Number(order.total).toFixed(2);
                
                csvContent += `"${order.id}","${dateStr}","${timeStr}","${type}","${method}","${total}"\n`;
            });

            const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
            const url = URL.createObjectURL(blob);
            const link = document.createElement("a");
            link.setAttribute("href", url);
            link.setAttribute("download", `spicy_queen_FULL_DB_BACKUP_${new Date().getTime()}.csv`);
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            
        } catch (err) {
            console.error('Export Failed:', err);
            alert('Export failed. Check console for details.');
        } finally {
            setIsExporting(false);
        }
    };

    const handleWipeDatabase = async () => {
        if (confirmText.trim().toUpperCase() !== 'CONFIRM') return;
        
        setIsWiping(true);
        try {
            // Try RPC first (server-side function)
            const { error: rpcError } = await supabase.rpc('reset_business_data');
            
            if (rpcError) {
                // Fallback: direct deletes with a filter (PostgREST requires a WHERE clause)
                console.warn('RPC failed, falling back to direct deletes:', rpcError.message);
                const { error: e1 } = await supabase.from('order_items').delete().neq('id', 0);
                if (e1) { alert('Failed to wipe order_items: ' + e1.message); return; }
                const { error: e2 } = await supabase.from('orders').delete().neq('id', '00000000-0000-0000-0000-000000000000');
                if (e2) { alert('Failed to wipe orders: ' + e2.message); return; }
                const { error: e3 } = await supabase.from('kitchen_tickets').delete().neq('id', '');
                if (e3) { alert('Failed to wipe kitchen_tickets: ' + e3.message); return; }
            }

            clearCompletedOrders();
            setWipeSuccess(true);
            setDbSize(0);
            
            setTimeout(() => {
                setIsOpen(false);
                setWipeSuccess(false);
                setConfirmText('');
            }, 3000);
            
        } catch (err) {
            console.error('Wipe Error:', err);
            alert('A network error occurred while wiping.');
        } finally {
            setIsWiping(false);
        }
    };

    return (
        <Dialog open={isOpen} onOpenChange={setIsOpen}>
            <DialogContent className="max-w-md w-[95vw] border-red-200 shadow-xl shadow-red-500/10">
                <DialogHeader>
                    <DialogTitle className="flex items-center text-red-600">
                        {warningType === 'restricted' ? (
                            <>
                                <ShieldAlert className="w-5 h-5 mr-2" />
                                🚨 Supabase Service Restricted!
                            </>
                        ) : (
                            <>
                                <AlertTriangle className="w-5 h-5 mr-2" />
                                Database Capacity Warning
                            </>
                        )}
                    </DialogTitle>
                    <DialogDescription className="text-slate-600">
                        {warningType === 'restricted' ? (
                            <>
                                <span className="block bg-red-50 border border-red-200 text-red-700 p-3 rounded-lg text-sm font-medium mb-2">
                                    Your Supabase free tier has exceeded its <strong>Egress (bandwidth) limit</strong>. 
                                    All API requests are returning <strong>402 errors</strong> and your POS is currently <strong>non-functional online</strong>.
                                </span>
                                <span className="block text-xs text-slate-500 space-y-1">
                                    <span className="block">• <strong>What happened:</strong> Too much data was transferred out of the database this billing cycle (over 5GB limit).</span>
                                    <span className="block">• <strong>Deleting data won&apos;t help</strong> — egress is cumulative bandwidth, not storage.</span>
                                    <span className="block">• <strong>Fix options:</strong> Wait for the billing cycle to reset (check your Supabase dashboard), or upgrade your plan.</span>
                                    <span className="block mt-2 font-medium text-amber-600">⏳ Your app will continue working offline via IndexedDB until service resumes.</span>
                                </span>
                            </>
                        ) : (
                            <>
                                Your Supabase free tier database is reaching its maximum limit of 500MB! 
                                <br/><br/>
                                <strong>Current Size:</strong> {dbSize ? (dbSize / (1024 * 1024)).toFixed(2) : '--'} MB / 500 MB
                                <br/>
                                <span className="block w-full bg-slate-100 h-2 rounded-full mt-2 overflow-hidden">
                                    <span 
                                        className={`block h-full ${dbSize && dbSize >= WARNING_THRESHOLD_BYTES ? 'bg-red-500' : 'bg-amber-500'}`} 
                                        style={{ width: `${Math.min(100, (dbSize || 0) / MAX_BYTES * 100)}%` }} 
                                    />
                                </span>
                            </>
                        )}
                    </DialogDescription>
                </DialogHeader>

                <div className="py-2 space-y-4 border-t border-b border-slate-100 my-2">
                    {wipeSuccess ? (
                        <div className="bg-emerald-50 text-emerald-700 p-4 rounded-lg flex items-center justify-center flex-col text-center">
                            <CheckCircle2 className="w-8 h-8 mb-2" />
                            <p className="font-bold">Database Wiped Successfully!</p>
                            <p className="text-xs mt-1">Starting fresh...</p>
                        </div>
                    ) : warningType === 'restricted' ? (
                        <div className="space-y-3">
                            <a
                                href="https://supabase.com/dashboard"
                                target="_blank"
                                rel="noopener noreferrer"
                                className="block w-full text-center bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-2.5 px-4 rounded-md text-sm transition-colors"
                            >
                                <Wifi className="w-4 h-4 mr-2 inline" />
                                Open Supabase Dashboard
                            </a>
                            <p className="text-[10px] text-slate-500 text-center">
                                Check your Usage page to see when the billing cycle resets, or upgrade your plan.
                            </p>
                        </div>
                    ) : (
                        <>
                            <div className="space-y-2">
                                <h4 className="text-sm font-semibold text-slate-800">1. Backup Your Data</h4>
                                <Button 
                                    variant="outline" 
                                    className="w-full border-indigo-200 text-indigo-700 hover:bg-indigo-50"
                                    onClick={handleExportAll}
                                    disabled={isExporting || isWiping}
                                >
                                    <Download className={`w-4 h-4 mr-2 ${isExporting ? 'animate-bounce' : ''}`} />
                                    {isExporting ? 'Generating Large CSV...' : 'Export Complete History (CSV)'}
                                </Button>
                                <p className="text-[10px] text-slate-500 text-center">
                                    Downloads all active orders to a CSV file.
                                </p>
                            </div>

                            <div className="space-y-2 pt-2 border-t border-red-100">
                                <h4 className="text-sm font-semibold text-red-700">2. Emergency Reset</h4>
                                <p className="text-xs text-red-500/80 mb-2">
                                    This will irrevocably delete ALL ORDERS from the database, giving you a completely fresh start.
                                </p>
                                <div className="space-y-2">
                                    <input 
                                        type="text" 
                                        placeholder='Type CONFIRM here' 
                                        className="w-full border border-red-200 rounded-md px-3 py-2 text-sm focus:ring-red-500 focus:border-red-500 outline-none"
                                        value={confirmText}
                                        onChange={(e) => setConfirmText(e.target.value)}
                                        disabled={isWiping}
                                    />
                                    <Button 
                                        variant="default"
                                        className="w-full bg-red-600 hover:bg-red-700 text-white font-bold"
                                        disabled={confirmText.trim().toUpperCase() !== 'CONFIRM' || isWiping || isExporting}
                                        onClick={handleWipeDatabase}
                                    >
                                        <Trash2 className="w-4 h-4 mr-2" />
                                        {isWiping ? 'Wiping Database...' : 'Permanently Delete All Orders'}
                                    </Button>
                                </div>
                            </div>
                        </>
                    )}
                </div>

                <DialogFooter>
                    <Button variant="ghost" onClick={() => setIsOpen(false)} disabled={isWiping}>
                        Dismiss for now
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
