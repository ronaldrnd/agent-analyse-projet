import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The page lives under /fr or /en. French is the default.
  async redirects() {
    return [{ source: "/", destination: "/fr", permanent: false }];
  },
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
