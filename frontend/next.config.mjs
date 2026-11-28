const BACKEND = process.env.BACKEND_URL ?? "http://localhost:3333";

/** @type {import('next').NextConfig} */
const nextConfig = {
  // O navegador fala só com o Next; o Next repassa para a API.
  async rewrites() {
    return [{ source: "/api/:path*", destination: `${BACKEND}/api/:path*` }];
  },
  // Documento ao vivo leva vários segundos.
  experimental: { proxyTimeout: 60_000 },
};
export default nextConfig;
