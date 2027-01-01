import { ImageResponse } from "next/og";
import { C, Footer, Frame, Header, OG_SIZE } from "@/lib/og/brand";
import { DISPLAY, MONO, ogFonts } from "@/lib/og/fonts";
import { SCAN, defaults } from "@/lib/shutdown-scan";

export const alt = "GPT-4o and GPT-4.1 stop working in OpenAI's API on January 14, 2027";
export const size = OG_SIZE;
export const contentType = "image/png";

export default async function ShutdownOgImage() {
  const rows: [string, string][] = [
    [String(SCAN.scanned), "of the most-starred AI repos read"],
    [String(SCAN.inCode), "still name one of these models in code"],
    [String(defaults.length), "use one by default"],
  ];
  return new ImageResponse(
    (
      <Frame>
        <Header url="agentcost.tech/gpt-4o-shutdown" />
        <div style={{ display: "flex", flex: 1, alignItems: "center" }}>
          <div style={{ display: "flex", flexDirection: "column", width: 560 }}>
            <div style={{ display: "flex", fontFamily: DISPLAY, fontSize: 64, lineHeight: 1.05, letterSpacing: -1.4 }}>
              {"GPT-4o and GPT-4.1 stop working on January\u00a014"}
            </div>
          </div>
          <div style={{ display: "flex", flexDirection: "column", marginLeft: "auto", width: 420 }}>
            {rows.map(([figure, label]) => (
              <div
                key={label}
                style={{ display: "flex", flexDirection: "column", padding: "18px 0", borderBottom: `1px solid ${C.rule}` }}
              >
                <div style={{ display: "flex", fontFamily: MONO, fontSize: 46, color: C.text }}>{figure}</div>
                <div style={{ display: "flex", fontSize: 21, color: C.muted }}>{label}</div>
              </div>
            ))}
          </div>
        </div>
        <Footer left="Find every call in your code with one command" right="No key, no account" />
      </Frame>
    ),
    { ...OG_SIZE, fonts: await ogFonts() },
  );
}
