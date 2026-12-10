import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ isSsrBuild }) => ({
  plugins: [react()],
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
