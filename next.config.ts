import type { NextConfig } from "next";
import { SECURITY_HEADERS, SVG_CONTENT_SECURITY_POLICY } from "./src/lib/security-headers.ts";

const STATIC_SECURITY_HEADERS =
  process.env.NODE_ENV === "development"
    ? SECURITY_HEADERS
    : SECURITY_HEADERS.filter((header) => header.key !== "Content-Security-Policy");

const SVG_SECURITY_HEADERS = [
  ...STATIC_SECURITY_HEADERS.filter((header) => header.key !== "Content-Security-Policy"),
  { key: "Content-Security-Policy", value: SVG_CONTENT_SECURITY_POLICY },
];

const nextConfig: NextConfig = {
  experimental: {
    optimizePackageImports: ["lucide-react"],
    serverActions: {
      bodySizeLimit: 32_768,
    },
  },

  logging: {
    browserToTerminal: "error",
  },

  async headers() {
    return [
      { source: "/(.*)", headers: [...STATIC_SECURITY_HEADERS] },
      {
        source: "/showcase/:file.:ext(jpg)",
        headers: [
          ...STATIC_SECURITY_HEADERS,
          { key: "Cache-Control", value: "public, max-age=86400" },
        ],
      },
      {
        source: "/:file.:ext(svg)",
        headers: [...SVG_SECURITY_HEADERS],
      },
      {
        source: "/peek/:file.:ext(webp|svg)",
        headers: [
          ...SVG_SECURITY_HEADERS,
          { key: "Cache-Control", value: "public, max-age=86400" },
        ],
      },
      {
        source: "/peek/labs/:file.:ext(svg)",
        headers: [
          ...SVG_SECURITY_HEADERS,
          { key: "Cache-Control", value: "public, max-age=86400" },
        ],
      },
    ];
  },

  async redirects() {
    return [
      { source: "/about", destination: "/", permanent: true },
      { source: "/docs", destination: "/", permanent: true },
      { source: "/contact", destination: "/#contact", permanent: true },
      { source: "/portfolio", destination: "/#projects", permanent: true },
      { source: "/showcase", destination: "/#projects", permanent: true },
      { source: "/projects/:path*", destination: "/portfolio/:path*", permanent: true },
      { source: "/products", destination: "/#projects", permanent: true },
      { source: "/products/:slug", destination: "/portfolio/:slug", permanent: true },
    ];
  },
};

export default nextConfig;
