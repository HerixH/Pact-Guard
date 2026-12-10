import type { NextConfig } from "next";
import path from "path";

const browserBaseAccount = path.join(process.cwd(), "node_modules/@base-org/account/dist/index.js");

const nextConfig: NextConfig = {
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [{ key: "Cross-Origin-Opener-Policy", value: "same-origin-allow-popups" }],
      },
    ];
  },
  serverExternalPackages: ["@prisma/client", "prisma", "qr"],
  // RainbowKit's Base connector loads @base-org/account. During SSR, Node's export
  // condition selects the server build, which imports optional @x402 packages that
  // PactGuard does not use. The browser build is the one the wallet UI needs.
  turbopack: {
    resolveAlias: {
      "@base-org/account": "./node_modules/@base-org/account/dist/index.js",
    },
  },
  webpack: (config) => {
    config.resolve.alias["@base-org/account"] = browserBaseAccount;
    return config;
  },
};

export default nextConfig;
