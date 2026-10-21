import { defineConfig } from 'vite';
export default defineConfig({
  base:'./',
  publicDir: process.env.LP_PREVIEW === '1' ? false : 'public',
  build:{chunkSizeWarningLimit:1100,rollupOptions:{output:{manualChunks:{three:['three']}}}},
  server:{host:'127.0.0.1',port:4173,strictPort:true}
});
