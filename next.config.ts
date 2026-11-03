import type { NextConfig } from 'next';

// Exportação estática: a simulação roda inteira no navegador, sem servidor.
// Para publicar no GitHub Pages em /<repositorio>, defina BASE_PATH no build.
const basePath = process.env.BASE_PATH || undefined;

const nextConfig: NextConfig = {
  output: 'export',
  basePath,
  reactStrictMode: true,
};

export default nextConfig;
