import { useMemo } from "react";
import QRCode from "qrcode";

/** The invite link as an SVG QR code, drawn synchronously from its module matrix. */
export function Qr({ url, className }: { url: string; className?: string }) {
  const { size, path } = useMemo(() => {
    const { modules } = QRCode.create(url, { errorCorrectionLevel: "M" });
    let d = "";
    for (let row = 0; row < modules.size; row++) {
      for (let col = 0; col < modules.size; col++) {
        if (modules.get(row, col)) {
          d += `M${col + 2} ${row + 2}h1v1h-1z`;
        }
      }
    }
    return { size: modules.size + 4, path: d };
  }, [url]);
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
      <path d={path} fill="black" />
    </svg>
  );
}
