import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The local dev database (src/lib/db.ts) loads PGlite at runtime; bundling its WASM build fails.
  serverExternalPackages: ["@electric-sql/pglite"],
};

export default nextConfig;
