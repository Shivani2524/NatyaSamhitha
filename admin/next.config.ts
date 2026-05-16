import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Add empty turbopack config to silence Turbopack error in Next.js 16
  turbopack: {},
  // NTFS polling workaround for webpack mode
  webpack: (config) => {
    config.watchOptions = {
      poll: 1000,
      aggregateTimeout: 300,
      ignored: ["**/node_modules/**", "**/.next/**", "**/.git/**"],
    };
    return config;
  },
};

export default nextConfig;
