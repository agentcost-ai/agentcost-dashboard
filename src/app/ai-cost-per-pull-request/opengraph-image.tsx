import { ImageResponse } from "next/og";
import { C, Footer, Frame, Header, OG_SIZE } from "@/lib/og/brand";
import { DISPLAY, MONO, ogFonts } from "@/lib/og/fonts";
import { PR_EXAMPLE } from "@/lib/pr-example";

export const alt = "A pull request comment showing what it cost in Claude Code and Codex usage";
export const size = OG_SIZE;
export const contentType = "image/png";

export default async function PullRequestOgImage() {
  return new ImageResponse(
    (
      <Frame>
        <Header url="agentcost.tech/ai-cost-per-pull-request" />
        <div style={{ display: "flex", flex: 1, alignItems: "center" }}>
          <div style={{ display: "flex", flexDirection: "column", width: 440 }}>
            <div style={{ display: "flex", fontFamily: DISPLAY, fontSize: 60, lineHeight: 1.06, letterSpacing: -1.3 }}>
              What did this pull request cost in AI?
            </div>
            <div style={{ display: "flex", marginTop: 30, fontFamily: MONO, fontSize: 24, color: C.sky }}>
              agentcost pr --post
            </div>
          </div>
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              marginLeft: "auto",
              width: 540,
              border: `1px solid ${C.rule}`,
              borderRadius: 12,
              padding: "26px 28px",
              backgroundColor: "#0d1117",
            }}
          >
            <div style={{ display: "flex", fontSize: 25, fontWeight: 600 }}>
              AI cost of this pull request: {PR_EXAMPLE.total}
            </div>
            <div style={{ display: "flex", marginTop: 10, marginBottom: 14, fontSize: 18, color: C.muted }}>
              {PR_EXAMPLE.summary}
            </div>
            {PR_EXAMPLE.rows.map((r) => (
              <div
                key={r.agent + r.model}
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  padding: "12px 0",
                  borderTop: `1px solid ${C.rule}`,
                  fontSize: 19,
                }}
              >
                <div style={{ display: "flex", width: 130, color: C.muted }}>{r.agent}</div>
                <div style={{ display: "flex", flex: 1, fontFamily: MONO, fontSize: 18 }}>{r.model}</div>
                <div style={{ display: "flex", fontWeight: 600 }}>{r.cost}</div>
              </div>
            ))}
          </div>
        </div>
        <Footer left="Claude Code and Codex, from the logs on your machine" right="Free and open source" />
      </Frame>
    ),
    { ...OG_SIZE, fonts: await ogFonts() },
  );
}
