import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  ...(process.env.MAJ_SELF_HOST_BUILD === "1" ? { output: "standalone" as const } : {}),
eslint: {
ignoreDuringBuilds: true,
},
};

export default nextConfig;