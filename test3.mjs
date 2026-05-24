import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });

const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);

async function run() {
    const { data: latestOrder, error } = await supabase.from('orders').select('id, created_at').order('created_at', { ascending: false }).limit(5);
    console.log("Latest DB Order:", latestOrder);
    
    // Test today's date format 
    const startDate = new Date();
    startDate.setHours(0, 0, 0, 0);
    const endDate = new Date();
    endDate.setHours(23, 59, 59, 999);
    console.log(`Querying between ${startDate.toISOString()} and ${endDate.toISOString()}`);
    
    const { data: orders, error: err } = await supabase.from('orders').select('id, created_at').gte('created_at', startDate.toISOString()).lte('created_at', endDate.toISOString());
    console.log(`Orders found for today: ${orders?.length}`);

}
run();
