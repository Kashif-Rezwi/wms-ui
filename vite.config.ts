import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
  const env = { ...loadEnv(mode, process.cwd(), ''), ...process.env };
  const value = env.API_BASE_URL || env.VITE_API_BASE_URL || env.REACT_APP_API_BASE_URL;
  if (!value) throw new Error('Set API_BASE_URL (or VITE_API_BASE_URL / REACT_APP_API_BASE_URL).');
  const api = new URL(value);
  if (!['http:', 'https:'].includes(api.protocol) || api.username || api.password || api.search || api.hash) {
    throw new Error('The API base URL must be an HTTP(S) URL without credentials, query or fragment.');
  }
  const port = Number(env.PORT || 5173);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('PORT must be an integer from 1 to 65535.');
  return {
    plugins: [react()],
    envPrefix: [],
    // Export exactly one public value, never the complete environment.
    define: { __API_BASE_URL__: JSON.stringify(api.href.replace(/\/$/, '')) },
    server: { host: env.HOST || '127.0.0.1', port, strictPort: true },
  };
});
