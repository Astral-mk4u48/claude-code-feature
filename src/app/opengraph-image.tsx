import { ImageResponse } from "next/og";

export const runtime = "edge";
export const alt = "Claude Code Feature Enhancer workbench preview";
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          backgroundColor: "#F8F9FA",
          color: "#111827",
          padding: "56px 64px",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
          <div
            style={{
              width: "44px",
              height: "44px",
              borderRadius: "10px",
              backgroundColor: "#0F4C81",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: "#FFFFFF",
              fontSize: "24px",
              fontWeight: 700,
            }}
          >
            +
          </div>
          <span style={{ fontSize: "24px", fontWeight: 600, color: "#111827" }}>
            Claude Code Feature Enhancer
          </span>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "20px", maxWidth: "960px" }}>
          <div style={{ fontSize: "54px", fontWeight: 700, lineHeight: 1.12, letterSpacing: "-0.02em" }}>
            Turn a missing open-source feature into code, a git patch, and a Claude Code plan.
          </div>
          <div style={{ fontSize: "24px", color: "#5B6472", lineHeight: 1.45 }}>
            Parse package.json or repository manifests, generate typed implementation scaffolds, inspect unified diffs, and export runnable claude -p scripts.
          </div>
        </div>

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            borderTop: "1px solid #DFE4EA",
            paddingTop: "24px",
            fontSize: "18px",
            color: "#5B6472",
          }}
        >
          <span>Next.js / Vite / Express / FastAPI / Go</span>
          <span style={{ color: "#0F4C81", fontWeight: 600 }}>git apply + claude -p ready</span>
        </div>
      </div>
    ),
    { ...size }
  );
}
