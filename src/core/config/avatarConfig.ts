// Avatar option interface
export interface AvatarOption {
  id: string;
  name: string;
  gender: 'male' | 'female';
  thumbnail: string;
  description: string;
  supportedLanguages: string[];
  defaultVoiceId: string;
}

// Language option interface
export interface LanguageOption {
  code: string;
  name: string;
  flag: string;
  nativeName: string;
  heygenVoiceId: string;
}

// Avatar data is now fetched dynamically from HeyGen API using useFunnelAvatars hook
// No hardcoded avatars - use /debug-heygen to see available Interactive Avatars

// Default HeyGen voice ID (used across languages until specific IDs are configured)
const DEFAULT_HEYGEN_VOICE_ID = '119caed25533477ba63822d5d1552d25';

// 10 popular languages with HeyGen voice mappings
export const LANGUAGE_OPTIONS: LanguageOption[] = [
  {
    code: 'en-US',
    name: 'English (US)',
    flag: '🇺🇸',
    nativeName: 'English',
    heygenVoiceId: DEFAULT_HEYGEN_VOICE_ID
  },
  {
    code: 'en-GB',
    name: 'English (UK)',
    flag: '🇬🇧',
    nativeName: 'English',
    heygenVoiceId: DEFAULT_HEYGEN_VOICE_ID // TODO: Replace with actual UK voice ID
  },
  {
    code: 'es',
    name: 'Spanish',
    flag: '🇪🇸',
    nativeName: 'Español',
    heygenVoiceId: DEFAULT_HEYGEN_VOICE_ID // TODO: Replace with actual Spanish voice ID
  },
  {
    code: 'es-MX',
    name: 'Spanish (Mexico)',
    flag: '🇲🇽',
    nativeName: 'Español',
    heygenVoiceId: DEFAULT_HEYGEN_VOICE_ID // TODO: Replace with actual Mexican Spanish voice ID
  },
  {
    code: 'fr',
    name: 'French',
    flag: '🇫🇷',
    nativeName: 'Français',
    heygenVoiceId: DEFAULT_HEYGEN_VOICE_ID // TODO: Replace with actual French voice ID
  },
  {
    code: 'de',
    name: 'German',
    flag: '🇩🇪',
    nativeName: 'Deutsch',
    heygenVoiceId: DEFAULT_HEYGEN_VOICE_ID // TODO: Replace with actual German voice ID
  },
  {
    code: 'it',
    name: 'Italian',
    flag: '🇮🇹',
    nativeName: 'Italiano',
    heygenVoiceId: DEFAULT_HEYGEN_VOICE_ID // TODO: Replace with actual Italian voice ID
  },
  {
    code: 'pt',
    name: 'Portuguese (Brazil)',
    flag: '🇧🇷',
    nativeName: 'Português',
    heygenVoiceId: DEFAULT_HEYGEN_VOICE_ID // TODO: Replace with actual Portuguese voice ID
  },
  {
    code: 'zh',
    name: 'Chinese (Mandarin)',
    flag: '🇨🇳',
    nativeName: '中文',
    heygenVoiceId: DEFAULT_HEYGEN_VOICE_ID // TODO: Replace with actual Chinese voice ID
  },
  {
    code: 'ja',
    name: 'Japanese',
    flag: '🇯🇵',
    nativeName: '日本語',
    heygenVoiceId: DEFAULT_HEYGEN_VOICE_ID // TODO: Replace with actual Japanese voice ID
  }
];
