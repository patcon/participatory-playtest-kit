import QRCode from "qrcode";
import { describe, expect, it } from "vite-plus/test";
import { qrPath } from "../src/lib/qr-path.ts";

const URL = "https://example.test/participate";

/** The dark modules' count, from the encoder itself. */
function darkModules(text: string): number {
  const { modules } = QRCode.create(text, { errorCorrectionLevel: "M" });
  return Array.from(modules.data).filter(Boolean).length;
}

describe("qrPath", () => {
  it("draws one square per dark module", () => {
    expect(qrPath(URL).d.match(/M/g)).toHaveLength(darkModules(URL));
  });

  it("counts the quiet zone in its size", () => {
    expect(qrPath(URL, 4).size - qrPath(URL, 0).size).toBe(8);
  });

  it("leaves the quiet zone empty", () => {
    expect(qrPath(URL, 2).d).not.toMatch(/M[01] /);
    expect(qrPath(URL, 2).d).not.toMatch(/M\d+ [01]h/);
  });

  it("starts at the edge with no quiet zone", () => {
    // Every QR code's top left finder pattern has its corner module dark.
    expect(qrPath(URL, 0).d).toMatch(/^M0 0h/);
  });
});
