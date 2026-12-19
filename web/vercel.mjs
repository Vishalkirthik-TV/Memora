// Vercel evaluates this file at build time. Keep authentication cookies first-party.
const raw = process.env.API_ORIGIN?.trim();
const api = raw && new URL(raw);
if (api && (api.protocol !== 'https:' || api.username || api.password ||
    api.pathname !== '/' || api.search || api.hash)) {
  throw new Error('API_ORIGIN must be the HTTPS backend origin without an /api path.');
}

// Allow a standalone landing page deployment before the API has a domain.
export const config = {
  framework: 'vite',
  installCommand: 'npm ci',
  buildCommand: 'npm run build',
  outputDirectory: 'dist',
  rewrites: [
    ...(api ? [{ source: '/api/:path*', destination: api.origin + '/api/:path*' }] : []),
    { source: '/auth', destination: '/index.html' },
    { source: '/dashboard', destination: '/index.html' },
  ],
};
