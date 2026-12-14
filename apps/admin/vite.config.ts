// The console's build. `@ubgolf/core` is the shared logic V1 and the app
// stand on (packages/core), installed from the repository as the app does.
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// CONSOLE_BASE: where it is served from, '/' unless set. The preview build
// puts it at /console/ beside V1 (.github/workflows/preview-deploy.yml).
export default defineConfig({
  base: process.env.CONSOLE_BASE || '/',
  plugins: [react()],
  server: { port: 5180 },
});
