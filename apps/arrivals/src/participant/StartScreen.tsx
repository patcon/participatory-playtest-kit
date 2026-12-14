import { TriangleAlertIcon } from "lucide-react";
import { Alert, AlertDescription } from "@workspace/ui/components/alert";
import { Button } from "@workspace/ui/components/button";

export interface StartScreenProps {
  title: string;
  /** What to do. */
  instruction: string;
  /** Why something won't work here (no wake lock, an insecure page), or null. */
  warning: string | null;
  startLabel: string;
  /** Called from the tap, so it can ask for anything browsers only grant from a gesture (audio, wake lock). */
  onStart: () => void;
}

/** A phone's first screen: what this is, what to do, and the tap that grants permissions. */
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
