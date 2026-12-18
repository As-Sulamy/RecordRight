/** @type {import('next').NextConfig} */
const nextConfig = {
  // Enable react strict mode for improved error handling
  reactStrictMode: true,

  // Configure trailing slash behavior
  trailingSlash: false,

  // Configure image optimization
  images: {
    domains: [],
  },

  // Configure experimental features if needed
  experimental: {
    // Add any experimental features here if required
  },

  // Turbopack configuration to resolve the webpack warning
  // As of Next.js 16, Turbopack is enabled by default
  turbopack: {},
};

module.exports = nextConfig;