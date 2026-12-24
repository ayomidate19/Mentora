import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The dev badge covers the mobile navigation.
  devIndicators: false,
  turbopack: {
    // Stops Next.js from looking for lockfiles in parent folders.
    root: import.meta.dirname,
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
