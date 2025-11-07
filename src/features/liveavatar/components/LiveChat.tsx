import { useState, useEffect, useCallback, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Card } from '@/components/ui/card';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { Loader2, Volume2, Clock, Mic, MicOff, StopCircle, PhoneOff, AlertCircle, ArrowLeft } from 'lucide-react';
import { useLiveAvatar } from '../hooks/useLiveAvatar';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/features/auth';

interface Transcript {
  id: string;
  speaker: 'user' | 'avatar';
  text: string;
  timestamp: number;
}

interface LiveChatProps {
  topicId: string;
  topicTitle: string;
  voiceId?: string;
  category: 'mental_health' | 'life_coaching' | 'business' | 'relationships';
  onClose: () => void;
  maxDuration?: number;
}

export function LiveChat({ 
  topicId, 
  topicTitle, 
  voiceId, 
  category, 
  onClose,
  maxDuration 
}: LiveChatProps) {
  const { user } = useAuth();
  const [transcripts, setTranscripts] = useState<Transcript[]>([]);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [sessionDuration, setSessionDuration] = useState(0);
  const [isMuted, setIsMuted] = useState(false);
  const [showEndConfirm, setShowEndConfirm] = useState(false);
  const [userProfile, setUserProfile] = useState<any>(null);
  const transcriptEndRef = useRef<HTMLDivElement>(null);
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  // Load user profile for avatar settings
  useEffect(() => {
    const loadProfile = async () => {
      if (!user) return;
      
      const { data } = await supabase
        .from('user_profiles')
        .select('*')
        .eq('user_id', user.id)
        .single();
      
      if (data) {
        setUserProfile(data);
      }
    };
    
    loadProfile();
  }, [user]);

  const handleTranscription = useCallback((text: string, speaker: 'user' | 'avatar' = 'avatar') => {
    const newTranscript: Transcript = {
      id: crypto.randomUUID(),
      speaker,
      text,
      timestamp: Date.now()
    };
    
    setTranscripts(prev => [...prev, newTranscript]);
    
    // Auto-scroll to latest
    setTimeout(() => {
      transcriptEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, 100);
  }, []);

  const {
    state,
    videoRef,
    startSession,
    endSession,
    interrupt,
  } = useLiveAvatar({
    avatarId: userProfile?.liveavatar_id || 'Angela-inblackskirt-20220820',
    voiceId: voiceId || userProfile?.liveavatar_voice_id,
    category,
    language: userProfile?.avatar_language || 'en-US',
    onSpeakingChange: (speaking) => setIsSpeaking(speaking),
    onFirstSpeak: () => {
      console.log('[LiveChat] Avatar spoke for the first time');
    },
    onTranscription: (text, speaker) => {
      console.log('[LiveChat] Transcription received:', speaker, text);
      handleTranscription(text, speaker);
    },
    onError: (error) => {
      console.error('[LiveChat] Error:', error);
    }
  });

  // Start session when profile is loaded
  useEffect(() => {
    if (userProfile && state.status === 'idle') {
      console.log('[LiveChat] Starting session...');
      startSession();
    }
  }, [userProfile, state.status, startSession]);

  // Session timer
  useEffect(() => {
    if (state.status === 'connected' || state.status === 'speaking') {
      timerRef.current = setInterval(() => {
        setSessionDuration(prev => {
          const newDuration = prev + 1;
          
          // Check max duration
          if (maxDuration && newDuration >= maxDuration) {
            console.log('[LiveChat] Max duration reached');
            handleEndSession();
          }
          
          return newDuration;
        });
      }, 1000);
      
      return () => {
        if (timerRef.current) {
          clearInterval(timerRef.current);
        }
      };
    }
  }, [state.status, maxDuration]);

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const toggleMute = useCallback(() => {
    // This would control the microphone track
    // For now, just toggle state
    setIsMuted(prev => !prev);
    console.log('[LiveChat] Mute toggled:', !isMuted);
  }, [isMuted]);

  const handleInterrupt = useCallback(() => {
    console.log('[LiveChat] Interrupting avatar...');
    interrupt();
  }, [interrupt]);

  const handleEndSession = useCallback(async () => {
    console.log('[LiveChat] Ending session...');
    setShowEndConfirm(false);
    
    try {
      // Save transcripts to database
      if (state.sessionId && transcripts.length > 0 && user) {
        await supabase.from('live_session_transcripts').insert(
          transcripts.map((t, index) => ({
            session_id: state.sessionId,
            user_id: user.id,
            speaker: t.speaker,
            content: t.text,
            timestamp_offset_ms: t.timestamp,
            turn_index: index
          }))
        );
      }
      
      // End the session
      await endSession();
      
      // Close the component
      onClose();
    } catch (error) {
      console.error('[LiveChat] Error ending session:', error);
      // Still close even if there's an error
      onClose();
    }
  }, [state.sessionId, transcripts, sessionDuration, endSession, onClose, user]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
      }
      endSession();
    };
  }, [endSession]);

  if (!userProfile) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="w-12 h-12 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* Header */}
      <div className="border-b bg-card">
        <div className="container mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Button variant="ghost" size="icon" onClick={() => setShowEndConfirm(true)}>
              <ArrowLeft className="w-5 h-5" />
            </Button>
            <div>
              <h1 className="text-xl font-semibold">{topicTitle}</h1>
              <p className="text-sm text-muted-foreground">Live Session</p>
            </div>
          </div>
          
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2 text-sm font-medium">
              <Clock className="w-4 h-4" />
              {formatTime(sessionDuration)}
            </div>
            
            <Button
              variant="outline"
              size="icon"
              onClick={toggleMute}
              title={isMuted ? 'Unmute' : 'Mute'}
            >
              {isMuted ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
            </Button>
            
            <Button
              variant="outline"
              size="icon"
              onClick={handleInterrupt}
              title="Interrupt Avatar"
              disabled={!isSpeaking}
            >
              <StopCircle className="w-4 h-4" />
            </Button>
            
            <Button
              variant="destructive"
              onClick={() => setShowEndConfirm(true)}
              className="gap-2"
            >
              <PhoneOff className="w-4 h-4" />
              End Call
            </Button>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 container mx-auto px-4 py-6 grid lg:grid-cols-3 gap-6">
        {/* Video Display */}
        <div className="lg:col-span-2">
          <Card className="relative aspect-video bg-gradient-to-br from-primary/20 to-secondary/20 overflow-hidden">
            {/* Connecting Overlay */}
            {state.status === 'connecting' && (
              <div className="absolute inset-0 bg-background/90 backdrop-blur-sm z-50 flex flex-col items-center justify-center">
                <Loader2 className="w-12 h-12 animate-spin text-primary mb-4" />
                <h3 className="text-xl font-semibold">Connecting to your AI coach...</h3>
                <p className="text-muted-foreground">Setting up the live session</p>
              </div>
            )}

            {/* Error State */}
            {state.status === 'error' && (
              <div className="absolute inset-0 bg-background flex flex-col items-center justify-center p-8">
                <AlertCircle className="w-16 h-16 text-destructive mb-4" />
                <h3 className="text-xl font-semibold mb-2">Connection Failed</h3>
                <p className="text-muted-foreground mb-6">{state.error}</p>
                <div className="flex gap-3">
                  <Button onClick={startSession}>Try Again</Button>
                  <Button variant="outline" onClick={onClose}>Back to Dashboard</Button>
                </div>
              </div>
            )}

            {/* Video Element */}
            <video
              ref={videoRef}
              autoPlay
              playsInline
              className="w-full h-full object-cover"
            />
            
            {/* Speaking Indicator */}
            {isSpeaking && state.status === 'connected' && (
              <div className="absolute bottom-4 left-4 bg-primary/90 text-primary-foreground px-3 py-1.5 rounded-full flex items-center gap-2 animate-in fade-in slide-in-from-bottom-2">
                <Volume2 className="w-4 h-4 animate-pulse" />
                <span className="text-sm font-medium">AI is speaking...</span>
              </div>
            )}

            {/* Muted Indicator */}
            {isMuted && (
              <div className="absolute top-4 right-4 bg-destructive/90 text-destructive-foreground px-3 py-1.5 rounded-full flex items-center gap-2">
                <MicOff className="w-4 h-4" />
                <span className="text-sm font-medium">Muted</span>
              </div>
            )}
          </Card>
        </div>

        {/* Transcript Sidebar */}
        <div className="lg:col-span-1">
          <Card className="h-full flex flex-col">
            <div className="p-4 border-b">
              <h2 className="font-semibold">Conversation</h2>
              <p className="text-sm text-muted-foreground">Real-time transcript</p>
            </div>
            
            <ScrollArea className="flex-1 p-4">
              <div className="space-y-4">
                {transcripts.length === 0 && (
                  <div className="text-center text-muted-foreground text-sm py-8">
                    Start speaking to begin the conversation...
                  </div>
                )}
                
                {transcripts.map((t) => (
                  <div
                    key={t.id}
                    className={`flex ${t.speaker === 'user' ? 'justify-end' : 'justify-start'}`}
                  >
                    <div
                      className={`max-w-[85%] p-3 rounded-lg ${
                        t.speaker === 'user'
                          ? 'bg-primary text-primary-foreground'
                          : 'bg-muted'
                      }`}
                    >
                      <p className="text-xs font-medium mb-1 opacity-70">
                        {t.speaker === 'user' ? 'You' : 'AI Coach'}
                      </p>
                      <p className="text-sm">{t.text}</p>
                    </div>
                  </div>
                ))}
                <div ref={transcriptEndRef} />
              </div>
            </ScrollArea>
          </Card>
        </div>
      </div>

      {/* End Session Confirmation Dialog */}
      <AlertDialog open={showEndConfirm} onOpenChange={setShowEndConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>End Live Session?</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to end this session? Your conversation transcript will be saved.
              <div className="mt-3 text-sm font-medium">
                Session duration: {formatTime(sessionDuration)}
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Continue Session</AlertDialogCancel>
            <AlertDialogAction onClick={handleEndSession} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              End Session
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
