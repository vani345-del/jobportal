import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import { viteStaticCopy } from 'vite-plugin-static-copy'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  // Load env file based on `mode` in the current working directory.
  // Set the third parameter to '' to load all env ahead of time.
  const env = loadEnv(mode, process.cwd(), '');

  console.log(`--- Build Environment [${mode}] ---`);
  console.log('VITE_GEOAPIFY_API_KEY present:', !!env.VITE_GEOAPIFY_API_KEY);
  console.log('VITE_API_URL:', env.VITE_API_URL);
  console.log('---------------------------------');

  return {
    plugins: [
      react(),
      viteStaticCopy({
        targets: [
          {
            src: 'node_modules/tinymce/**',
            dest: 'tinymce',
          },
        ],
      }),
    ],
    // Define the env variables to be sure they are injected
    define: {
      'import.meta.env.VITE_GEOAPIFY_API_KEY': JSON.stringify(env.VITE_GEOAPIFY_API_KEY),
    },
    build: {
      rollupOptions: {
        output: {
          entryFileNames: 'assets/[name]-[hash].js',
          chunkFileNames: 'assets/[name]-[hash].js',
          assetFileNames: 'assets/[name]-[hash].[ext]'
        }
      }
    },
    test: {
      globals: true,
      environment: 'jsdom',
      setupFiles: './src/test/setup.ts',
    }
  }
})
