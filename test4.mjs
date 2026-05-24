import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });

const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);

async function run() {
    const startDate = new Date();
    startDate.setHours(0, 0, 0, 0);
    const endDate = new Date();
    endDate.setHours(23, 59, 59, 999);

    // Exact same query as DashboardView
    const { data, error } = await supabase.from('orders').select(`
        id, 
        total, 
        created_at, 
        order_type, 
        payment_method,
        items:order_items(name:menu_item_name, quantity, price:price_at_time)
    `).gte('created_at', startDate.toISOString()).lte('created_at', endDate.toISOString());

    if (error) {
        console.log("ERROR:", error);
        return;
    }

    console.log(`Total orders: ${data.length}`);
    data.forEach(o => {
        console.log(`Order ${o.id.slice(0,8)}... | Total: ${o.total} | Items: ${o.items.length}`);
        o.items.forEach(item => {
            console.log(`  - ${item.name} x${item.quantity} @ ${item.price}`);
        });
    });
}
run();
