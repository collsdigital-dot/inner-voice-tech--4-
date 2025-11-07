import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      throw new Error('No authorization header');
    }

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_ANON_KEY') ?? '',
      { global: { headers: { Authorization: authHeader } } }
    );

    const { data: { user }, error: userError } = await supabase.auth.getUser();
    if (userError || !user) {
      throw new Error('Unauthorized');
    }

    const { feature } = await req.json();

    // Get current limits
    const { data: currentLimits, error: fetchError } = await supabase
      .from('usage_limits')
      .select('*')
      .eq('user_id', user.id)
      .single();

    if (fetchError) {
      throw fetchError;
    }

    // Increment the appropriate counter
    const updates: any = {};
    if (feature === 'text_chat') {
      updates.text_chats_used = currentLimits.text_chats_used + 1;
    } else if (feature === 'live_demo') {
      updates.live_demos_used = currentLimits.live_demos_used + 1;
    }

    const { data: updatedLimits, error: updateError } = await supabase
      .from('usage_limits')
      .update(updates)
      .eq('user_id', user.id)
      .select()
      .single();

    if (updateError) {
      throw updateError;
    }

    return new Response(
      JSON.stringify(updatedLimits),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Error incrementing usage:', error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : 'Unknown error' }),
      { 
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      }
    );
  }
});
