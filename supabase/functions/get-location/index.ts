import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
    // Handle CORS preflight
    if (req.method === 'OPTIONS') {
        return new Response('ok', { headers: corsHeaders });
    }

    try {
        // Fetch location data from ipapi.co
        const response = await fetch('https://ipapi.co/json/');
        
        if (!response.ok) {
            throw new Error(`ipapi.co returned status ${response.status}`);
        }

        const data = await response.json();

        return new Response(
            JSON.stringify(data),
            {
                status: 200,
                headers: { ...corsHeaders, 'Content-Type': 'application/json' }
            }
        );
    } catch (error) {
        console.error('[Get Location] Error:', error);
        
        // Return fallback data on error
        return new Response(
            JSON.stringify({
                country_code: 'MZ', // Default to Mozambique
                currency: 'MZN',
                error: error.message
            }),
            {
                status: 200, // Return 200 even on error with fallback
                headers: { ...corsHeaders, 'Content-Type': 'application/json' }
            }
        );
    }
});

