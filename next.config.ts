import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  // 주소를 바꾼 방의 옛 주소를 새 주소로 보낸다 (db/migrations/0029). 옛 주소는 slug.ts 에서 예약어로 막아 둔다.
  async redirects() {
    return [{ source: "/room/dname", destination: "/room/david", permanent: true }];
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
