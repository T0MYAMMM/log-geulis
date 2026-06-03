/** @type {import('next').NextConfig} */
const nextConfig = {
  // Produce a self-contained server bundle for the slim Docker image.
  output: "standalone",
  // The visualizer reads files via fs — no edge runtime.
  experimental: {
    serverComponentsExternalPackages: [],
  },
  reactStrictMode: true,
};

export default nextConfig;
