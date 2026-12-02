import type { NextConfig } from "next";

// In production Caddy serves the web app and the API on one origin (Technical Plan §1.1).
// In development, set API_URL (see .env.development) and Next proxies /api to the API.
const apiUrl = process.env.API_URL;

const nextConfig: NextConfig = {
  output: "standalone",
  async rewrites() {
    return apiUrl ? [{ source: "/api/:path*", destination: `${apiUrl}/api/:path*` }] : [];
  },
};

export default nextConfig;
