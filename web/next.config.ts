import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  // Let other machines on the LAN open the dev server; otherwise dev resources (HMR) are blocked and pages load slowly.
  allowedDevOrigins: ["192.168.1.193"],
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
