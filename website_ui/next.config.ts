import type { NextConfig } from "next";

// Static export to out/: served by any static web server (nginx, Caddy) with no Node runtime.
const config: NextConfig = {
  output: "export",
  trailingSlash: true,
  images: { unoptimized: true },
  reactStrictMode: true,
  poweredByHeader: false,
};

export default config;
