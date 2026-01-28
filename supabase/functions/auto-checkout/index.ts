import { serve } from 'https://deno.land/std@0.190.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    )

    // Call the auto-checkout function
    const { data, error } = await supabase.rpc('auto_checkout_visitors')

    if (error) {
      console.error('Error executing auto-checkout:', error)
      return new Response(
        JSON.stringify({ 
          success: false, 
          error: error.message,
          details: error 
        }),
        { 
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }, 
          status: 500 
        }
      )
    }

    const checkedOutVisitors = data || []
    
    console.log(`Auto-checkout completed: ${checkedOutVisitors.length} visitors checked out`)

    // Log details and send notifications for checked out visitors
    if (checkedOutVisitors.length > 0) {
      for (const visitor of checkedOutVisitors) {
        console.log(`- ${visitor.visitor_name} from ${visitor.company_name} (checked in for ${visitor.hours_checked_in?.toFixed(2)} hours)`)
        
        // Get company_id from visitor record
        try {
          const { data: visitorData } = await supabase
            .from('visitors')
            .select('company_id')
            .eq('id', visitor.visitor_id)
            .single()
          
          if (visitorData?.company_id) {
            // Send notification for auto checkout
            await supabase.functions.invoke('send-visitor-notifications', {
              body: {
                visitor_id: visitor.visitor_id,
                event_type: 'check_out',
                company_id: visitorData.company_id
              }
            })
          }
        } catch (notifError) {
          console.error(`Failed to send notification for visitor ${visitor.visitor_id}:`, notifError)
          // Continue even if notification fails
        }
      }
    }

    return new Response(
      JSON.stringify({ 
        success: true, 
        checked_out_count: checkedOutVisitors.length,
        visitors: checkedOutVisitors
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )

  } catch (error: any) {
    console.error('Error:', error)
    return new Response(
      JSON.stringify({ error: error.message }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 500 }
    )
  }
})


