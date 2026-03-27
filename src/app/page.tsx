'use client';

import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { SyncStatus } from '@/components/pos/SyncStatus';
import POSView from '@/components/pos/POSView';
import AdminView from '@/components/pos/AdminView';
import DashboardView from '@/components/pos/DashboardView';
import SalesSummaryView from '@/components/pos/SalesSummaryView';
import KitchenView from '@/components/pos/KitchenView';
import { LayoutDashboard, Settings, ShoppingCart, BarChart3, ChefHat } from 'lucide-react';

export default function Home() {
    return (
        <div className="h-full flex flex-col bg-slate-50 overflow-hidden">
            {/* Header */}
            <header className="bg-white border-b border-slate-200 px-3 sm:px-6 py-2 sm:py-3 flex items-center justify-between shrink-0 shadow-sm z-10">
                <div className="flex items-center space-x-2">
                    <img src="/logo.png" alt="Spicy Queen" className="w-6 h-6 sm:w-8 sm:h-8 rounded object-cover" />
                    <h1 className="text-base sm:text-xl font-bold text-slate-800 tracking-tight">Spicy Queen</h1>
                </div>
                <SyncStatus />
            </header>

            {/* Main Content — scrollable on mobile, locked viewport on tablet/desktop */}
            <div className="flex-1 flex flex-col min-h-0 overflow-auto md:overflow-hidden">
                <Tabs defaultValue="pos" className="flex-1 flex flex-col min-h-0 overflow-auto md:overflow-hidden">
                    {/* Tab Navigation */}
                    <div className="flex justify-center py-2 sm:py-3 shrink-0 bg-slate-50 sticky top-0 z-[5] md:static">
                        <TabsList className="grid w-full max-w-[480px] sm:max-w-xl grid-cols-5 bg-slate-200">
                            <TabsTrigger value="pos" className="text-[10px] sm:text-sm data-[state=active]:bg-white data-[state=active]:text-emerald-700 data-[state=active]:shadow-sm">
                                <ShoppingCart className="w-3 h-3 sm:w-4 sm:h-4 mr-1 sm:mr-2" />
                                POS
                            </TabsTrigger>
                            <TabsTrigger value="kitchen" className="text-[9px] sm:text-sm data-[state=active]:bg-white data-[state=active]:text-emerald-700 data-[state=active]:shadow-sm">
                                <ChefHat className="w-3 h-3 sm:w-4 sm:h-4 mr-1 sm:mr-2" />
                                Chef
                            </TabsTrigger>
                            <TabsTrigger value="dashboard" className="text-[9px] sm:text-sm data-[state=active]:bg-white data-[state=active]:text-emerald-700 data-[state=active]:shadow-sm">
                                <LayoutDashboard className="w-3 h-3 sm:w-4 sm:h-4 mr-1 sm:mr-2" />
                                Dash
                            </TabsTrigger>
                            <TabsTrigger value="sales" className="text-[9px] sm:text-sm data-[state=active]:bg-white data-[state=active]:text-emerald-700 data-[state=active]:shadow-sm">
                                <BarChart3 className="w-3 h-3 sm:w-4 sm:h-4 mr-1 sm:mr-2" />
                                Sales
                            </TabsTrigger>
                            <TabsTrigger value="admin" className="text-[9px] sm:text-sm data-[state=active]:bg-white data-[state=active]:text-emerald-700 data-[state=active]:shadow-sm">
                                <Settings className="w-3 h-3 sm:w-4 sm:h-4 mr-1 sm:mr-2" />
                                Admin
                            </TabsTrigger>
                        </TabsList>
                    </div>

                    {/* Tab Content — fills the rest */}
                    <TabsContent value="pos" className="flex-1 mt-0 outline-none flex min-h-0 px-2 sm:px-4 pb-2 sm:pb-4">
                        <POSView />
                    </TabsContent>
                    <TabsContent value="kitchen" className="flex-1 mt-0 outline-none overflow-y-auto min-h-0 relative">
                        <KitchenView />
                    </TabsContent>
                    <TabsContent value="dashboard" className="flex-1 mt-0 outline-none overflow-y-auto px-2 sm:px-4 pb-4 min-h-0">
                        <DashboardView />
                    </TabsContent>
                    <TabsContent value="sales" className="flex-1 mt-0 outline-none overflow-y-auto px-2 sm:px-4 pb-4 min-h-0">
                        <SalesSummaryView />
                    </TabsContent>
                    <TabsContent value="admin" className="flex-1 mt-0 outline-none overflow-y-auto px-2 sm:px-4 pb-4 min-h-0">
                        <AdminView />
                    </TabsContent>
                </Tabs>
            </div>
        </div>
    );
}
