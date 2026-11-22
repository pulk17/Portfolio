import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    viewTransition: true, // lab-note titles morph list → page
  },
};

export default nextConfig;
