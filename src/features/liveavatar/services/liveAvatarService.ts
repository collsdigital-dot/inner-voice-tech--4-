import { supabase } from '@/integrations/supabase/client';
import { AvatarOption } from '@/config/avatarConfig';

/**
 * Fetch available LiveAvatar avatars from the platform
 */
export async function fetchLiveAvatars(): Promise<AvatarOption[]> {
  try {
    console.log('[LiveAvatarService] Fetching avatars from LiveAvatar API...');
    
    // For now, return static list - will be replaced with API call when documentation is available
    // TODO: Implement actual LiveAvatar API call once endpoint documentation is provided
    
    const staticAvatars: AvatarOption[] = [
      {
        id: 'Angela-inblackskirt-20220820',
        name: 'Angela',
        gender: 'female',
        thumbnail: 'https://files2.heygen.ai/avatar/v3/3b4e464bf15f4194b082be0e631354c6_46860/preview_target.webp',
        description: 'Professional wellness coach',
        supportedLanguages: ['en-US', 'es-ES', 'fr-FR'],
        defaultVoiceId: 'shimmer'
      },
      {
        id: 'Wayne_20240711',
        name: 'Wayne',
        gender: 'male',
        thumbnail: 'https://files2.heygen.ai/avatar/v3/a5e80d0e51234e6e93e1ae8b85ddca4f_46860/preview_target.webp',
        description: 'Experienced life coach',
        supportedLanguages: ['en-US', 'es-ES', 'de-DE'],
        defaultVoiceId: 'alloy'
      }
    ];

    console.log(`[LiveAvatarService] Returning ${staticAvatars.length} avatars`);
    return staticAvatars;
    
  } catch (error) {
    console.error('[LiveAvatarService] Error fetching avatars:', error);
    throw error;
  }
}

/**
 * Helper function to get avatar thumbnail URL
 */
export function getAvatarThumbnail(avatars: AvatarOption[], avatarId: string): string {
  const avatar = avatars.find(a => a.id === avatarId);
  return avatar?.thumbnail || '';
}

/**
 * Helper function to get avatar name
 */
export function getAvatarName(avatars: AvatarOption[], avatarId: string): string {
  const avatar = avatars.find(a => a.id === avatarId);
  return avatar?.name || 'Avatar';
}
