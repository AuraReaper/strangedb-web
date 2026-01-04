import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // No standalone for Vercel - it handles optimization automatically
  images: {
    unoptimized: true, // Use unoptimized for static export compatibility
  },
};

export default nextConfig;
