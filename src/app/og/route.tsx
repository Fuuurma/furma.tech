import { ImageResponse } from "next/og";
import { STUDIO_DESCRIPTION } from "@/lib/metadata";
import { resolveOgCard, type OgCard } from "@/lib/og-card";

const WIDTH = 1200;
const HEIGHT = 630;

export function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const resolved = resolveOgCard(searchParams);
  const card: OgCard =
    resolved.kind === "studio"
      ? { ...resolved, subtitle: STUDIO_DESCRIPTION }
      : resolved;

  return new ImageResponse(<OgCardArt card={card} />, {
    width: WIDTH,
    height: HEIGHT,
    headers: {
      "Cache-Control":
        "public, max-age=86400, s-maxage=604800, stale-while-revalidate=86400",
    },
  });
}

function OgCardArt({ card }: { card: OgCard }) {
  return (
    <div
      style={{
        width: WIDTH,
        height: HEIGHT,
        display: "flex",
        flexDirection: "column",
        background: "#0d0d0d",
        padding: "76px 92px",
        position: "relative",
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "baseline",
          justifyContent: "space-between",
        }}
      >
        <div
          style={{
            fontFamily: "monospace",
            fontSize: 20,
            fontWeight: 700,
            letterSpacing: "0.32em",
            color: "#f5f5f5",
          }}
        >
          FURMA.TECH
        </div>
        <div
          style={{
            fontFamily: "monospace",
            fontSize: 15,
            fontWeight: 700,
            letterSpacing: "0.28em",
            color: "#8a8a8a",
          }}
        >
          {card.status ? `${card.status.toUpperCase()} · ${card.label}` : card.label}
        </div>
      </div>
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          marginTop: "auto",
        }}
      >
        <div
          style={{
            fontFamily: "serif",
            fontSize: 84,
            fontWeight: 600,
            color: "#fafafa",
            lineHeight: 1.08,
            letterSpacing: "-0.01em",
          }}
        >
          {card.title}
        </div>
        <div
          style={{
            marginTop: 30,
            fontFamily: "sans-serif",
            fontSize: 30,
            fontWeight: 400,
            color: "#a3a3a3",
            lineHeight: 1.45,
            maxWidth: 920,
          }}
        >
          {card.subtitle}
        </div>
      </div>
      <div
        style={{
          marginTop: 48,
          borderTop: "1px solid rgba(255,255,255,0.14)",
          paddingTop: 24,
          display: "flex",
          alignItems: "baseline",
          justifyContent: "space-between",
        }}
      >
        <div
          style={{
            fontFamily: "monospace",
            fontSize: 15,
            fontWeight: 700,
            letterSpacing: "0.24em",
            color: "#8a8a8a",
          }}
        >
          {card.category}
        </div>
        <div
          style={{
            fontFamily: "monospace",
            fontSize: 15,
            fontWeight: 700,
            letterSpacing: "0.24em",
            color: "#8a8a8a",
          }}
        >
          furma.tech
        </div>
      </div>
    </div>
  );
}
