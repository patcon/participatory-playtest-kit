import { useEffect } from "react";
import { toast } from "@workspace/ui/components/shadcn/toast";

/** Keeps a toast up under a fixed `id` while `title` is set, updated in place; dismisses it once unset. */
export function useStickyToast(id: string, title: string | undefined): void {
  useEffect(() => {
    if (title === undefined) {
      toast.dismiss(id);
    } else {
      toast({ id, title, duration: Infinity });
    }
  }, [id, title]);
}
