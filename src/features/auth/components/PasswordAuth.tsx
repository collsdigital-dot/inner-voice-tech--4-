import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { Mail, Lock, Loader2, Eye, EyeOff } from "lucide-react";

interface PasswordAuthProps {
  onComplete?: (email: string) => void;
  mode?: "signin" | "signup";
}

export function PasswordAuth({ onComplete, mode = "signin" }: PasswordAuthProps) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const { toast } = useToast();
  const navigate = useNavigate();

  const validateEmail = (email: string): boolean => {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!validateEmail(email)) {
      toast({
        title: "Invalid email",
        description: "Please enter a valid email address",
        variant: "destructive",
      });
      return;
    }

    if (password.length < 6) {
      toast({
        title: "Invalid password",
        description: "Password must be at least 6 characters",
        variant: "destructive",
      });
      return;
    }

    setLoading(true);

    try {
      if (mode === "signup") {
        console.log('[Auth] Starting signup...');
        const { error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            emailRedirectTo: `${window.location.origin}/dashboard`
          }
        });

        if (error) {
          if (error.message.includes("already registered")) {
            throw new Error("This email is already registered. Please sign in instead.");
          }
          throw error;
        }

        console.log('[Auth] Signup successful');
        
        // If we have an onComplete callback, we're in the funnel flow
        if (onComplete) {
          // Wait for session to be established
          await new Promise(resolve => setTimeout(resolve, 500));
          const { data: { user } } = await supabase.auth.getUser();
          if (user) {
            console.log('[Auth] Calling onComplete to advance funnel');
            onComplete(email.trim());
          }
        } else {
          // Standalone auth page - show redirect toast
          toast({
            title: "Account created!",
            description: "Redirecting...",
          });
          // Auth.tsx will handle the redirect
        }
      } else {
        console.log('[Auth] Starting signin...');
        
        const signinPromise = supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });

        const timeout = new Promise((_, reject) =>
          setTimeout(() => reject(new Error('Sign-in is taking too long. Please try again.')), 10000)
        );

        const { error, data } = await Promise.race([signinPromise, timeout]) as any;

        if (error) {
          console.error('[Auth] Signin error:', error);
          if (error.message?.includes("Invalid login credentials")) {
            throw new Error("Invalid email or password. Please try again.");
          }
          throw error;
        }

        console.log('[Auth] Signin successful:', data.user?.id);
        toast({
          title: "Welcome back!",
          description: "Redirecting...",
        });
        // Auth.tsx will handle the redirect
      }
    } catch (error: any) {
      console.error("Auth error:", error);
      toast({
        title: mode === "signup" ? "Signup Failed" : "Sign In Failed",
        description: error.message || `Failed to ${mode === "signup" ? "create account" : "sign in"}`,
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="email">Email</Label>
        <div className="relative">
          <Mail className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
          <Input
            id="email"
            type="email"
            placeholder="Enter your email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="pl-10"
            disabled={loading}
            required
          />
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="password">Password</Label>
        <div className="relative">
          <Lock className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
          <Input
            id="password"
            type={showPassword ? "text" : "password"}
            placeholder="Enter your password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="pl-10 pr-10"
            disabled={loading}
            required
            minLength={6}
          />
          <button
            type="button"
            onClick={() => setShowPassword(!showPassword)}
            className="absolute right-3 top-3 text-muted-foreground hover:text-foreground transition-colors"
            disabled={loading}
          >
            {showPassword ? (
              <EyeOff className="h-4 w-4" />
            ) : (
              <Eye className="h-4 w-4" />
            )}
          </button>
        </div>
      </div>

      <Button
        type="submit"
        disabled={loading || !email || !password}
        className="w-full"
      >
        {loading ? (
          <>
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            {mode === "signup" ? "Creating account..." : "Signing in..."}
          </>
        ) : (
          mode === "signup" ? "Create Account" : "Sign In"
        )}
      </Button>
    </form>
  );
}
