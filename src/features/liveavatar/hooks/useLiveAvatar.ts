import { useState, useRef, useCallback, useEffect } from 'react';
import * as LivekitClient from 'livekit-client';
import { supabase } from '@/integrations/supabase/client';
import type { LiveAvatarConfig, LiveAvatarState } from '../types';
import { toast } from 'sonner';

export function useLiveAvatar(config: LiveAvatarConfig) {
  const [state, setState] = useState<LiveAvatarState>({
    status: 'idle',
    sessionId: null,
    error: null
  });

  const roomRef = useRef<LivekitClient.Room | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const firstSpeakCalledRef = useRef(false);

  const handleServerEvent = useCallback((event: any) => {
    console.log('📨 [LiveAvatar] Server event:', event.type, event);

    const eventType = event.type || '';
    
    // Handle speaking events
    if (eventType.includes('speak') || eventType.includes('Speaking')) {
      const isSpeaking = eventType.includes('start') || eventType.includes('Started');
      setState(prev => ({ ...prev, status: isSpeaking ? 'speaking' : 'connected' }));
      config.onSpeakingChange?.(isSpeaking);
      
      if (isSpeaking && !firstSpeakCalledRef.current) {
        config.onFirstSpeak?.();
        firstSpeakCalledRef.current = true;
      }
    }

    // Handle transcription events
    if (event.text && (eventType.includes('transcription') || eventType.includes('Transcript'))) {
      const speaker = eventType.includes('user') || eventType.includes('User') ? 'user' : 'avatar';
      config.onTranscription?.(event.text, speaker);
    }
  }, [config]);

  const handleTrackSubscribed = useCallback((
    track: LivekitClient.RemoteTrack,
    _publication: LivekitClient.RemoteTrackPublication,
    _participant: LivekitClient.RemoteParticipant
  ) => {
    console.log('📹 [LiveAvatar] Track subscribed:', track.kind);

    if (track.kind === LivekitClient.Track.Kind.Video && videoRef.current) {
      const mediaStream = new MediaStream([track.mediaStreamTrack]);
      videoRef.current.srcObject = mediaStream;
      videoRef.current.play().catch(err => {
        console.error('Video play error:', err);
      });
      console.log('✅ [LiveAvatar] Video ready');
    }
  }, []);

  const startSession = useCallback(async () => {
    try {
      console.log('🚀 [LiveAvatar] Starting session...');
      setState({ status: 'connecting', sessionId: null, error: null });
      firstSpeakCalledRef.current = false;

      // Create session via edge function
      const { data, error } = await supabase.functions.invoke('liveavatar-create-session', {
        body: {
          avatarId: config.avatarId,
          voiceId: config.voiceId,
          category: config.category,
          language: config.language || 'en-US'
        }
      });

      if (error || !data.success) {
        throw new Error(data?.error || error?.message || 'Failed to create session');
      }

      console.log('✅ [LiveAvatar] Session created:', data.sessionId);

      // Connect to LiveKit room
      const room = new LivekitClient.Room();

      // Listen for data events (server events)
      room.on(LivekitClient.RoomEvent.DataReceived, (payload: Uint8Array) => {
        try {
          const event = JSON.parse(new TextDecoder().decode(payload));
          handleServerEvent(event);
        } catch (e) {
          console.error('Failed to parse server event:', e);
        }
      });

      // Subscribe to tracks
      room.on(LivekitClient.RoomEvent.TrackSubscribed, handleTrackSubscribed);

      // Connect to room using LiveKit URL and client token
      await room.connect(data.livekitUrl, data.livekitClientToken);
      console.log('✅ [LiveAvatar] Connected to LiveKit room');

      roomRef.current = room;
      setState({
        status: 'connected',
        sessionId: data.sessionId,
        error: null
      });

    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : 'Failed to start session';
      console.error('❌ [LiveAvatar] Error:', errorMsg);
      setState({ status: 'error', sessionId: null, error: errorMsg });
      config.onError?.(errorMsg);
      toast.error('Connection Failed', { description: errorMsg });
    }
  }, [config, handleServerEvent, handleTrackSubscribed]);

  const sendCommand = useCallback((commandType: string, data?: any) => {
    if (!roomRef.current || !roomRef.current.localParticipant) {
      console.warn('Cannot send command: Room not connected');
      return;
    }

    const command = { type: commandType, ...data };
    console.log('📤 [LiveAvatar] Sending command:', commandType, data);

    const encoder = new TextEncoder();
    const encodedData = encoder.encode(JSON.stringify(command));
    roomRef.current.localParticipant.publishData(encodedData, { reliable: true });
  }, []);

  const endSession = useCallback(async () => {
    console.log('🛑 [LiveAvatar] Ending session...');

    if (roomRef.current) {
      await roomRef.current.disconnect();
      roomRef.current = null;
    }

    if (state.sessionId) {
      await supabase.functions.invoke('liveavatar-end-session', {
        body: { sessionId: state.sessionId }
      });
    }

    setState({ status: 'idle', sessionId: null, error: null });
    firstSpeakCalledRef.current = false;
    console.log('✅ [LiveAvatar] Session ended');
  }, [state.sessionId]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (roomRef.current) {
        endSession();
      }
    };
  }, []);

  return {
    state,
    videoRef,
    startSession,
    endSession,
    sendCommand,
    // Convenience methods
    speakText: (text: string) => sendCommand('avatar.speak_text', { text }),
    interrupt: () => sendCommand('avatar.interrupt'),
    startListening: () => sendCommand('avatar.start_listening'),
    stopListening: () => sendCommand('avatar.stop_listening')
  };
}
