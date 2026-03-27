'use client';

import { useState } from 'react';
import { usePOSStore } from '@/store/pos-store';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Plus, Printer } from 'lucide-react';

import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

export default function AdminView() {
    const { menuItems, addMenuItem, toggleMenuItemAvailability, printerEnabled, togglePrinter, kitchenPrinterEnabled, toggleKitchenPrinter, hotelName, hotelAddress, setHotelName, setHotelAddress, printerPaperSize, setPrinterPaperSize } = usePOSStore();
    const [isAddOpen, setIsAddOpen] = useState(false);

    const [newItemName, setNewItemName] = useState('');
    const [newItemCategory, setNewItemCategory] = useState('');
    const [newItemPrice, setNewItemPrice] = useState('');

    const handleAddItem = (e: React.FormEvent) => {
        e.preventDefault();
        if (!newItemName || !newItemCategory || !newItemPrice) return;

        addMenuItem({
            name: newItemName,
            category: newItemCategory,
            price: parseFloat(newItemPrice),
            is_available: true,
        });

        setNewItemName('');
        setNewItemCategory('');
        setNewItemPrice('');
        setIsAddOpen(false);
    };

    return (
        <div className="space-y-4 sm:space-y-6">
            <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-4 sm:p-6">
                <div className="flex flex-col gap-4 sm:gap-6">
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                            <div className={`p-2.5 rounded-lg ${printerEnabled ? 'bg-emerald-100' : 'bg-slate-100'}`}>
                                <Printer className={`w-5 h-5 ${printerEnabled ? 'text-emerald-600' : 'text-slate-400'}`} />
                            </div>
                            <div>
                                <h3 className="font-semibold text-slate-800 text-sm sm:text-base">Receipt Printing</h3>
                                <p className="text-xs sm:text-sm text-slate-500">
                                    {printerEnabled ? 'Bills will be printed after each order' : 'Orders will complete without printing'}
                                </p>
                            </div>
                        </div>
                        <Switch
                            checked={printerEnabled}
                            onCheckedChange={togglePrinter}
                            className="data-[state=checked]:bg-emerald-500"
                        />
                    </div>
                    
                    <div className="w-full h-px bg-slate-100" />
                    
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                            <div className={`p-2.5 rounded-lg ${kitchenPrinterEnabled ? 'bg-emerald-100' : 'bg-slate-100'}`}>
                                <Printer className={`w-5 h-5 ${kitchenPrinterEnabled ? 'text-emerald-600' : 'text-slate-400'}`} />
                            </div>
                            <div>
                                <h3 className="font-semibold text-slate-800 text-sm sm:text-base">KOT Printing</h3>
                                <p className="text-xs sm:text-sm text-slate-500">
                                    {kitchenPrinterEnabled ? 'Kitchen tickets will pair to bluetooth after billing' : 'Orders sent without kitchen BT printing'}
                                </p>
                            </div>
                        </div>
                        <Switch
                            checked={kitchenPrinterEnabled}
                            onCheckedChange={toggleKitchenPrinter}
                            className="data-[state=checked]:bg-emerald-500"
                        />
                    </div>
                    
                    <div className="w-full h-px bg-slate-100" />
                    
                    <div className="flex flex-col gap-3">
                        <div className="flex flex-col gap-1">
                            <Label className="text-sm font-semibold text-slate-800">Hotel Name</Label>
                            <Input 
                                value={hotelName} 
                                onChange={(e) => setHotelName(e.target.value)} 
                                placeholder="e.g. SPICY QUEEN"
                                className="font-mono text-sm"
                            />
                        </div>
                        <div className="flex flex-col gap-1">
                            <Label className="text-sm font-semibold text-slate-800">Hotel Address</Label>
                            <Input 
                                value={hotelAddress} 
                                onChange={(e) => setHotelAddress(e.target.value)} 
                                placeholder="e.g. kondalampatty About round salem"
                                className="font-mono text-xs"
                            />
                            <p className="text-[10px] text-slate-500 mt-1">This information will appear at the top of printed receipts.</p>
                        </div>
                        <div className="flex flex-col gap-1">
                            <Label className="text-sm font-semibold text-slate-800">Printer Paper Size</Label>
                            <Select value={printerPaperSize} onValueChange={(val: '58mm' | '80mm') => setPrinterPaperSize(val)}>
                                <SelectTrigger className="w-full sm:w-[180px]">
                                    <SelectValue placeholder="Select paper size" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="58mm">58mm (Narrow)</SelectItem>
                                    <SelectItem value="80mm">80mm (Wide)</SelectItem>
                                </SelectContent>
                            </Select>
                            <p className="text-[10px] text-slate-500 mt-1">Adjusts the text wrapping and dashed lines for standard thermal printers.</p>
                        </div>
                    </div>
                </div>
            </div>

            {/* Menu Management */}
            <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-3 sm:p-6 flex flex-col">
            <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-3 mb-4 sm:mb-6">
                <div>
                    <h2 className="text-xl sm:text-2xl font-bold text-slate-800">Menu Management</h2>
                    <p className="text-slate-500 text-xs sm:text-sm">Add or modify items, update pricing, and toggle availability.</p>
                </div>

                <Dialog open={isAddOpen} onOpenChange={setIsAddOpen}>
                    <DialogTrigger asChild>
                        <Button className="bg-slate-800 hover:bg-slate-900 text-white text-sm w-full sm:w-auto">
                            <Plus className="w-4 h-4 mr-2" /> Add New Item
                        </Button>
                    </DialogTrigger>
                    <DialogContent className="sm:max-w-[425px] w-[calc(100vw-2rem)]">
                        <DialogHeader>
                            <DialogTitle>Add Menu Item</DialogTitle>
                        </DialogHeader>
                        <form onSubmit={handleAddItem} className="space-y-4 py-4">
                            <div className="space-y-2">
                                <Label htmlFor="name">Item Name</Label>
                                <Input id="name" value={newItemName} onChange={e => setNewItemName(e.target.value)} placeholder="e.g. Garlic Bread" required />
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="category">Category</Label>
                                <Input id="category" value={newItemCategory} onChange={e => setNewItemCategory(e.target.value)} placeholder="e.g. Starters" required />
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="price">Price (₹)</Label>
                                <Input id="price" type="number" step="0.01" min="0" value={newItemPrice} onChange={e => setNewItemPrice(e.target.value)} placeholder="e.g. 4.99" required />
                            </div>
                            <Button type="submit" className="w-full bg-emerald-600 hover:bg-emerald-700">Save Item</Button>
                        </form>
                    </DialogContent>
                </Dialog>
            </div>

            <div className="border rounded-md overflow-x-auto scrollbar-hide">
                <Table className="min-w-[500px]">
                    <TableHeader className="bg-slate-50 sticky top-0">
                        <TableRow>
                            <TableHead className="font-semibold text-slate-700 text-xs sm:text-sm">Item Name</TableHead>
                            <TableHead className="font-semibold text-slate-700 text-xs sm:text-sm">Category</TableHead>
                            <TableHead className="font-semibold text-slate-700 text-xs sm:text-sm">Price</TableHead>
                            <TableHead className="font-semibold text-slate-700 text-xs sm:text-sm w-[100px] sm:w-[150px] text-center">In Stock</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {menuItems.map((item) => (
                            <TableRow key={item.id}>
                                <TableCell className="font-medium text-slate-800 text-xs sm:text-sm">{item.name}</TableCell>
                                <TableCell className="text-slate-500 text-xs sm:text-sm">{item.category}</TableCell>
                                <TableCell className="text-slate-800 text-xs sm:text-sm">₹{Number(item.price).toFixed(2)}</TableCell>
                                <TableCell className="text-center">
                                    <Switch
                                        checked={item.is_available}
                                        onCheckedChange={() => toggleMenuItemAvailability(item.id)}
                                        className="data-[state=checked]:bg-emerald-500"
                                    />
                                </TableCell>
                            </TableRow>
                        ))}
                        {menuItems.length === 0 && (
                            <TableRow>
                                <TableCell colSpan={4} className="h-24 text-center text-slate-500">
                                    No menu items found.
                                </TableCell>
                            </TableRow>
                        )}
                    </TableBody>
                </Table>
            </div>
        </div>
        </div>
    );
}
