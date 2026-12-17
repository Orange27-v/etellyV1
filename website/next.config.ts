import type { NextConfig } from "next";

const isProd = process.env.NODE_ENV === "production";

const nextConfig: NextConfig = {
  productionBrowserSourceMaps: false,
  ...(isProd
    ? { output: "export", trailingSlash: true }
    : {
        skipTrailingSlashRedirect: true,
        async rewrites() {
          return [
            {
              source: "/api/:path*",
              destination: "http://127.0.0.1:5000/api/:path*"
            }
          ];
        }
      }),
  images: {
    unoptimized: true
  }
};

export default nextConfig;
