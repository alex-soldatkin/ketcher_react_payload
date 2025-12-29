import { withPayload } from '@payloadcms/next/withPayload'
import path from 'path'
import { fileURLToPath } from 'url'

import redirects from './redirects.js'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

const NEXT_PUBLIC_SERVER_URL = process.env.VERCEL_PROJECT_PRODUCTION_URL
  ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
  : undefined || process.env.__NEXT_PRIVATE_ORIGIN || 'http://localhost:3000'

// Force all ketcher packages to use the same ketcher-core instance
const ketcherCorePath = path.resolve(__dirname, 'node_modules/ketcher-core')

/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    remotePatterns: [
      ...[NEXT_PUBLIC_SERVER_URL /* 'https://example.com' */].map((item) => {
        const url = new URL(item)

        return {
          hostname: url.hostname,
          protocol: url.protocol.replace(':', ''),
        }
      }),
    ],
  },
  turbopack: {
    // Keep Turbopack scoped to this project to avoid scanning the whole ~/projects tree.
    root: path.resolve(__dirname),
  },
  // Note: Turbopack resolveAlias removed - using coreProvider monkey-patching instead
  webpack: (webpackConfig, { isServer }) => {
    webpackConfig.resolve.extensionAlias = {
      '.cjs': ['.cts', '.cjs'],
      '.js': ['.ts', '.tsx', '.js', '.jsx'],
      '.mjs': ['.mts', '.mjs'],
    }

    // Paper.js uses 'canvas' for Node.js server-side rendering
    // We don't need it in the browser, so stub it out
    if (!isServer) {
      webpackConfig.resolve.fallback = {
        ...webpackConfig.resolve.fallback,
        canvas: false,
      }
    }

    // Externalize canvas module to prevent bundling attempts
    webpackConfig.externals = [
      ...(webpackConfig.externals || []),
      { canvas: 'canvas' },
    ]

    // Also add webpack alias for ketcher-core
    webpackConfig.resolve.alias = {
      ...webpackConfig.resolve.alias,
      'ketcher-core': ketcherCorePath,
    }

    return webpackConfig
  },
  reactStrictMode: true,
  redirects,
}

export default withPayload(nextConfig, { devBundleServerPackages: false })
