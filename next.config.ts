import type { NextConfig } from "next";
import { securityHeaders } from "./next.config.security.mjs";

const nextConfig: NextConfig = {
  async headers() {
    return [{ source: "/(.*)", headers: securityHeaders() }];
  },
};

export default nextConfig;
