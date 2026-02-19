/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  experimental: {
    serverComponentsExternalPackages: ['@apollo/server', 'graphql']
  }
}

module.exports = nextConfig
