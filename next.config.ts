import type { NextConfig } from "next";

// In production Caddy serves the web app and the API on one origin (Technical Plan §1.1).
// In development, set API_URL (see .env.development) and Next proxies /api to the API.
const apiUrl = process.env.API_URL;

const nextConfig: NextConfig = {
  output: "standalone",
  poweredByHeader: false,
  // No enforcing CSP here: Next's inline scripts need nonces first. Caddy sends a Report-Only CSP in production.
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "same-origin" },
          // Camera for the barcode scanner.
          { key: "Permissions-Policy", value: "camera=(self), microphone=(), geolocation=()" },
        ],
      },
    ];
  },
  async rewrites() {
    return apiUrl ? [{ source: "/api/:path*", destination: `${apiUrl}/api/:path*` }] : [];
  },
};

export default nextConfig;
