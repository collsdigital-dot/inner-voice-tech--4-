import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    console.log('[LiveAvatarOptions] Fetching options...');
    
    const LIVEAVATAR_API_KEY = Deno.env.get('LIVEAVATAR_API_KEY');
    if (!LIVEAVATAR_API_KEY) {
      throw new Error('LIVEAVATAR_API_KEY not configured');
    }

    const { type } = await req.json(); // 'avatars' or 'voices'
    
    let endpoint = '';
    if (type === 'avatars') {
      endpoint = 'https://api.liveavatar.com/v1/avatars/public';
    } else if (type === 'voices') {
      endpoint = 'https://api.liveavatar.com/v1/voices';
    } else {
      throw new Error('Invalid type. Use "avatars" or "voices"');
    }
    
    console.log(`[LiveAvatarOptions] Fetching ${type} from LiveAvatar API`);
    
    const response = await fetch(endpoint, {
      method: 'GET',
      headers: {
        'X-API-KEY': LIVEAVATAR_API_KEY,
        'Accept': 'application/json',
      }
    });
    
    if (!response.ok) {
      const errorText = await response.text();
      console.error(`[LiveAvatarOptions] API error (${response.status}):`, errorText);
      throw new Error(`LiveAvatar API returned ${response.status}: ${errorText}`);
    }
    
    const responseData = await response.json();
    
    // Check API response code
    if (responseData.code !== 100) {
      console.error(`[LiveAvatarOptions] API returned error code:`, responseData);
      throw new Error(`LiveAvatar API error: ${responseData.message || 'Unknown error'}`);
    }
    
    console.log(`[LiveAvatarOptions] Successfully fetched ${type} from LiveAvatar`);
    
    return new Response(
      JSON.stringify({
        success: true,
        data: responseData.data
      }),
      { 
        headers: { 
          ...corsHeaders,
          'Content-Type': 'application/json' 
        }
      }
    );
  } catch (error) {
    console.error('[LiveAvatarOptions] Error:', error);
    return new Response(
      JSON.stringify({ 
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error occurred' 
      }),
      { 
        status: 500,
        headers: { 
          ...corsHeaders,
          'Content-Type': 'application/json' 
        }
      }
    );
  }
});
