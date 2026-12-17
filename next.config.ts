import { legacyPublicImages } from "./src/lib/public-images";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* Explicit non-production noindex header, including static assets. */
  async headers() {
    return process.env.VERCEL_ENV !== "production"
      ? [{ source: "/:path*", headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }] }]
      : [];
  },
  async redirects() {
    const images = Object.entries(legacyPublicImages).map(([source, destination]) => ({
      source,
      destination,
      permanent: true,
    }));
    if (
      process.env.VERCEL_ENV !== "production" ||
      process.env.NEXT_PUBLIC_SITE_URL !== "https://www.janczak-synowie.pl"
    )
      return images;
    return [
      ...images,
      ...["janczak-synowie.pl", "janczak-synowie.vercel.app"].map((host) => ({
        source: "/:path*",
        has: [{ type: "host" as const, value: host.replaceAll(".", "\\.") }],
        destination: "https://www.janczak-synowie.pl/:path*",
        permanent: true,
      })),
    ];
  },
  cacheComponents: true,
  images: {
    qualities: [75, 85],
    remotePatterns: [{ protocol: "https", hostname: "**.public.blob.vercel-storage.com" }],
  },
  partialPrefetching: true,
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
