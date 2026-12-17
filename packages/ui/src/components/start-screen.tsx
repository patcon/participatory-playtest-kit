import { TriangleAlertIcon } from "lucide-react";
import { Alert, AlertDescription } from "@workspace/ui/components/shadcn/alert";
import { Button } from "@workspace/ui/components/shadcn/button";

export interface StartScreenProps {
  title: string;
  instruction: string;
  warning: string | null;
  startLabel: string;
  onStart: () => void;
}

export function StartScreen({
  title,
  instruction,
  warning,
  startLabel,
  onStart,
}: StartScreenProps) {
  return (
    <div className="absolute inset-0 flex flex-col items-center justify-center gap-6 overflow-y-auto p-8 text-center">
      <h1 className="text-2xl font-semibold">{title}</h1>
      <p className="max-w-sm text-muted-foreground">{instruction}</p>
      <Button onClick={onStart} size="lg">
        {startLabel}
      </Button>
      {warning && (
        <Alert className="max-w-sm">
          <TriangleAlertIcon />
          <AlertDescription>{warning}</AlertDescription>
        </Alert>
      )}
    </div>
  );
}
