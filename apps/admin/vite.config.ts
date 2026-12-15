// The console's build. `@ubgolf/core` is the shared logic V1 and the app
// stand on (packages/core), installed from the repository as the app does.
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: { port: 5180 },
});
