import "./style.css";
const base = process.env.NEXT_PUBLIC_BASE_PATH || "";
export const metadata = {
  title: "Lexicon — Game asset manager for developers and AI agents",
  description:
    "Search, preview, version and reuse game assets across projects with an open-source desktop app, MCP server, CLI and REST API.",
  icons: { icon: base + "/cube.png" },
  metadataBase: new URL(process.env.SITE_ORIGIN || "https://getlexicon.xyz"),
  alternates: { canonical: base + "/" },
  openGraph: { images: [base + "/land.webp"] },
};
export default function Layout({ children }) {
  return (
    <html lang="en">
      <body style={{
        "--world-image": `url("${base}/world.webp")`,
        "--car-image": `url("${base}/car.webp")`,
      }}>{children}</body>
    </html>
  );
}

import "./showcase.css";
import "./stories.css";
