import { useMemo } from "react";
import { qrPath } from "@workspace/ui/lib/qr-path";

/** A URL as an SVG QR code, black on white, drawn synchronously from its module matrix. */
export function Qr({ url, className }: { url: string; className?: string }) {
  const { size, d } = useMemo(() => qrPath(url), [url]);
  return (
    <svg
      viewBox={`0 0 ${size} ${size}`}
      shapeRendering="crispEdges"
      role="img"
      aria-label={url}
      data-url={url}
      className={className}
    >
      <rect width={size} height={size} fill="white" />
      <path d={d} fill="black" />
    </svg>
  );
}
