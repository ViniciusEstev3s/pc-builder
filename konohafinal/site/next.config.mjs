import { fileURLToPath } from 'node:url';

const isStaticExport = process.env.STATIC_EXPORT === '1' || process.env.RELATIVE_ASSETS === '1';

/** @type {import('next').NextConfig} */
const nextConfig = {
  outputFileTracingRoot: fileURLToPath(new URL('.', import.meta.url)),
  ...(isStaticExport ? { output: 'export', trailingSlash: true } : {}),
  images: { unoptimized: true },
  // Para publicar em subpasta, defina NEXT_PUBLIC_BASE_PATH
  basePath: process.env.NEXT_PUBLIC_BASE_PATH || '',
  // build para hospedagem em pasta relativa (ex.: prévia publicada)
  ...(process.env.RELATIVE_ASSETS ? { assetPrefix: '.' } : {}),
};

export default nextConfig;
