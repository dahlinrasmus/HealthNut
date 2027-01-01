import type { NextConfig } from "next";

const config: NextConfig = {
  transpilePackages: ["@healthnut/domain"],
  // Receipt PDFs are uploaded through a server action.
  experimental: { serverActions: { bodySizeLimit: "4.5mb" } },
};

export default config;
