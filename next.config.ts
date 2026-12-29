import type { NextConfig } from "next";
import { SECURITY_HEADERS } from "./src/lib/security-headers.ts";

const nextConfig: NextConfig = {
  experimental: {
    optimizePackageImports: ["lucide-react"],
  },

  logging: {
    browserToTerminal: "error",
  },

  async headers() {
    return [
      { source: "/(.*)", headers: [...SECURITY_HEADERS] },
      {
        source: "/showcase/:file.:ext(mp4|jpg)",
        headers: [
          ...SECURITY_HEADERS,
          { key: "Cache-Control", value: "public, max-age=86400" },
        ],
      },
      {
        source: "/peek/:file.:ext(webp|svg)",
        headers: [
          ...SECURITY_HEADERS,
          { key: "Cache-Control", value: "public, max-age=86400" },
        ],
      },
      {
        source: "/peek/labs/:file.:ext(svg)",
        headers: [
          ...SECURITY_HEADERS,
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
      { source: "/projects/:path*", destination: "/portfolio/:path*", permanent: true },
      { source: "/products", destination: "/portfolio", permanent: true },
      { source: "/products/:slug", destination: "/portfolio/:slug", permanent: true },
    ];
  },
};

export default nextConfig;
