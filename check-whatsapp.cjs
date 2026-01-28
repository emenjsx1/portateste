
const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');

// Try to find the keys in .env
const env = fs.readFileSync('.env', 'utf8');
const urlMatch = env.match(/SUPABASE_URL=(.*)/);
const keyMatch = env.match(/SUPABASE_SERVICE_ROLE_KEY=(.*)/);

if (!urlMatch || !keyMatch) {
    console.log("Could not find SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env");
    process.exit(1);
}

const SUPABASE_URL = urlMatch[1].trim();
const SUPABASE_SERVICE_ROLE_KEY = keyMatch[1].trim();

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

async function checkInstances() {
    const { data, error } = await supabase
        .from('whatsapp_instances')
        .select('instance_name, status, phone_number, company_id');

    if (error) {
        console.error("Error fetching instances:", error);
        return;
    }

    console.log("--- WHATSAPP INSTANCES ---");
    data.forEach(inst => {
        const type = inst.company_id ? "Company" : "GLOBAL";
        console.log(`[${type}] Name: ${inst.instance_name} | Status: ${inst.status} | Phone: ${inst.phone_number || 'N/A'}`);
    });
    console.log("--------------------------");
}

checkInstances();
