import type { NextConfig } from "next";

// Xuất tĩnh ra thư mục out/: phục vụ được bằng nginx/Caddy đúng như roadmap F1, không cần Node khi chạy.
const config: NextConfig = {
  output: "export",
  trailingSlash: true,
  images: { unoptimized: true },
  reactStrictMode: true,
  poweredByHeader: false,
};

export default config;
