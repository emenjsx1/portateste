
const ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImNxaHhvbmZyeW93YWlpY2d3dWFjIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjcxNjU5MTcsImV4cCI6MjA4Mjc0MTkxN30.wO3tjtNZ2LrY7oIRrz6ydBiaGNMlLL_Dq16GoZ61IvA';
const BASE_URL = 'https://cqhxonfryowaiicgwuac.supabase.co/functions/v1';

async function checkStatus(instanceName) {
    console.log(`Checking status for instance: ${instanceName}...`);
    try {
        const response = await fetch(`${BASE_URL}/whatsapp`, {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${ANON_KEY}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                action: 'check-status',
                instance_name: instanceName
            })
        });

        const result = await response.json();
        console.log(`Result for ${instanceName}:`, JSON.stringify(result, null, 2));
    } catch (error) {
        console.error(`Error checking ${instanceName}:`, error);
    }
}

async function runTests() {
    await checkStatus('PortaControl');
    await checkStatus('Global');
    await checkStatus('System');
}

runTests();
