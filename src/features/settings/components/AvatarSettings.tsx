import { useState, useEffect } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Loader, Lock } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/features/auth/hooks";
import { useNavigate } from "react-router-dom";
import { useFunnelAvatars } from "@/hooks/useFunnelAvatars";

interface AvatarSettingsProps {
  avatarConfig: any;
  onUpdate: () => void;
}

export function AvatarSettings({ avatarConfig, onUpdate }: AvatarSettingsProps) {
  const { data: avatars, isLoading: avatarsLoading } = useFunnelAvatars();
  const [isLoading, setIsLoading] = useState(false);
  const [selectedAvatarId, setSelectedAvatarId] = useState(
    avatarConfig?.heygen_avatar_id || (avatars?.[0]?.id || 'Deborah_public_2_20240821')
  );
  const [isPaidUser, setIsPaidUser] = useState(false);
  const { user } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();

  useEffect(() => {
    checkSubscription();
  }, [user]);

  const checkSubscription = async () => {
    if (!user) return;
    
    const { data } = await supabase
      .from('usage_limits')
      .select('subscription_tier')
      .eq('user_id', user.id)
      .single();
    
    setIsPaidUser(data?.subscription_tier !== 'free');
  };

  const handleSaveAvatar = async () => {
    if (!user) return;
    
    setIsLoading(true);
    try {
      const selectedAvatar = avatars?.find(a => a.id === selectedAvatarId);
      
      // Update user_profiles
      const { error: profileError } = await supabase
        .from("user_profiles")
        .update({
          avatar_provider: 'heygen',
          heygen_avatar_id: selectedAvatarId,
        })
        .eq('user_id', user.id);

      if (profileError) throw profileError;

      // Also update user_avatars with thumbnail URL
      const { error: avatarError } = await supabase
        .from("user_avatars")
        .upsert({
          user_id: user.id,
          avatar_url: selectedAvatar?.thumbnail || null,
          avatar_type: 'heygen',
          status: 'active',
          config_json: {
            heygen_avatar_id: selectedAvatarId,
            avatar_name: selectedAvatar?.name
          }
        }, {
          onConflict: 'user_id'
        });

      if (avatarError) throw avatarError;

      toast({
        title: "Success",
        description: "Avatar updated successfully",
      });
      onUpdate();
    } catch (error) {
      console.error("Error updating avatar:", error);
      toast({
        title: "Error",
        description: "Failed to update avatar",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  if (avatarsLoading) {
    return (
      <Card className="p-6">
        <div className="flex items-center justify-center py-8">
          <Loader className="w-6 h-6 animate-spin" />
          <span className="ml-2">Loading avatars...</span>
        </div>
      </Card>
    );
  }

  const currentAvatar = avatars?.find(a => a.id === selectedAvatarId) || avatars?.[0];

  return (
    <Card className="p-6">
      <div className="space-y-6">
        <div>
          <h3 className="text-2xl font-semibold mb-2">Your AI Avatar</h3>
          <p className="text-sm text-muted-foreground">
            Choose the avatar that will represent your AI wellness companion during live sessions.
          </p>
        </div>

        {/* Avatar Preview */}
        <div className="flex justify-center">
          <div className="relative w-48 h-48 rounded-lg overflow-hidden ring-4 ring-primary/20 shadow-glow transition-transform hover:scale-105">
            <img
              src={currentAvatar?.thumbnail || '/avatars/deborah.png'}
              alt="Selected Avatar"
              className="w-full h-full object-cover"
            />
            <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-background/90 to-transparent p-3">
              <p className="text-sm font-medium text-center">
                {currentAvatar?.name || 'Avatar'}
              </p>
            </div>
          </div>
        </div>

        {/* Avatar Selector */}
        <div className="space-y-2">
          <Label htmlFor="avatar-select">Select Avatar</Label>
          <Select value={selectedAvatarId} onValueChange={setSelectedAvatarId} disabled={!avatars?.length}>
            <SelectTrigger id="avatar-select">
              <SelectValue placeholder="Choose an avatar" />
            </SelectTrigger>
            <SelectContent>
              {avatars?.map((avatar) => (
                <SelectItem key={avatar.id} value={avatar.id}>
                  {avatar.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Info Box */}
        <div className="p-4 bg-muted/50 rounded-lg">
          {isPaidUser ? (
            <p className="text-sm text-muted-foreground">
              💡 Choose from our collection of professional AI avatars for your live wellness sessions.
            </p>
          ) : (
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <Lock className="w-4 h-4 text-muted-foreground" />
                <p className="text-sm font-semibold">Full customization requires a paid subscription</p>
              </div>
              <p className="text-sm text-muted-foreground">
                Upgrade to unlock access to all HeyGen avatars and voices.
              </p>
            </div>
          )}
        </div>

        {/* Save Button */}
        <Button 
          onClick={handleSaveAvatar}
          disabled={isLoading || !selectedAvatarId}
          className="w-full"
        >
          {isLoading ? "Saving..." : "Save Avatar"}
        </Button>
        
        {/* Upgrade button for free users */}
        {!isPaidUser && (
          <Button 
            onClick={() => navigate('/pricing')}
            className="w-full"
            variant="outline"
          >
            Upgrade for More Features
          </Button>
        )}
      </div>
    </Card>
  );
}