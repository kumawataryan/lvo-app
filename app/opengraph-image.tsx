import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { SITE_DESCRIPTION, SITE_NAME } from "@/lib/seo";

// The default share card (WhatsApp, Instagram, iMessage, X). Drawn once at build time, so it costs nothing per visit.
export const alt = SITE_NAME;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function OpenGraphImage() {
  const logo = await readFile(join(process.cwd(), "public/lovely-logo.png"), "base64");
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", background: "#ffffff", borderBottom: "24px solid #992BF1" }}>
        <img src={`data:image/png;base64,${logo}`} width={640} height={202} alt="" />
        <div style={{ marginTop: 48, fontSize: 44, color: "#1a1a1a", textAlign: "center", maxWidth: 900 }}>{SITE_DESCRIPTION}</div>
      </div>
    ),
    size,
  );
}
