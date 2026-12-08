import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // Keep API routes on the Node.js runtime. Code evaluation itself happens in the worker.
};

export default nextConfig;
