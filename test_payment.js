
import fs from 'fs';

const payload = fs.readFileSync('test_payload.json', 'utf8');

async function test() {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);
    try {
        console.log('Sending request...');
        const res = await fetch('https://cqhxonfryowaiicgwuac.supabase.co/functions/v1/create-payment', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: payload,
            signal: controller.signal
        });
        const text = await res.text();
        console.log('Status:', res.status);
        console.log('Response:', text);
    } catch (e) {
        if (e.name === 'AbortError') {
            console.error('Error: Request timed out');
        } else {
            console.error('Error:', e);
        }
    } finally {
        clearTimeout(timeout);
    }
}

test();
