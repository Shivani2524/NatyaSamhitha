import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Add empty turbopack config to silence Turbopack error in Next.js 16
  turbopack: {},
  // Use polling-based file watching for NTFS external drive compatibility.
  // inotify on NTFS causes massive kernel memory pressure → OOM → system crash.
  webpack: (config, { dev }) => {
    if (dev) {
      config.watchOptions = {
        poll: 1000,            // Check for changes every 1s instead of inotify
        aggregateTimeout: 300, // Batch changes within 300ms window
        ignored: ['**/node_modules/**', '**/.next/**', '**/.git/**'],
      };
    }
    return config;
  },
  async rewrites() {
    const backendUrl = process.env.BACKEND_URL || process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";
    return [
      {
        source: "/api/v1/:path*",
        destination: `${backendUrl}/api/v1/:path*`,
      },
    ];
  },
};

export default nextConfig;
