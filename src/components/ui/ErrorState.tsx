import { AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

interface ErrorStateProps {
  title?: string;
  message: string;
  onRetry?: () => void;
}

export function ErrorState({ 
  title = "Error", 
  message, 
  onRetry 
}: ErrorStateProps) {
  return (
    <Card className="p-6 max-w-md mx-auto">
      <div className="flex flex-col items-center text-center space-y-4">
        <AlertCircle className="h-12 w-12 text-destructive" />
        <div>
          <h3 className="text-lg font-semibold">{title}</h3>
          <p className="text-sm text-muted-foreground mt-2">{message}</p>
        </div>
        {onRetry && (
          <Button onClick={onRetry}>Try Again</Button>
        )}
      </div>
    </Card>
  );
}
