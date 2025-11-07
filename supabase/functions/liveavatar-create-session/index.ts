import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

function getSystemPromptForCategory(category: string): string {
  const prompts: Record<string, string> = {
    'mental_health': 'You are a compassionate and empathetic mental health counselor. Listen actively, ask thoughtful questions, and provide supportive guidance. Always maintain a warm, non-judgmental tone.',
    'life_coaching': 'You are an experienced life coach focused on helping people achieve their goals and unlock their potential. Ask powerful questions, challenge limiting beliefs, and provide actionable strategies.',
    'business': 'You are a knowledgeable business strategy advisor. Provide practical insights on business growth, management, and decision-making. Focus on actionable advice and real-world solutions.',
    'relationships': 'You are a relationship counselor specializing in communication and connection. Help users navigate their relationships with empathy, offering practical tools for better understanding and communication.',
    'general-wellness': 'You are a friendly wellness coach. Help users with general wellbeing, stress management, and personal growth. Keep the conversation positive and encouraging.'
  };
  
  return prompts[category] || prompts['general-wellness'];
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    console.log('[LiveAvatar] Creating session...');
    
    const LIVEAVATAR_API_KEY = Deno.env.get('LIVEAVATAR_API_KEY');
    if (!LIVEAVATAR_API_KEY) {
      throw new Error('LIVEAVATAR_API_KEY not configured');
    }

    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      throw new Error('No authorization header');
    }

    // Get request body
    const { avatarId, voiceId, category, language = 'en-US' } = await req.json();
    
    console.log('[LiveAvatar] Request received:', {
      avatarId,
      voiceId: voiceId || 'default',
      category,
      language
    });

    // Initialize backend client and resolve user early (used for context caching)
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseKey);
    const jwt = authHeader.replace('Bearer ', '');
    const { data: { user } } = await supabase.auth.getUser(jwt);

    // Validate avatar_id is a UUID; if not, pick the first public avatar as fallback
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    let validAvatarId = avatarId;
    if (!uuidRegex.test(avatarId)) {
      console.log('[LiveAvatar] Invalid avatar ID format, fetching fallback public avatar...');
      const avatarListResponse = await fetch('https://api.liveavatar.com/v1/avatars/public?page=1&page_size=1', {
        headers: { 'X-API-KEY': LIVEAVATAR_API_KEY, 'Accept': 'application/json' }
      });
      if (!avatarListResponse.ok) {
        const txt = await avatarListResponse.text();
        throw new Error(`Failed to fetch public avatars: ${avatarListResponse.status} - ${txt}`);
      }
      const avatarListData = await avatarListResponse.json();
      validAvatarId = avatarListData?.data?.results?.[0]?.id || validAvatarId;
      console.log('[LiveAvatar] Using avatar:', validAvatarId);
    }

    // Ensure a context exists (API requires avatar_persona.context_id)
    const contextName = `Wellness-${category || 'general-wellness'}`;
    let contextId: string | null = null;

    if (user) {
      const { data: profile } = await supabase
        .from('user_profiles')
        .select('liveavatar_context_id')
        .eq('user_id', user.id)
        .maybeSingle();
      contextId = profile?.liveavatar_context_id ?? null;
    }

    // Try to find existing context by name on provider side first (avoids duplicate errors)
    if (!contextId) {
      try {
        const listResp = await fetch('https://api.liveavatar.com/v1/contexts?page=1&page_size=100', {
          method: 'GET',
          headers: { 'X-API-KEY': LIVEAVATAR_API_KEY, 'Accept': 'application/json' }
        });
        if (listResp.ok) {
          const listData = await listResp.json();
          const existing = listData?.data?.results?.find((c: any) => c?.name === contextName);
          if (existing?.id) {
            contextId = existing.id;
            console.log('[LiveAvatar] Reusing existing context by name:', contextId);
          }
        }
      } catch (e) {
        console.warn('[LiveAvatar] Failed to list contexts, will try to create:', e);
      }
    }

    if (!contextId) {
      console.log('[LiveAvatar] Creating context for category:', category);
      const contextResp = await fetch('https://api.liveavatar.com/v1/contexts', {
        method: 'POST',
        headers: { 'X-API-KEY': LIVEAVATAR_API_KEY, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: contextName,
          prompt: getSystemPromptForCategory(category),
          opening_text: 'Hi! I am your AI wellness companion. How can I help you today?'
        })
      });

      if (!contextResp.ok) {
        // If name already exists, fetch it and reuse instead of failing
        const txt = await contextResp.text();
        try {
          const parsed = JSON.parse(txt);
          const msg = parsed?.message || '';
          if (contextResp.status === 400 && msg.includes('Context with this name already exists')) {
            const retryList = await fetch('https://api.liveavatar.com/v1/contexts?page=1&page_size=100', {
              headers: { 'X-API-KEY': LIVEAVATAR_API_KEY, 'Accept': 'application/json' }
            });
            const retryData = await retryList.json();
            const match = retryData?.data?.results?.find((c: any) => c?.name === contextName);
            if (match?.id) {
              contextId = match.id;
              console.log('[LiveAvatar] Found existing context after conflict:', contextId);
            }
          } else {
            throw new Error(`Failed to create context: ${contextResp.status} - ${txt}`);
          }
        } catch (_) {
          throw new Error(`Failed to create context: ${contextResp.status} - ${txt}`);
        }
      } else {
        const contextData = await contextResp.json();
        const ctxId = contextData?.data?.id || contextData?.id;
        if (!ctxId) {
          throw new Error(`Failed to parse context id: ${JSON.stringify(contextData)}`);
        }
        contextId = ctxId;
        console.log('[LiveAvatar] Context created:', contextId);
      }

      // Cache on user profile for reuse
      if (user && contextId) {
        await supabase
          .from('user_profiles')
          .update({ liveavatar_context_id: contextId })
          .eq('user_id', user.id);
      }
    }

    // Only include voice when it looks like a UUID coming from the Voices API
    const includeVoice = !!voiceId && uuidRegex.test(voiceId);

    // Step 1: Create session token with LiveAvatar API (context-based persona)
    const requestBody: any = {
      mode: 'FULL',
      avatar_id: validAvatarId,
      avatar_persona: {
        context_id: contextId,
        ...(includeVoice ? { voice_id: voiceId } : {})
      }
    };

    console.log('[LiveAvatar] Step 1: Creating token with payload:', JSON.stringify(requestBody));

    const tokenResponse = await fetch('https://api.liveavatar.com/v1/sessions/token', {
      method: 'POST',
      headers: {
        'X-API-KEY': LIVEAVATAR_API_KEY,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(requestBody)
    });

    if (!tokenResponse.ok) {
      const errorText = await tokenResponse.text();
      console.error('[LiveAvatar] Token API error:', tokenResponse.status, errorText);
      throw new Error(`LiveAvatar API error: ${tokenResponse.status} - ${errorText}`);
    }

    const tokenData = await tokenResponse.json();
    
    // Check API response code
    if (tokenData.code !== 100) {
      console.error('[LiveAvatar] API returned error code:', tokenData);
      throw new Error(`LiveAvatar API error: ${tokenData.message || 'Unknown error'}`);
    }

    const sessionToken = tokenData.data.session_token;
    const sessionId = tokenData.data.session_id;
    console.log('[LiveAvatar] Token created, session_id:', sessionId);

    // Step 2: Start the session
    console.log('[LiveAvatar] Step 2: Starting session...');
    
    const startResponse = await fetch('https://api.liveavatar.com/v1/sessions/start', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${sessionToken}`,
        'Accept': 'application/json'
      }
    });

    if (!startResponse.ok) {
      const errorText = await startResponse.text();
      console.error('[LiveAvatar] Start API error:', startResponse.status, errorText);
      throw new Error(`LiveAvatar start error: ${startResponse.status} - ${errorText}`);
    }

    const startData = await startResponse.json();
    
    // Check API response code
    if (startData.code !== 100) {
      console.error('[LiveAvatar] Start API returned error code:', startData);
      throw new Error(`LiveAvatar start error: ${startData.message || 'Unknown error'}`);
    }

    console.log('[LiveAvatar] Session started successfully');

    if (user) {
      // Store session in database
      await supabase.from('liveavatar_sessions').insert({
        user_id: user.id,
        session_id: sessionId,
        avatar_id: validAvatarId,
        voice_id: includeVoice ? voiceId : null,
        category: category,
        status: 'active'
      });
    }

    return new Response(
      JSON.stringify({
        success: true,
        sessionId: sessionId,
        sessionToken: sessionToken,
        livekitUrl: startData.data.livekit_url,
        livekitClientToken: startData.data.livekit_client_token,
        maxSessionDuration: startData.data.max_session_duration,
        wsUrl: startData.data.ws_url
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      }
    );

  } catch (error) {
    console.error('[LiveAvatar] Error:', error);
    return new Response(
      JSON.stringify({
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error'
      }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      }
    );
  }
});
