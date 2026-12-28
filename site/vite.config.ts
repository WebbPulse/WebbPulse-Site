import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { bundleBudgetPlugin } from '@webbpulse/bundle-budget';

export default defineConfig(({ isSsrBuild }) => ({
  plugins: [react(), bundleBudgetPlugin()],
  server: {
    port: 5174,
    host: true,
  },
  preview: {
    port: 4174,
  },
  build: isSsrBuild
    ? {}
    : {
        manifest: true,
        rolldownOptions: {
          input: {
            main: 'index.html',
            reporting: 'src/reporting.ts',
          },
        },
      },
}));
