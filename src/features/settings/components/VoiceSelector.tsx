import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Volume2 } from "lucide-react";

interface VoiceSelectorProps {
  value: string;
  onChange: (voice: string) => void;
}

const VOICES = [
  { id: 'shimmer', name: 'Shimmer', gender: 'female', description: 'Warm and friendly' },
  { id: 'alloy', name: 'Alloy', gender: 'female', description: 'Professional and clear' },
  { id: 'nova', name: 'Nova', gender: 'female', description: 'Energetic and bright' },
  { id: 'ballad', name: 'Ballad', gender: 'female', description: 'Calm and soothing' },
  { id: 'coral', name: 'Coral', gender: 'female', description: 'Gentle and caring' },
  { id: 'echo', name: 'Echo', gender: 'male', description: 'Strong and confident' },
  { id: 'sage', name: 'Sage', gender: 'male', description: 'Wise and measured' },
  { id: 'ash', name: 'Ash', gender: 'male', description: 'Deep and reassuring' },
];

export function VoiceSelector({ value, onChange }: VoiceSelectorProps) {
  return (
    <div className="space-y-4">
      <div>
        <Label className="text-base font-semibold">AI Voice</Label>
        <p className="text-sm text-muted-foreground mt-1">
          Choose the voice for your AI companion
        </p>
      </div>

      <RadioGroup value={value} onValueChange={onChange} className="gap-3">
        {VOICES.map((voice) => (
          <div
            key={voice.id}
            className={`flex items-center space-x-3 border rounded-lg p-4 cursor-pointer transition-all ${
              value === voice.id 
                ? 'border-primary bg-primary/5' 
                : 'border-border hover:border-primary/50'
            }`}
            onClick={() => onChange(voice.id)}
          >
            <RadioGroupItem value={voice.id} id={voice.id} />
            <div className="flex-1">
              <div className="flex items-center gap-2">
                <Label htmlFor={voice.id} className="font-semibold cursor-pointer">
                  {voice.name}
                </Label>
                <span className={`text-xs px-2 py-0.5 rounded-full ${
                  voice.gender === 'female' 
                    ? 'bg-pink-500/20 text-pink-700 dark:text-pink-300' 
                    : 'bg-blue-500/20 text-blue-700 dark:text-blue-300'
                }`}>
                  {voice.gender}
                </span>
              </div>
              <p className="text-sm text-muted-foreground">{voice.description}</p>
            </div>
            <Volume2 className={`w-5 h-5 ${value === voice.id ? 'text-primary' : 'text-muted-foreground'}`} />
          </div>
        ))}
      </RadioGroup>
    </div>
  );
}