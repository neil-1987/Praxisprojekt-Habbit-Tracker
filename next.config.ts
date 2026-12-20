import type { NextConfig } from "next";

// Browser security headers on every response (SEC-06, qa-report BUG-4).
// frame-ancestors / X-Frame-Options stop other sites from embedding the app (clickjacking,
// e.g. on the delete-account dialog). A full script CSP needs a per-request nonce and is
// left for a later step (docs/production/security-headers.md → Content-Security-Policy).
export const securityHeaders = [
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "origin-when-cross-origin" },
  { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
