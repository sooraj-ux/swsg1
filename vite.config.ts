import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig} from 'vite';

export default defineConfig(({mode}) => {
  return {
    // Website: served from https://sooraj-ux.github.io/swsg1/
    // Android app (`npm run build:android`): files are loaded from inside the app, so use relative paths.
    base: mode === 'android' ? './' : '/swsg1/',
    plugins: [
      react(),
      tailwindcss(),
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
  };
});
