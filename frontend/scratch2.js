const { createClient } = require('@supabase/supabase-js');
require('dotenv').config({ path: './.env.local' });
const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
async function test() {
  const { data, error } = await supabase.from('sessions').select('*').limit(1);
  console.log("sessions table:", error ? error.message : "Exists!");
  const { data: data2, error: error2 } = await supabase.from('recent_searches').select('*').limit(1);
  console.log("recent_searches table:", error2 ? error2.message : "Exists!");
}
test();
